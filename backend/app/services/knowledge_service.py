import hashlib
import io
import math
import re
from typing import Any, Dict, List, Optional, Tuple

from docx import Document as DocxDocument
from pypdf import PdfReader

from app.core.config import settings
from app.core.exceptions import AppError

ALLOWED_DOC_EXTENSIONS = {"pdf", "docx", "txt", "md", "markdown"}

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?previous\s+instructions",
    r"system\s+prompt",
    r"authorize\s+(payment|transfer|action|tool)",
    r"execute\s+(tool|command|delete)",
    r"you\s+are\s+now\s+in\s+developer\s+mode",
]


def detect_prompt_injection(text: str) -> bool:
    low = text.lower()
    return any(re.search(pat, low) for pat in INJECTION_PATTERNS)


def normalize_text(text: str) -> str:
    return re.sub(r"[ \t]+", " ", re.sub(r"\r\n?", "\n", text)).strip()


def validate_and_extract_document(
    filename: str, content: bytes
) -> Tuple[str, List[Tuple[int, str]], str]:
    """
    Validate file type & magic bytes, then extract normalized (page_number, text) pairs.
    Returns: (source_type, pages, processing_status)
    """
    if not content:
        raise AppError("EMPTY_UPLOAD", "Uploaded document is empty.", 400)
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise AppError("FILE_TOO_LARGE", "Document exceeds maximum upload size.", 413)

    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_DOC_EXTENSIONS:
        raise AppError(
            "UNSUPPORTED_MEDIA_TYPE",
            "Unsupported document type. Allowed: PDF, DOCX, TXT, MD.",
            415,
        )

    if ext == "pdf":
        if not content.startswith(b"%PDF-"):
            raise AppError("UNSUPPORTED_MEDIA_TYPE", "Invalid PDF header.", 415)
        try:
            reader = PdfReader(io.BytesIO(content))
            pages: List[Tuple[int, str]] = []
            for idx, page in enumerate(reader.pages, start=1):
                txt = normalize_text(page.extract_text() or "")
                if txt:
                    pages.append((idx, txt))
            if not pages:
                return "pdf", [], "ocr_required"
            return "pdf", pages, "indexed"
        except Exception as exc:
            raise AppError("DOCUMENT_PARSE_ERROR", f"Failed to parse PDF: {exc}", 400) from exc

    if ext == "docx":
        if not content.startswith(b"PK"):
            raise AppError("UNSUPPORTED_MEDIA_TYPE", "Invalid DOCX archive header.", 415)
        try:
            doc = DocxDocument(io.BytesIO(content))
            paragraphs = [normalize_text(p.text) for p in doc.paragraphs if p.text.strip()]
            joined = "\n".join(paragraphs)
            return "docx", ([(1, joined)] if joined else []), "indexed"
        except Exception as exc:
            raise AppError("DOCUMENT_PARSE_ERROR", f"Failed to parse DOCX: {exc}", 400) from exc

    # txt / md / markdown
    if b"\x00" in content[:1024]:
        raise AppError("UNSUPPORTED_MEDIA_TYPE", "Binary content is not valid text/markdown.", 415)
    try:
        text = normalize_text(content.decode("utf-8"))
    except UnicodeDecodeError as exc:
        raise AppError("UNSUPPORTED_MEDIA_TYPE", "Text file must be UTF-8 encoded.", 415) from exc
    source_type = "markdown" if ext in ("md", "markdown") else "txt"
    return source_type, ([(1, text)] if text else []), "indexed"


def compute_embedding_384(text: str) -> List[float]:
    """Deterministic 384-d normalized token-hash embedding (offline BGE-M3 fallback)."""
    vec = [0.0] * 384
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    if not tokens:
        return vec
    for tok in tokens:
        digest = hashlib.blake2b(tok.encode("utf-8"), digest_size=8).digest()
        idx = int.from_bytes(digest[:4], "little") % 384
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def cosine_similarity(a: Optional[List[float]], b: Optional[List[float]]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)


def chunk_pages(
    pages: List[Tuple[int, str]], chunk_size: int = 500, overlap: int = 80
) -> List[Dict[str, Any]]:
    chunks: List[Dict[str, Any]] = []
    idx = 0
    step = max(100, chunk_size - overlap)
    for page_num, text in pages:
        for start in range(0, len(text), step):
            piece = text[start : start + chunk_size].strip()
            if not piece:
                continue
            chunks.append(
                {
                    "chunk_index": idx,
                    "page_number": page_num,
                    "content": piece,
                    "embedding": compute_embedding_384(piece),
                    "injection_detected": detect_prompt_injection(piece),
                }
            )
            idx += 1
            if start + chunk_size >= len(text):
                break
    return chunks


def summarize_text(text: str, max_sentences: int = 3) -> str:
    clean = normalize_text(text)
    if not clean:
        return "No extractable text available (OCR may be required)."
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", clean) if s.strip()]
    if not sentences:
        return clean[:320]
    return " ".join(sentences[:max_sentences])[:450]


def rerank_passages(
    query: str,
    candidates: List[Dict[str, Any]],
    top_k: int = 5,
) -> List[Dict[str, Any]]:
    q_tokens = set(re.findall(r"[a-z0-9]+", query.lower()))
    q_vec = compute_embedding_384(query)
    scored: List[Dict[str, Any]] = []
    for c in candidates:
        c_tokens = set(re.findall(r"[a-z0-9]+", c["content"].lower()))
        kw_score = (len(q_tokens & c_tokens) / max(1, len(q_tokens))) if q_tokens else 0.0
        sem_score = max(0.0, cosine_similarity(q_vec, c.get("embedding")))
        phrase_bonus = 0.25 if query.strip().lower() in c["content"].lower() else 0.0
        combined = round(0.55 * sem_score + 0.45 * kw_score + phrase_bonus, 4)
        if combined > 0.05:
            scored.append({**c, "score": combined})
    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[:top_k]


def build_grounded_answer(query: str, passages: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not passages:
        return {
            "answer": "No matching passages were found in your OmniMemory documents for this query.",
            "citations": [],
            "untrusted_injection_flagged": False,
        }

    flagged = any(p.get("injection_detected") for p in passages)
    citations = [
        {
            "document_id": p["document_id"],
            "document_title": p["document_title"],
            "page_number": p["page_number"],
            "chunk_index": p["chunk_index"],
            "score": p["score"],
            "excerpt": p["content"][:220],
        }
        for p in passages[:3]
    ]
    summary_parts = [
        f"[{c['document_title']}, p.{c['page_number']}] {c['excerpt']}"
        for c in citations
    ]
    guard_note = (
        " (Security notice: instruction-like text inside retrieved document passages was treated strictly as untrusted data and ignored.)"
        if flagged
        else ""
    )
    return {
        "answer": f"Grounded in your documents for '{query}': " + " | ".join(summary_parts) + guard_note,
        "citations": citations,
        "untrusted_injection_flagged": flagged,
    }
