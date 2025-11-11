from contextlib import asynccontextmanager
from typing import List
from uuid import UUID
from fastapi import Depends, FastAPI, HTTPException, UploadFile, File, status
from fastapi.responses import StreamingResponse
from groq import AsyncGroq
from qdrant_client import AsyncQdrantClient
from sqlalchemy.ext.asyncio import AsyncSession
from supabase import AsyncClient
from app.core.database import get_db
from app.core.embedding import embbed_model
from app.schema.chat_schema import (
    ConversationCreate,
    ConversationRead,
    ConversationUpdate,
    MessageCreate,
    MessageRead,
    MessageUpdate,
)
from app.schema.document_schema import DocumentRead, DocumentUpdate
from app.services.chat import ChatService
from app.services.document import DocumentService
from app.services.embeddings import EmbeddingService, VectorService
from app.core.database import init_db
from app.core.vector import get_qdrant, init_qdrant
from app.core.groq import get_groq, init_groq
from app.core.supabase import init_supabase, get_supabase
from app.services.file import FileService
import json
from app.core.database import AsyncSessionLocal
from fastapi.middleware.cors import CORSMiddleware
from app.core.security import get_current_user, TokenData, get_or_create_welcome_chat


@asynccontextmanager
async def lifespan(app: FastAPI):
    embbed_model.init()
    await init_db()
    await init_qdrant()
    await init_groq()
    await init_supabase()
    yield


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8080"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/get-welcome-chat")
async def get_welcome_chat(
    welcome_chat_id: UUID = Depends(get_or_create_welcome_chat),
):
    return {"conversation_id": welcome_chat_id}


@app.post("/doc/upload", response_class=StreamingResponse)
async def upload(
    files: List[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
    qdrant: AsyncQdrantClient = Depends(get_qdrant),
    supabase: AsyncClient = Depends(get_supabase),
    current_user: TokenData = Depends(get_current_user),
):
    """Upload multiple files at once"""

    async def event_stream():
        async for status in FileService.process_files(
            files, db, current_user.user_id, qdrant, supabase
        ):
            yield f"data: {json.dumps(status.model_dump())}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
    )


@app.delete("/doc/delete/{id}")
async def delete_doc(
    id: UUID,
    db: AsyncSession = Depends(get_db),
    qdrant: AsyncQdrantClient = Depends(get_qdrant),
    current_user: TokenData = Depends(get_current_user),
):
    async with db.begin():
        doc = await DocumentService.get_by_id(db, id)
        if not doc or str(doc.owner_id) != current_user.user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to delete this document",
            )

        await DocumentService.delete(db, id)
        try:
            await VectorService.delete_chunks_by_document(qdrant, id)
        except Exception as e:
            await db.rollback()
            raise HTTPException(status_code=400, detail=str(e))
        return {"status": "success"}


@app.post("/ask")
async def ask(
    convo_id: UUID,
    msg: MessageCreate,
    groq: AsyncGroq = Depends(get_groq),
    qdrant: AsyncQdrantClient = Depends(get_qdrant),
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
):
    # Verify conversation ownership
    conversation = await ChatService.get_conversation_by_id(convo_id, db)
    if not conversation or str(conversation.user_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this conversation",
        )

    # Verify document ownership if document_ids are provided
    if msg.document_ids:
        owned_documents = await DocumentService.check_documents_ownership(
            db, msg.document_ids, current_user.user_id
        )
        if not owned_documents:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access all specified documents",
            )

    query_embedd = EmbeddingService.embed_string(msg.content)
    context, sources = await VectorService.query_similar_chunks(
        query_embedding=query_embedd, qdrant=qdrant, document_ids=msg.document_ids
    )
    await ChatService.add_message(conversation_id=convo_id, msg=msg, db=db)
    gen = ChatService.ask(msg.content, context, groq)
    final_reply = ""

    async def stream():
        nonlocal final_reply
        async for content in gen:
            final_reply += content
            yield f"data: {json.dumps({'type': 'stream', 'data': content})}\n\n"
        yield f"data: {json.dumps({'type': 'final', 'data': final_reply, 'sources': sources})}\n\n"

        async with AsyncSessionLocal() as session:
            system_msg = MessageCreate(
                role="assistant",
                content=final_reply,
                conversation_id=convo_id,
                sources=sources,
            )
            await ChatService.add_message(
                conversation_id=convo_id, msg=system_msg, db=session
            )

    return StreamingResponse(stream(), media_type="text/event-stream")


