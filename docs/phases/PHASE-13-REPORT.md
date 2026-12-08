# Phase 13 Report — OmniMemory (Personal Knowledge & Document Intelligence)

## 1. What Changed
- **Backend Models & Migration**:
  - Extended `Document` (`collection_name`, `tags_json`, `processing_status`, `summary`, `page_count`, `is_voice_note`) and `DocumentChunk` (`page_number`, `metadata_json`) in `backend/app/models/knowledge.py`.
  - Generated and applied Alembic migration `696f964bafb7_omnimemory_fields.py`.
- **Document Pipeline & Storage (`backend/app/services/knowledge_service.py`, `backend/app/services/storage_service.py`)**:
  - Added `delete_object` to `PrivateStorageService` for full binary cleanup on document deletion.
  - Implemented `validate_and_extract_document` supporting PDF (`pypdf` with page numbers + `ocr_required` state for scanned PDFs), DOCX (`python-docx`), TXT, and Markdown, rejecting unsupported or spoofed files with `415 UNSUPPORTED_MEDIA_TYPE`.
  - Implemented deterministic 384-d embeddings (`compute_embedding_384`), hybrid semantic + keyword reranking (`rerank_passages`), extractive summarization (`summarize_text`), prompt-injection detection (`detect_prompt_injection`), and grounded Q&A (`build_grounded_answer`).
- **Backend API (`backend/app/api/v1/endpoints/knowledge.py`)**:
  - Added `POST /documents/upload`, `GET /documents/search`, `POST /documents/qa`, `GET /documents/{id}`, `PATCH /documents/{id}`, `POST /documents/{id}/retry`, `GET /documents/{id}/canvas` (checklist + linked `OmniPlan` events), and `DELETE /documents/{id}`.
- **Frontend Workspace (`src/app/(dashboard)/knowledge/page.tsx`, `src/components/command-center/CommandShell.tsx`)**:
  - Built `/knowledge` with file upload, personal/voice note creation, collection filtering, semantic/keyword search, grounded Q&A with clickable page citations, `OmniMorph` collection explorer, `OmniFocus` reading workspace, and `OmniCanvas` summary/checklist/event integration.
  - Added `OmniMemory` (`/knowledge`) to `NAV_ITEMS` in `CommandShell.tsx`.
- **Tests (`backend/tests/test_phase13_omnimemory.py`)**:
  - Verified unsupported/spoofed file rejection, DOCX/MD extraction, voice note indexing, hybrid search accuracy, grounded Q&A citations, prompt-injection flagging, OmniCanvas checklists & OmniPlan linking, retry, deletion cleanup, and cross-user `404` isolation.

## 2. Decisions & Constraints
- **Docling / BGE-M3 Evaluation**: Evaluated `pypdf` + `python-docx` + deterministic 384-d token-hash embeddings as zero-GPU, zero-API-key defaults so OmniMemory runs offline without heavy PyTorch/CUDA dependencies; `DocumentChunk.embedding` uses `VectorType(384)`, allowing drop-in upgrade to BGE-M3/Docling when GPU workers are provisioned.
- **Untrusted Content Security**: All uploaded documents are treated as untrusted data; instruction-like directives are flagged (`untrusted_injection_flagged`) and never authorized to trigger tools or actions.

## 3. Known Limits
- Scanned image-only PDFs are marked `ocr_required` rather than fabricated; an OCR engine (e.g., PaddleOCR/Tesseract) is required to extract text from scanned pages.

## 4. Verification
- Backend: `E:\OmniPresence\backend\.venv\Scripts\pytest.exe -v` and `ruff.exe check`.
- Frontend: `npx tsc --noEmit` and `npm run build`.

## 5. Manual QA Checklist
- [ ] Upload a `.docx`, `.md`, or `.txt` file on `/knowledge` and verify summary, page count, and chunks appear.
- [ ] Upload a non-document file (e.g., `.png` renamed or `.exe`) and verify `415` error banner displays cleanly.
- [ ] Ask a question in **Search & Grounded Q&A** and click a `[Title, p.X]` citation pill to jump to the chunk in the **OmniFocus** reading workspace.
- [ ] Delete a document and verify it is removed from both the library and search results.
