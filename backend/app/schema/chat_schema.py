from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field
from typing import List, Optional
from app.schema.document_schema import DocumentRead


### Message Schema


class MessageBase(BaseModel):
    role: str
    content: str


class MessageCreate(MessageBase):
    conversation_id: UUID
    document_ids: List[str] = []
    sources: Optional[List[str]] = None


class MessageRead(MessageBase):
    id: UUID
    conversation_id: UUID
    created_at: datetime
    sources: Optional[List[str]] = None
    class Config:
        from_attributes = True


### Conversation Schema


class MessageUpdate(MessageBase):
    pass


class ConversationBase(BaseModel):
    title: Optional[str] = None


class ConversationCreate(ConversationBase):
    document_ids: List[UUID] | None = None  # for attaching docs if many-to-many


class ConversationUpdate(ConversationBase):
    pass


class ConversationRead(ConversationBase):
    id: UUID
    user_id: UUID
    created_at: datetime
    messages: List[MessageRead] = []
    documents: List[DocumentRead] = []

    class Config:
        from_attributes = True
