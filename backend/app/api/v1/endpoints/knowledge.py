import math
import re
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import User
from app.models.knowledge import Document, DocumentChunk
from app.models.planning import CalendarEvent
from app.repositories.base import UserScopedRepository
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationMeta
from app.services.knowledge_service import (
    build_grounded_answer,
    chunk_pages,
    normalize_text,
    rerank_passages,
    summarize_text,
    validate_and_extract_document,
)
from app.services.storage_service import storage_service

router = APIRouter()


class DocumentOut(BaseModel):
    id: str
    user_id: str
    title: str
    source_type: str
    collection_name: str
    tags_json: List[str]
    processing_status: str
    summary: Optional[str] = None
    page_count: int
    is_voice_note: bool
    storage_key: Optional[str] = None
    content_text: Optional[str] = None

    model_config = {"from_attributes": True}


class NoteCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content_text: str = Field(min_length=1)
    source_type: str = Field(default="note", pattern="^(note|voice_note|markdown|txt)$")
    collection_name: str = Field(default="General", min_length=1, max_length=80)
    tags_json: List[str] = Field(default_factory=list)
    is_voice_note: bool = False


class DocumentUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    collection_name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    tags_json: Optional[List[str]] = None
    content_text: Optional[str] = None


class DocumentQARequest(BaseModel):
    query: str = Field(min_length=2, max_length=500)
    collection_name: Optional[str] = None
    document_id: Optional[str] = None


async def _index_pages(
    db: AsyncSession,
    user_id: str,
    doc: Document,
    pages: List[tuple[int, str]],
) -> None:
    await db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == doc.id))
    chunks = chunk_pages(pages)
    for c in chunks:
        db.add(
            DocumentChunk(
                user_id=user_id,
                document_id=doc.id,
                chunk_index=c["chunk_index"],
                page_number=c["page_number"],
                content=c["content"],
                embedding=c["embedding"],
                metadata_json={
                    "source_title": doc.title,
                    "page_number": c["page_number"],
                    "injection_detected": c["injection_detected"],
                },
            )
        )