@app.post("/chat")
async def create_chat(
    data: ConversationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
) -> ConversationRead:
    chat = await ChatService.create_conversation(data, UUID(current_user.user_id), db)
    return ConversationRead(
        title=chat.title,  # pyright: ignore
        id=chat.id,  # pyright: ignore
        user_id=chat.user_id,  # pyright: ignore
        created_at=chat.created_at,  # pyright: ignore
    )


@app.delete("/chat/{conversation_id}/document/{document_id}")
async def remove_document_from_conversation(
    conversation_id: UUID,
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
) -> ConversationRead:
    conversation = await ChatService.get_conversation_by_id(conversation_id, db)
    if not conversation or str(conversation.user_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this conversation",
        )
    chat = await ChatService.remove_document_from_conversation(
        conversation_id, document_id, db
    )
    return ConversationRead.model_validate(chat)


@app.post("/chat/{conversation_id}/document/{document_id}")
async def add_document_to_conversation(
    conversation_id: UUID,
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
) -> ConversationRead:
    conversation = await ChatService.get_conversation_by_id(conversation_id, db)
    if not conversation or str(conversation.user_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this conversation",
        )
    chat = await ChatService.add_document_to_conversation(
        conversation_id, document_id, db
    )
    return ConversationRead.model_validate(chat)


@app.put("/chat/{conversation_id}")
async def update_chat(
    conversation_id: UUID,
    data: ConversationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
) -> ConversationRead:
    conversation = await ChatService.get_conversation_by_id(conversation_id, db)
    if not conversation or str(conversation.user_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this conversation",
        )
    chat = await ChatService.update_conversation(conversation_id, data, db)
    return ConversationRead.model_validate(chat)


@app.delete("/chat/{conversation_id}")
async def delete_chat(
    conversation_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
):
    conversation = await ChatService.get_conversation_by_id(conversation_id, db)
    if not conversation or str(conversation.user_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this conversation",
        )
    await ChatService.delete_conversation(conversation_id, db)
    return {"status": "success", "message": "Conversation deleted successfully"}


@app.get("/chat/{conversation_id}/messages")
async def get_messages(
    conversation_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
) -> List[MessageRead]:
    conversation = await ChatService.get_conversation_by_id(conversation_id, db)
    if not conversation or str(conversation.user_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this conversation",
        )
    messages = await ChatService.get_messages_for_conversation(conversation_id, db)
    return [MessageRead.model_validate(message) for message in messages]


@app.put("/chat/{conversation_id}/message/{message_id}")
async def update_message(
    conversation_id: UUID,
    message_id: UUID,
    data: MessageUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
) -> MessageRead:
    conversation = await ChatService.get_conversation_by_id(conversation_id, db)
    if not conversation or str(conversation.user_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this conversation",
        )
    message = await ChatService.update_message(conversation_id, message_id, data, db)
    return MessageRead.model_validate(message)


@app.delete("/chat/{conversation_id}/message/{message_id}")
async def delete_message(
    conversation_id: UUID,
    message_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
):
    conversation = await ChatService.get_conversation_by_id(conversation_id, db)
    if not conversation or str(conversation.user_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this conversation",
        )
    await ChatService.delete_message(conversation_id, message_id, db)
    return {"status": "success", "message": "Message deleted successfully"}


@app.get("/doc/{document_id}")
async def get_doc(
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
    supabase: AsyncClient = Depends(get_supabase),
) -> DocumentRead:
    doc = await DocumentService.get_by_id(db, document_id, supabase)
    if not doc or str(doc.owner_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this document",
        )
    return DocumentRead.model_validate(doc)


@app.get("/docs/get")
async def get_all_docs(
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
    supabase: AsyncClient = Depends(get_supabase),
) -> List[DocumentRead]:
    docs = await DocumentService.get_all_documents_for_user(
        UUID(current_user.user_id), db, supabase
    )
    return [DocumentRead.model_validate(doc) for doc in docs]


@app.put("/doc/{document_id}")
async def update_doc(
    document_id: UUID,
    data: DocumentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
) -> DocumentRead:
    doc = await DocumentService.get_by_id(db, document_id)
    if not doc or str(doc.owner_id) != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this document",
        )
    doc = await DocumentService.update(db, document_id, data)
    return DocumentRead.model_validate(doc)


@app.get("/chats")
async def get_all_chats(
    db: AsyncSession = Depends(get_db),
    current_user: TokenData = Depends(get_current_user),
) -> List[ConversationRead]:
    chats = await ChatService.get_all_conversations_for_user(
        UUID(current_user.user_id), db
    )
    return [ConversationRead.model_validate(chat) for chat in chats]
