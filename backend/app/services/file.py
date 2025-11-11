from typing import AsyncGenerator, List
from uuid import UUID
from fastapi import UploadFile
from qdrant_client import AsyncQdrantClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models import Document
from app.schema.document_schema import DocumentCreate
from app.schema.file_stream_response import FileStage, FileStatus, FileStreamResponse
from app.services.chunk_service import ChunkService
from app.services.document import DocumentService
from app.services.document_parser import DocumentParserService
from app.services.embeddings import EmbeddingService, VectorService
from app.core.database import AsyncSessionLocal
from supabase import AsyncClient
from storage3.exceptions import StorageApiError
import logging

logger = logging.getLogger("uvicorn")


class FileService:
    @staticmethod
    async def process_files(
        files: List[UploadFile],
        db: AsyncSession,
        user_id: UUID,
        qdrant: AsyncQdrantClient,
        supabase: AsyncClient,
    ):
        """
        Validate -> Parse -> Embed -> Save.
        Streams progress at every stage.
        """
        valid_files, validation_stream = await FileService.validate_files(
            files, db, user_id
        )

        # Stream validation results
        async for status in validation_stream:
            yield status

        # Continue only if there are valid files
        if not valid_files:
            return

        # Process valid files atomically
        async for result in FileService.parse_and_save(
            qdrant, valid_files, user_id, supabase
        ):
            yield result

    @staticmethod
    async def validate_files(
        files: List[UploadFile], db: AsyncSession, user_id: UUID
    ) -> tuple[list[UploadFile], AsyncGenerator[FileStreamResponse, None]]:
        valid_files = []

        async def _stream():
            for file in files:
                try:
                    await file.seek(0)
                    raw_bytes = await file.read()
                    doc_hash = DocumentService.compute_hash(raw_bytes)

                    result = await db.execute(
                        select(Document).where(
                            Document.hash == doc_hash,
                            Document.owner_id == user_id,
                        )
                    )
                    existing = result.scalar_one_or_none()

                    if existing:
                        logger.info(
                            f"Document {file.filename} (hash: {doc_hash}) already exists for user {user_id}. Skipping."
                        )

                        yield FileStreamResponse(
                            file_name=file.filename or "None",
                            stage=FileStage.VALIDATION,
                            status=FileStatus.FAILED,
                            message="Document already exists for this user.",
                        )

                    await file.seek(0)
                    valid_files.append(file)

                except Exception as e:
                    logger.error(
                        f"Validation error for file {file.filename}: {e}", exc_info=True
                    )

                    yield FileStreamResponse(
                        file_name=file.filename or "None",
                        stage=FileStage.VALIDATION,
                        status=FileStatus.FAILED,
                        message=f"Validation error: {e}",
                    )

        return valid_files, _stream()

    @staticmethod
    async def parse_and_save(
        qdrant: AsyncQdrantClient,
        files: List[UploadFile],
        user_id: UUID,
        supabase: AsyncClient,
    ) -> AsyncGenerator[FileStreamResponse, None]:
        """

        Parse, embed, and save files atomically.

        Each file runs in its own *independent* transaction/session.

        """

        for file in files:
            state = FileStreamResponse(file_name=file.filename or "None")
            await file.seek(0)
            raw_bytes = await file.read()
            hash = DocumentService.compute_hash(raw_bytes)
            logger.info(
                f"Processing file {file.filename} (hash: {hash}) for user {user_id}."
            )
            # Create a fresh, isolated session for this file
            async with AsyncSessionLocal() as session:
                try:
                    async with session.begin():
                        parsed = await DocumentParserService.parse(file, state=state)
                        if parsed.status == FileStatus.FAILED:
                            logger.warning(
                                f"Parsing failed for file {file.filename}: {parsed.message}"
                            )
                            yield parsed
                            continue
                        chunks = ChunkService.chunk(file.filename, parsed.text or "")
                        embeddings = EmbeddingService.embbed_doc(chunks)
                        result = await session.execute(
                            select(Document).where(
                                Document.hash == hash,
                            )
                        )
                        doc = DocumentCreate(
                            owner_id=user_id,
                            title=file.filename or "None",
                            mime_type=file.content_type,  # pyright: ignore
                        )
                        await DocumentService.create(session, doc, hash)
                        existing = result.scalars().all()
                        if existing:
                            logger.info(
                                f"No existing document found in DB for hash {hash}. Proceeding with bucket upload and vector upsert."
                            )
                            parsed.status = FileStatus.SUCCESS
                            parsed.stage = FileStage.FINISHED
                            parsed.message = "Found a cache in db"
                            parsed.text = None
                            yield parsed
                            continue
                        resp = await DocumentService.save_to_bucket(
                            supabase,
                            hash=hash,
                            raw_file=raw_bytes,
                            content_type=file.content_type,  # pyright: ignore
                        )
                        await VectorService.upsert_chunks(
                            qdrant=qdrant,
                            document_id=hash,  # Use the hash as the document_id for vector service
                            owner_id=user_id,
                            chunks=chunks,
                            embeddings=embeddings,
                        )
                        parsed.status = FileStatus.SUCCESS
                        parsed.stage = FileStage.FINISHED
                        parsed.message = "File parsed, embedded, and saved successfully"
                        parsed.text = None

                except StorageApiError as e:
                    logger.error(
                        f"Storage API error for file {file.filename}: {e}. Assuming cached in bucket.",
                        exc_info=True,
                    )
                    parsed = FileStreamResponse(file_name=file.filename or "None")
                    parsed.status = FileStatus.SUCCESS
                    parsed.stage = FileStage.FINISHED
                    parsed.message = "Found a cache in bucket"
                    parsed.text = None
                except Exception as e:
                    await session.rollback()
                    logger.error(
                        f"Failed to process file {file.filename}: {e}", exc_info=True
                    )
                    parsed = FileStreamResponse(file_name=file.filename or "None")
                    parsed.stage = FileStage.FINISHED
                    parsed.status = FileStatus.FAILED
                    parsed.message = f"Failed to save file: {e}"
                yield parsed
