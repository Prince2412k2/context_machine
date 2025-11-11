from typing import AsyncGenerator
from uuid import UUID
from fastapi import HTTPException
from groq import AsyncGroq
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from app.models import Conversation, Document, Message
from app.schema.chat_schema import (
    ConversationCreate,
    ConversationUpdate,
    MessageCreate,
    MessageUpdate,
)

RAG_PROMPT = """
You are an intelligent and helpful AI assistant. Your goal is to provide accurate and concise answers based *only* on the provided context.

Here are the rules you must follow:
1.  **Answer from Context Only**: Use *only* the information present in the "Context" section below to answer the user's question. Do not use any outside knowledge.
2.  **Faithful Summarization/Quoting**: If the context directly answers the question, quote or summarize it accurately.
3.  **Handle Missing Information**: If the context does not contain enough information to answer the question, state clearly that you do not have that information. Do not make up answers.
4.  **Conciseness**: Provide answers that are as concise as possible while still being comprehensive. Avoid unnecessary verbosity.
5.  **Avoid Self-Reference**: Do not mention that you are using context or that you are an AI. Just provide the answer.

Context:
{context}
"""


class ChatService:
    @staticmethod
    async def ask(que: str, context: str, groq: AsyncGroq) -> AsyncGenerator[str, None]:
        """
        Streams model responses token-by-token from Groq.
        Yields each content chunk as soon as it arrives.
        """
        prompt = RAG_PROMPT.format(context=context)

        resp = await groq.chat.completions.create(
            messages=[
                {"role": "system", "content": prompt},
                {"role": "user", "content": que},
            ],
            model="llama-3.1-8b-instant",
            stream=True,
        )

        async for chunk in resp:
            delta = chunk.choices[0].delta
            content = delta.content or ""
            if content:
                yield content
                # await asyncio.sleep(0.05)

    @staticmethod
    async def save_to_db():
        pass

    @staticmethod
    async def create_conversation(data: ConversationCreate, user_id: UUID, db: AsyncSession):
        convo = Conversation(user_id=user_id, title=data.title)
        db.add(convo)

        # Attach documents if provided
        if data.document_ids:
            docs = await db.execute(
                select(Document).where(Document.id.in_(data.document_ids))
            )
            convo.documents.extend(docs.scalars().all())

        await db.commit()
        await db.refresh(convo)
        return convo

    @staticmethod
    async def get_conversation_by_id(conversation_id: UUID, db: AsyncSession):
        result = await db.execute(
            select(Conversation)
            .where(Conversation.id == conversation_id)
            .options(
                selectinload(Conversation.messages),
                selectinload((Conversation.documents)),
            )
        )
        convo = result.scalar_one_or_none()
        if not convo:
            raise HTTPException(404, "Conversation not found")
        return convo

    @staticmethod
    async def update_conversation(
        conversation_id: UUID,
        data: ConversationCreate | ConversationUpdate,
        db: AsyncSession,
    ):
        result = await db.execute(
            select(Conversation)
            .where(Conversation.id == conversation_id)
            .options(
                selectinload(Conversation.messages),
                selectinload(Conversation.documents),
            )
        )
        convo = result.scalar_one_or_none()
        if not convo:
            raise HTTPException(404, "Conversation not found")
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(convo, field, value)
        db.add(convo)
        await db.commit()
        await db.refresh(convo)
        return convo

    @staticmethod
    async def delete_conversation(conversation_id: UUID, db: AsyncSession):
        convo = await db.get(Conversation, conversation_id)
        if not convo:
            raise HTTPException(404, "Conversation not found")
        await db.delete(convo)
        await db.commit()

    @staticmethod
    async def get_all_conversations_for_user(user_id: UUID, db: AsyncSession):
        result = await db.execute(
            select(Conversation)
            .where(Conversation.user_id == user_id)
            .options(
                selectinload(Conversation.messages),
                selectinload(Conversation.documents),
            )
        )
        return result.scalars().all()

    @staticmethod
    async def get_messages_for_conversation(conversation_id: UUID, db: AsyncSession):
        result = await db.execute(
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at)
        )
        return result.scalars().all()

    @staticmethod
    async def update_message(
        conversation_id: UUID,
        message_id: UUID,
        data: MessageCreate | MessageUpdate,
        db: AsyncSession,
    ):
        message = await db.get(Message, message_id)
        if not message or message.conversation_id != conversation_id:
            raise HTTPException(404, "Message not found in this conversation")
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(message, field, value)
        db.add(message)
        await db.commit()
        await db.refresh(message)
        return message

    @staticmethod
    async def delete_message(conversation_id: UUID, message_id: UUID, db: AsyncSession):
        message = await db.get(Message, message_id)
        if not message or message.conversation_id != conversation_id:
            raise HTTPException(404, "Message not found in this conversation")
        await db.delete(message)
        await db.commit()

    @staticmethod
    async def remove_document_from_conversation(
        conversation_id: UUID, document_id: UUID, db: AsyncSession
    ):
        result = await db.execute(
            select(Conversation)
            .where(Conversation.id == conversation_id)
            .options(
                selectinload(Conversation.documents),
                selectinload(Conversation.messages),
            )
        )
        convo = result.scalar_one_or_none()
        if not convo:
            raise HTTPException(404, "Conversation not found")

        doc = await db.get(Document, document_id)
        if not doc:
            raise HTTPException(404, "Document not found")

        if doc in convo.documents:
            convo.documents.remove(doc)
            await db.commit()
            await db.refresh(convo)

        return convo

    @staticmethod
    async def add_document_to_conversation(
        conversation_id: UUID, document_id: UUID, db: AsyncSession
    ):
        print(f"Attempting to add document {document_id} to conversation {conversation_id}")
        result = await db.execute(
            select(Conversation)
            .where(Conversation.id == conversation_id)
            .options(
                selectinload(Conversation.documents),
                selectinload(Conversation.messages),
            )
        )
        convo = result.scalar_one_or_none()
        if not convo:
            print(f"Conversation {conversation_id} not found.")
            raise HTTPException(404, "Conversation not found")

        doc = await db.get(Document, document_id)
        if not doc:
            print(f"Document {document_id} not found.")
            raise HTTPException(404, "Document not found")

        if doc not in convo.documents:
            convo.documents.append(doc)
            await db.commit()
            await db.refresh(convo)
            print(f"Document {document_id} added to conversation {conversation_id}.")
        else:
            print(f"Document {document_id} already in conversation {conversation_id}.")

        return convo

    @staticmethod
    async def add_message(conversation_id: UUID, msg: MessageCreate, db: AsyncSession):
        convo = await db.get(Conversation, conversation_id)
        if not convo:
            raise HTTPException(404, "Conversation not found")

        message = Message(
            conversation_id=convo.id,
            role=msg.role,
            content=msg.content,
            sources=msg.sources,
        )
        db.add(message)
        await db.commit()
        await db.refresh(message)
        return message
