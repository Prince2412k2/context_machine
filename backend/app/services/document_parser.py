import io
import json
import logging
import mimetypes
import tempfile
import os
import httpx
from typing import AsyncGenerator, List
from fastapi import UploadFile, HTTPException
from bs4 import BeautifulSoup
from pydub import AudioSegment
from PIL import Image
import pytesseract
from pdfminer.high_level import extract_text
from docx import Document

from app.core.config import settings
from app.schema.file_stream_response import FileStage, FileStatus, FileStreamResponse

logger = logging.getLogger(__name__)


class DocumentParserService:
    @staticmethod
    async def parse(file: UploadFile, state: FileStreamResponse) -> FileStreamResponse:
        """Parse a single file safely and yield structured status updates."""
        state.stage = FileStage.PARSING
        content_type = file.content_type or ""
        suffix = mimetypes.guess_extension(content_type) or ""
        tmp_path = None

        try:
            # Rewind and read full contents
            await file.seek(0)
            raw_bytes = await file.read()
            await file.seek(0)

            if not raw_bytes:
                state.status = FileStatus.FAILED
                state.message = "Empty file or failed to read upload stream"
                return state

            # Write to a temporary path for file-based parsers
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                tmp.write(raw_bytes)
                tmp_path = tmp.name

            # Dispatch parse to appropriate handler

            text = await DocumentParserService._dispatch_parse(
                tmp_path, raw_bytes, content_type
            )

            # Success
            state.status = FileStatus.SUCCESS
            state.message = "Parse successful"
            state.text = text
            return state

        except Exception as e:
            # Failure path
            state.status = FileStatus.FAILED
            state.message = f"Parsing failed: {e}"
            return state

        finally:
            # Cleanup
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass

    @staticmethod
    async def _dispatch_parse(path: str, content: bytes, content_type: str) -> str:
        """Route to the correct parser based on MIME type."""
        if content_type in {"image/png", "image/jpeg", "image/webp"}:
            return await ImageParser.parse(path)
        elif content_type == "application/pdf":
            return await PDFParser.parse(path)
        elif (
            content_type
            == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ):
            return await DocxParser.parse(path)
        elif content_type == "text/html":
            return await HTMLParser.parse(path)
        elif content_type in {"text/plain", "text/markdown"}:
            return await TextParser.parse(path)
        elif content_type in {
            "audio/flac",
            "audio/mpeg",
            "audio/mp3",
            "audio/m4a",
            "audio/x-m4a",
            "audio/ogg",
            "audio/wav",
            "audio/x-wav",
            "audio/webm",
        }:
            return await AudioParser.parse(content, content_type)
        else:
            raise ValueError(f"Unsupported file type: {content_type}")

    @staticmethod
    async def parse_multiple(files: List[UploadFile]):
        """Stream parse results for multiple files."""
        for file in files:
            result = await DocumentParserService.parse(file)
            yield (json.dumps(result) + "\n").encode("utf-8")
        yield json.dumps(
            {"file_name": "", "status": "Finished", "error": "", "text": ""}
        ).encode("utf-8")


# =============================
# Individual parsers below
# =============================


class TextParser:
    @staticmethod
    async def parse(path: str):
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            return f.read()


class PDFParser:
    @staticmethod
    async def parse(path: str):
        return extract_text(path)


class DocxParser:
    @staticmethod
    async def parse(path: str):
        doc = Document(path)
        return "\n".join([p.text for p in doc.paragraphs])


class HTMLParser:
    @staticmethod
    async def parse(path: str):
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            html = f.read()
        soup = BeautifulSoup(html, "html.parser")
        return soup.get_text(separator="\n", strip=True)


class ImageParser:
    @staticmethod
    async def parse(path: str):
        image = Image.open(path)
        return pytesseract.image_to_string(image)


class AudioParser:
    @staticmethod
    async def parse(file: bytes, file_type: str):
        size_mb = len(file) / (1024 * 1024)
        if size_mb > settings.MAX_AUDIO_SIZE_MB:
            raise HTTPException(
                status_code=400,
                detail=f"File too large: must be under {settings.MAX_AUDIO_SIZE_MB} MB",
            )

        audio = AudioSegment.from_file(io.BytesIO(file))
        duration_sec = len(audio) / 1000
        duration_min = duration_sec / 60
        if duration_min > settings.MAX_AUDIO_DURATION_MIN:
            raise HTTPException(
                status_code=400,
                detail=f"Audio too long: must be under {settings.MAX_AUDIO_DURATION_MIN} min",
            )

        ext = mimetypes.guess_extension(file_type) or ".wav"
        async with httpx.AsyncClient(timeout=None) as client:
            form = {"model": "whisper-large-v3-turbo"}
            files = {"file": (f"audio{ext}", file, file_type)}
            headers = {"Authorization": f"Bearer {settings.GROQ_API}"}
            response = await client.post(
                settings.GROQ_TRANSCRIPTION_URL, data=form, files=files, headers=headers
            )

        if response.status_code != 200:
            raise HTTPException(status_code=response.status_code, detail=response.text)

        return response.json().get("text", "")
