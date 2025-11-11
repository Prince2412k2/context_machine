from app.core.embedding import get_embbed
import numpy as np

from typing import Iterable, List, Optional, Tuple, Union
from qdrant_client import AsyncQdrantClient
from qdrant_client.http import models as qmodels
import uuid


class EmbeddingService:
    @staticmethod
    def embbed_doc(chunks: List[str]):
        """returns Vectors of 384 dimensions"""
        return get_embbed().embed(chunks)

    @staticmethod
    def embed_string(query: str):
        embeddings = iter(get_embbed().embed([query]))
        return next(embeddings)


class VectorService:
    COLLECTION_NAME = "documents"

    @staticmethod
    async def upsert_chunks(
        qdrant: AsyncQdrantClient,
        document_id: str,
        owner_id: Optional[uuid.UUID],
        chunks: List[str],
        embeddings: Iterable[np.ndarray],
    ):
        """
        Inserts or updates vector chunks for a document into Qdrant.
        Each chunk has its embedding, and all share the same document_id in payload.
        """
        points = []
        for idx, (chunk_text, embedding) in enumerate(zip(chunks, embeddings)):
            chunk_uuid = uuid.uuid4()

            points.append(
                qmodels.PointStruct(
                    id=str(chunk_uuid),
                    vector=embedding.tolist(),
                    payload={
                        "document_id": (document_id),
                        "owner_id": str(owner_id),
                        "text": chunk_text,
                    },
                )
            )
        await qdrant.upsert(
            collection_name=VectorService.COLLECTION_NAME,
            points=points,
        )

    @staticmethod
    async def delete_chunks_by_document(
        qdrant: AsyncQdrantClient, document_id: Union[uuid.UUID, str]
    ):
        """
        Deletes all chunks for a given document_id from Qdrant.
        """
        doc_id_str = str(document_id)

        await qdrant.delete(
            collection_name=VectorService.COLLECTION_NAME,
            points_selector=qmodels.FilterSelector(
                filter=qmodels.Filter(
                    must=[
                        qmodels.FieldCondition(
                            key="document_id",
                            match=qmodels.MatchValue(value=doc_id_str),
                        )
                    ]
                )
            ),
        )

    @staticmethod
    async def query_similar_chunks(
        qdrant: AsyncQdrantClient,
        query_embedding: np.ndarray,
        top_k: int = 15,
        owner_id: Optional[uuid.UUID] = None,
        document_ids: Optional[List[str]] = None,
    ) -> Tuple[str, List[str]]:
        """
        Queries Qdrant for the most similar chunks to the given embedding.
        """
        filters = []

        if owner_id is not None:
            filters.append(
                qmodels.FieldCondition(
                    key="owner_id", match=qmodels.MatchValue(value=str(owner_id))
                )
            )

        if document_ids:
            filters.append(
                qmodels.FieldCondition(
                    key="document_id",
                    match=qmodels.MatchAny(any=document_ids),
                )
            )

        query_filter = qmodels.Filter(must=filters) if filters else None
        results = await qdrant.search(
            collection_name=VectorService.COLLECTION_NAME,
            query_vector=query_embedding.tolist(),
            query_filter=query_filter,
            limit=top_k,
        )
        context = "\n"
        source = set()
        for r in results:
            text = r.payload["text"] if r.payload is not None else ""
            if not text:
                continue
            source.add(r.payload["document_id"])
            context += f"score :{r.score} \n {text} --- \n\n"
        return context, list(source)
