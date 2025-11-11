from enum import Enum
from typing import Optional
from pydantic import BaseModel


class FileStage(str, Enum):
    VALIDATION = "validation"
    PARSING = "parsing"
    EMBEDDING = "embedding"
    FINISHED = "finished"
    PENDING = "pending"
    SAVING = "saving"


class FileStatus(str, Enum):
    SUCCESS = "success"
    FAILED = "failed"
    SKIPPED = "skipped"  # useful if you skip duplicates
    PROCESSING = "processing"


class FileStreamResponse(BaseModel):
    file_name: str
    stage: FileStage = FileStage.PENDING
    status: FileStatus = FileStatus.PROCESSING
    message: Optional[str] = None
    text: Optional[str] = None
    duplicate: bool = False
