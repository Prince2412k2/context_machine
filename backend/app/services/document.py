from typing import List, Tuple, Union
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from sqlalchemy.future import select
from fastapi import HTTPException, status
from supabase import AsyncClient
from app.models import Document
from app.schema.document_schema import (
    DocumentCreate,
    DocumentUpdate,
)  # your Pydantic schemas
import hashlib
from fastapi import UploadFile


class DocumentService:
    @staticmethod
    async def create(
        db: AsyncSession, document_data: DocumentCreate, doc_hash: str
    ) -> Document:
        """Create a new document if not already stored (deduplicated by hash)."""

        new_doc = Document(**document_data.model_dump(), hash=doc_hash)
        db.add(new_doc)
        await db.flush()
        await db.refresh(new_doc)
        return new_doc

    @staticmethod
    async def get_all(db: AsyncSession) -> list[Document]:
        """Fetch all documents."""
        result = await db.execute(select(Document))
        return list(result.scalars().all())

    @staticmethod
    async def get_all_documents_for_user(
        user_id: UUID, db: AsyncSession, supabase: AsyncClient
    ) -> list[Document]:
        """Fetch all documents for a specific user."""
        result = await db.execute(select(Document).where(Document.owner_id == user_id))
        documents = list(result.scalars().all())
        for doc in documents:
            doc.signed_url = await DocumentService._generate_signed_url(supabase, doc.hash)
        return documents

    @staticmethod
    async def get_by_id(db: AsyncSession, document_id: UUID, supabase: AsyncClient) -> Document:
        """Fetch a single document by ID."""
        result = await db.execute(select(Document).where(Document.id == document_id))
        document = result.scalar_one_or_none()
        if not document:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document with ID {document_id} not found.",
            )
        document.signed_url = await DocumentService._generate_signed_url(supabase, document.hash)
        return document

    @staticmethod
    async def _generate_signed_url(supabase: AsyncClient, file_hash: str) -> str | None:
        try:
            res = await supabase.storage.from_("docs").create_signed_url(file_hash, 3600)  # 1 hour expiration
            return res["signedURL"]
        except Exception as e:
            # Log the error, but don't fail the request if URL generation fails
            print(f"Error generating signed URL for {file_hash}: {e}")
            return None

    @staticmethod
    async def update(
        db: AsyncSession, document_id: UUID, document_data: DocumentUpdate
    ) -> Document:
        """Update an existing document."""
        result = await db.execute(select(Document).where(Document.id == document_id))
        document = result.scalar_one_or_none()
        if not document:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document with ID {document_id} not found.",
            )

        for key, value in document_data.model_dump(exclude_unset=True).items():
            setattr(document, key, value)

        db.add(document)
        await db.commit()
        await db.refresh(document)
        return document

    @staticmethod
    async def delete(db: AsyncSession, document_id: UUID) -> None:
        """Delete a document by ID."""
        result = await db.execute(select(Document).where(Document.id == document_id))
        document = result.scalar_one_or_none()
        if not document:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document with ID {document_id} not found.",
            )
        await db.delete(document)
        await db.flush()

    @staticmethod
    async def check_documents_ownership(
        db: AsyncSession, document_ids: List[UUID], user_id: str
    ) -> bool:
        """Check if all documents in a list are owned by a specific user."""
        if not document_ids:
            return True  # No documents to check, so ownership is implicitly true

        result = await db.execute(
            select(Document).where(Document.hash.in_(document_ids))
        )
        documents = result.scalars().all()

        if len(documents) != len(document_ids):
            # Some documents were not found, or duplicates in document_ids
            return False

        for doc in documents:
            if str(doc.owner_id) != user_id:
                return False
        return True

    @staticmethod
    async def save_to_bucket(
        supabase: AsyncClient, hash: str, raw_file: bytes, content_type: str
    ):
        return await supabase.storage.from_("docs").upload(
            file=raw_file,
            path=hash,
            file_options={
                "content-type": content_type,
                "cache-control": "3600",
                "upsert": "false",
            },
        )

    @staticmethod
    def compute_hash(raw: bytes) -> str:
        """Compute SHA-256 hash for binary bytes."""
        return hashlib.sha256(raw).hexdigest()

    @staticmethod
    async def compute_upload_hash(upload_file: UploadFile) -> str:
        """Compute SHA-256 hash for a streamed upload file."""
        sha256 = hashlib.sha256()
        while chunk := await upload_file.read(8192):
            sha256.update(chunk)
        await upload_file.seek(0)
        return sha256.hexdigest()