@router.get("/documents", response_model=PaginatedResponse[DocumentOut])
async def list_documents(
    collection: Optional[str] = Query(default=None),
    tag: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Document).where(
        Document.user_id == current_user.id, Document.deleted_at.is_(None)
    )
    if collection:
        stmt = stmt.where(Document.collection_name == collection)
    rows = (await db.execute(stmt.order_by(Document.created_at.desc()))).scalars().all()
    if tag:
        tl = tag.strip().lower()
        rows = [r for r in rows if any(t.lower() == tl for t in (r.tags_json or []))]
    if q and q.strip():
        ql = q.strip().lower()
        rows = [
            r
            for r in rows
            if ql in r.title.lower()
            or ql in (r.content_text or "").lower()
            or ql in (r.summary or "").lower()
        ]
    total = len(rows)
    sliced = rows[(page - 1) * page_size : page * page_size]
    return PaginatedResponse(
        data=[DocumentOut.model_validate(r) for r in sliced],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total=total,
            total_pages=math.ceil(total / page_size) if total else 0,
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/documents", response_model=ApiResponse[DocumentOut], status_code=status.HTTP_201_CREATED)
async def create_document(
    payload: NoteCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    clean = normalize_text(payload.content_text)
    doc = Document(
        user_id=current_user.id,
        title=payload.title,
        source_type="voice_note" if payload.is_voice_note else payload.source_type,
        collection_name=payload.collection_name,
        tags_json=payload.tags_json,
        processing_status="indexed",
        summary=summarize_text(clean),
        page_count=1,
        is_voice_note=payload.is_voice_note,
        content_text=clean,
    )
    db.add(doc)
    await db.flush()
    await _index_pages(db, current_user.id, doc, [(1, clean)])
    await db.commit()
    await db.refresh(doc)
    return ApiResponse(data=DocumentOut.model_validate(doc), request_id=request_id_ctx.get("-"))


@router.post("/documents/upload", response_model=ApiResponse[DocumentOut], status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    title: Optional[str] = Form(default=None),
    collection_name: str = Form(default="General"),
    tags: str = Form(default=""),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    raw = await file.read()
    filename = file.filename or "document.txt"
    source_type, pages, proc_status = validate_and_extract_document(filename, raw)

    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
    storage_key = storage_service._build_key(current_user.id, "documents", ext)
    # Persist bytes via storage backend (local or S3)
    if storage_key:
        from pathlib import Path
        from app.core.config import settings

        if settings.STORAGE_BACKEND == "s3":
            import boto3

            s3 = boto3.client(
                "s3",
                endpoint_url=settings.S3_ENDPOINT_URL,
                aws_access_key_id=settings.S3_ACCESS_KEY_ID,
                aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
                region_name=settings.S3_REGION,
            )
            s3.put_object(Bucket=settings.S3_BUCKET, Key=storage_key, Body=raw)
        else:
            dest = Path(settings.LOCAL_STORAGE_PATH).resolve() / storage_key
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(raw)

    full_text = "\n\n".join(txt for _, txt in pages)
    tag_list = [t.strip() for t in tags.split(",") if t.strip()]
    doc = Document(
        user_id=current_user.id,
        title=(title or filename)[:200],
        source_type=source_type,
        collection_name=collection_name,
        tags_json=tag_list,
        processing_status=proc_status,
        summary=summarize_text(full_text),
        page_count=max(1, len(pages)),
        storage_key=storage_key,
        content_text=full_text,
        metadata_json={"original_filename": filename, "byte_size": len(raw)},
    )
    db.add(doc)
    await db.flush()
    if pages:
        await _index_pages(db, current_user.id, doc, pages)
    await db.commit()
    await db.refresh(doc)
    return ApiResponse(data=DocumentOut.model_validate(doc), request_id=request_id_ctx.get("-"))


@router.get("/documents/search", response_model=ApiResponse[dict])
async def search_documents(
    q: str = Query(min_length=1, max_length=300),
    collection: Optional[str] = Query(default=None),
    top_k: int = Query(default=5, ge=1, le=20),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(DocumentChunk)
        .options(selectinload(DocumentChunk.document))
        .where(DocumentChunk.user_id == current_user.id)
    )
    rows = (await db.execute(stmt)).scalars().all()
    candidates = []
    for ch in rows:
        if not ch.document or ch.document.deleted_at is not None:
            continue
        if collection and ch.document.collection_name != collection:
            continue
        candidates.append(
            {
                "chunk_id": ch.id,
                "document_id": ch.document_id,
                "document_title": ch.document.title,
                "collection_name": ch.document.collection_name,
                "page_number": ch.page_number,
                "chunk_index": ch.chunk_index,
                "content": ch.content,
                "embedding": ch.embedding,
                "injection_detected": bool((ch.metadata_json or {}).get("injection_detected", False)),
            }
        )
    ranked = rerank_passages(q, candidates, top_k=top_k)
    return ApiResponse(
        data={"query": q, "results": ranked},
        request_id=request_id_ctx.get("-"),
    )


@router.post("/documents/qa", response_model=ApiResponse[dict])
async def qa_documents(
    payload: DocumentQARequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(DocumentChunk)
        .options(selectinload(DocumentChunk.document))
        .where(DocumentChunk.user_id == current_user.id)
    )
    if payload.document_id:
        doc_repo = UserScopedRepository(db, Document)
        await doc_repo.get_owned(payload.document_id, current_user.id)
        stmt = stmt.where(DocumentChunk.document_id == payload.document_id)

    rows = (await db.execute(stmt)).scalars().all()
    candidates = []
    for ch in rows:
        if not ch.document or ch.document.deleted_at is not None:
            continue
        if payload.collection_name and ch.document.collection_name != payload.collection_name:
            continue
        candidates.append(
            {
                "chunk_id": ch.id,
                "document_id": ch.document_id,
                "document_title": ch.document.title,
                "page_number": ch.page_number,
                "chunk_index": ch.chunk_index,
                "content": ch.content,
                "embedding": ch.embedding,
                "injection_detected": bool((ch.metadata_json or {}).get("injection_detected", False)),
            }
        )
    ranked = rerank_passages(payload.query, candidates, top_k=4)
    qa_result = build_grounded_answer(payload.query, ranked)
    return ApiResponse(data=qa_result, request_id=request_id_ctx.get("-"))


@router.get("/documents/{doc_id}", response_model=ApiResponse[dict])
async def get_document_detail(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Document)
    doc = await repo.get_owned(doc_id, current_user.id)
    chunks = (
        await db.execute(
            select(DocumentChunk)
            .where(DocumentChunk.document_id == doc.id, DocumentChunk.user_id == current_user.id)
            .order_by(DocumentChunk.chunk_index.asc())
        )
    ).scalars().all()
    return ApiResponse(
        data={
            **DocumentOut.model_validate(doc).model_dump(),
            "chunks": [
                {
                    "id": c.id,
                    "chunk_index": c.chunk_index,
                    "page_number": c.page_number,
                    "content": c.content,
                }
                for c in chunks
            ],
        },
        request_id=request_id_ctx.get("-"),
    )


@router.patch("/documents/{doc_id}", response_model=ApiResponse[DocumentOut])
async def update_document(
    doc_id: str,
    payload: DocumentUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Document)
    doc = await repo.get_owned(doc_id, current_user.id)
    if payload.title is not None:
        doc.title = payload.title
    if payload.collection_name is not None:
        doc.collection_name = payload.collection_name
    if payload.tags_json is not None:
        doc.tags_json = payload.tags_json
    if payload.content_text is not None:
        clean = normalize_text(payload.content_text)
        doc.content_text = clean
        doc.summary = summarize_text(clean)
        await _index_pages(db, current_user.id, doc, [(1, clean)])
    await db.commit()
    await db.refresh(doc)
    return ApiResponse(data=DocumentOut.model_validate(doc), request_id=request_id_ctx.get("-"))


@router.post("/documents/{doc_id}/retry", response_model=ApiResponse[DocumentOut])
async def retry_document_processing(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Document)
    doc = await repo.get_owned(doc_id, current_user.id)
    text = normalize_text(doc.content_text or "")
    if text:
        doc.processing_status = "indexed"
        doc.summary = summarize_text(text)
        await _index_pages(db, current_user.id, doc, [(1, text)])
    else:
        doc.processing_status = "ocr_required"
    await db.commit()
    await db.refresh(doc)
    return ApiResponse(data=DocumentOut.model_validate(doc), request_id=request_id_ctx.get("-"))


@router.get("/documents/{doc_id}/canvas", response_model=ApiResponse[dict])
async def document_canvas(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """OmniCanvas structured view: summary, citations, action checklist, and linked OmniPlan events."""
    repo = UserScopedRepository(db, Document)
    doc = await repo.get_owned(doc_id, current_user.id)
    text = doc.content_text or ""
    checklist_lines = [
        re.sub(r"^[-*•\[\]x ]+", "", line).strip()
        for line in text.splitlines()
        if line.strip().startswith(("-", "*", "•", "[ ]", "[x]"))
    ][:8]

    events = (
        await db.execute(
            select(CalendarEvent).where(
                CalendarEvent.user_id == current_user.id,
                CalendarEvent.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    title_words = {
        w for w in re.findall(r"[a-z0-9]+", doc.title.lower()) if len(w) > 3 and w not in {"docx", "markdown"}
    }
    linked_events = [
        {"id": ev.id, "title": ev.title, "starts_at": ev.starts_at.isoformat()}
        for ev in events
        if any(w in ev.title.lower() for w in title_words)
    ]

    return ApiResponse(
        data={
            "document_id": doc.id,
            "title": doc.title,
            "summary": doc.summary,
            "checklist": checklist_lines,
            "linked_events": linked_events,
        },
        request_id=request_id_ctx.get("-"),
    )


@router.delete("/documents/{doc_id}", response_model=ApiResponse[dict])
async def delete_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Document)
    doc = await repo.get_owned(doc_id, current_user.id)
    if doc.storage_key:
        storage_service.delete_object(doc.storage_key)
    await db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == doc.id))
    await db.delete(doc)
    await db.commit()
    return ApiResponse(data={"deleted": doc_id}, request_id=request_id_ctx.get("-"))
