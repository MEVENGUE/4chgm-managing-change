"""Hybrid knowledge retrieval — keyword + semantic search (JSON embeddings, no pgvector required)."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.models import Document, DocumentChunk, Project
from app.services import embeddings
from app.services.vector_utils import as_float_list, cosine_similarity

STOP = frozenset({
    "the", "a", "an", "of", "to", "and", "for", "in", "on", "is", "are", "with", "our", "your",
    "le", "la", "les", "de", "des", "du", "une", "un", "au", "aux", "est", "en", "et", "pour",
    "sur", "quelle", "quel", "quels", "quelles", "dans", "avec", "par", "qui", "que",
})


@dataclass
class RetrievalHit:
    source_id: str
    title: str
    snippet: str
    score: float
    source_type: str  # document | project | chunk


def _fold(value: str) -> str:
    if value.isascii():
        return value.lower()
    return "".join(c for c in unicodedata.normalize("NFD", value.casefold()) if not unicodedata.combining(c))


def _tokenize(text_value: str) -> set[str]:
    return {t for t in re.findall(r"[^\W_]+", _fold(text_value)) if len(t) >= 2 and t not in STOP}


def _snippet(text: str, position: int) -> str:
    start = max(0, min(position - 60, len(text) - 240))
    return text[start:start + 240]


def keyword_search_documents(db: Session, workspace_id: str, query: str, limit: int = 5) -> list[RetrievalHit]:
    q = _fold(query.strip())
    if not q:
        return []
    tokens = _tokenize(query)
    docs = db.query(Document.id, Document.file_name, Document.extracted_text).filter(
        Document.workspace_id == workspace_id, Document.status.in_(("parsed", "indexed")),
    ).yield_per(32)
    hits: list[RetrievalHit] = []
    for doc in docs:
        name, body = _fold(doc.file_name), _fold(doc.extracted_text or "")
        positions = {t: body.find(t) for t in tokens}
        overlap = sum(1 for t, pos in positions.items() if pos >= 0 or t in name)
        exact = body.find(q)
        if overlap > 0 or exact >= 0 or q in name:
            score = overlap / max(1, len(tokens))
            position = exact if exact >= 0 else min((pos for pos in positions.values() if pos >= 0), default=0)
            snippet = _snippet(doc.extracted_text or doc.file_name, position)
            hits.append(RetrievalHit(doc.id, doc.file_name, snippet, min(0.95, 0.4 + score * 0.15), "document"))
    return sorted(hits, key=lambda h: h.score, reverse=True)[:limit]


def vector_search_chunks(db: Session, workspace_id: str, query: str, limit: int = 6) -> list[RetrievalHit]:
    """Semantic search using stored JSON embeddings (works without pgvector)."""
    rows = (
        db.query(Document.id, Document.file_name, DocumentChunk.chunk_text, DocumentChunk.embedding)
        .join(DocumentChunk, Document.id == DocumentChunk.document_id)
        .filter(Document.workspace_id == workspace_id, Document.status == "indexed",
                DocumentChunk.embedding.isnot(None))
    )
    if not rows.with_entities(Document.id).first():
        return []
    try:
        vectors = embeddings.generate_embeddings([query])
    except Exception:
        # A provider outage should not block local keyword search and project lookup.
        return []
    if not vectors:
        return []
    query_vec = vectors[0]

    best: dict[str, RetrievalHit] = {}
    for doc_id, name, text, embedding in rows.yield_per(64):
        emb = as_float_list(embedding)
        if not emb:
            continue
        score = cosine_similarity(query_vec, emb)
        if score <= 0 or (doc_id in best and score <= best[doc_id].score):
            continue
        best[doc_id] = RetrievalHit(doc_id, name, (text or "")[:240], float(score), "chunk")
    return sorted(best.values(), key=lambda h: h.score, reverse=True)[:limit]


def search_projects(db: Session, workspace_id: str, query: str, limit: int = 4) -> list[RetrievalHit]:
    tokens = _tokenize(query)
    if not tokens:
        return []
    # Keep private change-plan fields outside document retrieval and assistant context.
    projects = db.query(Project.id, Project.title, Project.description, Project.tags).filter(
        Project.workspace_id == workspace_id
    ).all()
    hits: list[RetrievalHit] = []
    for p in projects:
        hay = _fold(f"{p.title} {p.description} {' '.join(p.tags or [])}")
        overlap = sum(1 for t in tokens if t in hay)
        if overlap > 0:
            hits.append(
                RetrievalHit(
                    p.id,
                    p.title,
                    (p.description or "")[:240],
                    min(0.9, 0.35 + overlap * 0.12),
                    "project",
                )
            )
    return sorted(hits, key=lambda h: h.score, reverse=True)[:limit]


def hybrid_retrieve(db: Session, workspace_id: str, query: str, top_k: int = 8) -> list[RetrievalHit]:
    """Merge vector + keyword + project hits with score fusion."""
    if not query.strip():
        return []
    seen: dict[str, RetrievalHit] = {}
    for hit in vector_search_chunks(db, workspace_id, query, top_k):
        seen[f"document:{hit.source_id}"] = hit
    for hit in keyword_search_documents(db, workspace_id, query, top_k):
        key = f"{hit.source_type}:{hit.source_id}"
        if key not in seen:
            seen[key] = hit
        else:
            # A matching keyword and vector from one file form a single citation.
            hit.score = min(1.0, max(seen[key].score, hit.score) + min(seen[key].score, hit.score) * 0.3)
            seen[key] = hit
    for hit in search_projects(db, workspace_id, query, 4):
        key = f"{hit.source_type}:{hit.source_id}"
        seen[key] = hit
    ranked = sorted(seen.values(), key=lambda h: h.score, reverse=True)
    return ranked[:top_k]


def build_context_block(hits: list[RetrievalHit]) -> str:
    if not hits:
        return "No indexed knowledge matched this query."
    lines = []
    for i, h in enumerate(hits, 1):
        lines.append(f"[{i}] ({h.source_type}) {h.title}: {h.snippet}")
    return "\n".join(lines)
