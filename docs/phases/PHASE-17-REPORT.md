# Phase 17 Report — AI Model Selection, Registry & Optimization Review

## 1. Model Selection & Comparison Matrix

| Capability | Selected Model | License | Est. RAM / VRAM | Quantization | Alternatives Evaluated | Deterministic Fallback |
|---|---|---|---|---|---|---|
| Reasoning & Tool Calling | `Qwen/Qwen2.5-7B-Instruct` | Apache-2.0 | 6.1 GB / 5.2 GB | Q4_K_M / AWQ | Llama-3.1-8B (custom license), Mistral-7B-v0.3, Gemma-2-9B (Gemma Terms), DeepSeek-R1-Distill-Qwen-7B | `op-deterministic-v2` (intent allowlist + Pydantic) |
| Garment Detection & Seg. | `Grounding DINO Tiny` + `SAM 2 Hiera Tiny` | Apache-2.0 | 2.0 GB / 1.8 GB | FP16 / ONNX INT8 | `BiRefNet` (MIT, optional BG removal) | `vision_pipeline.py` (PIL RGB histogram + keyword match) |
| Fashion Embeddings | `Marqo/marqo-fashionSigLIP` | Apache-2.0 | 1.5 GB / 1.2 GB | FP16 / ONNX | `patrickjohncyh/fashion-clip` (MIT) | `build_deterministic_embedding` (512-d vector) |
| Document Parsing & OCR | `docling` + `PaddleOCR-v4` | MIT / Apache-2.0 | 1.0 GB / 0 GB | ONNX CPU/GPU | `pypdf` + `python-docx` (active CPU default) | `pypdf` + `python-docx` + `ocr_required` flag |
| Text Embeddings & Reranker | `BAAI/bge-m3` + `BAAI/bge-reranker-v2-m3` | MIT | 2.5 GB / 2.2 GB | FP16 / ONNX INT8 | `all-MiniLM-L6-v2` (Apache-2.0) | `compute_embedding_384` + BM25/cosine reranker |
| Speech STT & TTS | `faster-whisper-small` + `Kokoro-82M` | MIT / Apache-2.0 | 1.0 GB / 0.8 GB | CTranslate2 INT8 | Web Speech API (browser native) | Browser Web Speech API + editable transcript |

> **Estimated vs. Measured Separation**: RAM/VRAM figures in the table above are **estimated** requirements for hosted GPU/CPU workers. Measured offline fallback metrics from `python -m benchmarks.run_benchmarks` are reported separately below.

## 2. Measured Local Benchmark Results (`local_cpu_deterministic_fallback`)
Command: `Set-Location E:\OmniPresence\backend; .\.venv\Scripts\python.exe -m benchmarks.run_benchmarks`
- **Intent & Safety Guard**: `6/6` (`100.0%`) in `0.019 ms`
- **Document Retrieval & Rerank**: `2/2` (`100.0%`) in `0.677 ms`
- **Vision Deterministic Baseline**: `2/3` (`66.7%`) in `24.285 ms` (demonstrates why GPU worker vision models are recommended for production garment classification, with `material_confidence` & user confirmation always enforced)
- **Transit Haversine**: `1/1` (`100.0%`) in `0.015 ms`

## 3. Runtime Controls & Deployment Architecture
- **Lazy Loading & Concurrency**: `ModelRuntimeManager` (`backend/app/services/model_registry.py`) enforces lazy model handle registration, `asyncio.Semaphore(4)` concurrency limits, and bounded TTL caching (`256` entries).
- **Worker Separation**: No GPU inference runs in the Next.js/Vercel frontend (`frontend_gpu_hosting: false`); development uses local CPU/Ollama fallbacks, while production routes to independently hosted Python/GPU workers (`OLLAMA_BASE_URL`, `FASHION_CLIP_URL`).
- **Grounding & Uncertainty**: Never claims zero hallucinations; all AI responses require tool grounding, schema validation, explicit uncertainty/confidence reporting, and deterministic fallbacks.

## 4. Verification
- `pytest -v tests/test_phase17_model_registry.py` and full suite (`24 passed`).
- `ruff check` on `app/services/model_registry.py`, `app/api/v1/endpoints/intelligence.py`, `benchmarks/run_benchmarks.py`, and `tests/test_phase17_model_registry.py`.
