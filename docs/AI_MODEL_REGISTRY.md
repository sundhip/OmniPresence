# AI_MODEL_REGISTRY.md — Specialized Model Routing & Governance

> **Principle:** Route each task to the smallest, most specialized model that meets quality and latency targets. Never send everything to a single monolithic LLM, and always maintain a deterministic offline fallback.

---

## 1. Registered Models & Capabilities

| Role | Model / Engine | Type & License | Runtime | Offline Fallback |
| :--- | :--- | :--- | :--- | :--- |
| **Fashion Vision & Zero-Shot Tagging** | `EMaghakyan/fashion-clip` (fallback `openai/clip-vit-base-patch32`) | Open-weight (Hugging Face / MIT-style CLIP weights; verify commercial terms per checkpoint) | `services/fashion_clip_service` (PyTorch / CPU or GPU) | HSV/RGB dominant color extractor + filename/category keyword classifier (`imageColorExtractor.ts`) |
| **Face & Visual Geometry** | MediaPipe `blaze_face_short_range.tflite` + `face_landmarker.task` | Open-source Apache-2.0 (MediaPipe) | `backend/models/` (on-device / CPU) | Manual user-selected face shape, undertone & contrast in OmniTwin |
| **Embeddings & RAG (OmniMemory)** | `BAAI/bge-small-en-v1.5` or `nomic-embed-text` (Ollama) *(planned target)* | Open-weight (MIT / Apache-2.0) | Ollama (dev) / Inference worker (prod) + `pgvector` | PostgreSQL full-text search (`tsvector`) + TF-IDF cosine similarity |
| **General & Tool Reasoning (Online)** | Google Gemini (`gemini-2.0-flash` / configurable) | Proprietary API | `backend/app/services/ai_gateway.py` | Local LLM via Ollama / vLLM, then deterministic `LocalKnowledgeReasoner` |
| **Local / Private LLM (Dev & Self-Hosted)** | Qwen 2.5 / Llama 3.x / Gemma *(via Ollama dev, vLLM prod)* | Open-weight (verify per-model license: Apache-2.0 vs Gemma/Llama community licenses) | Ollama (`http://127.0.0.1:11434`) / vLLM | Deterministic rule + intent parser (`LocalKnowledgeReasoner`, `fashionSearchParser.ts`) |
| **Numerical, Financial, Transit & Readiness** | Deterministic Python Engines | Pure deterministic code (no LLM) | `financial_service.py`, `scoring_engine.py`, `transportationEngine.ts`, `readinessEngine.ts` | Always available offline |

> **Note on Existing Config:** `src/lib/ai/AIConfig.ts` currently lists placeholder env defaults (`gemma-4`, `gemma-4-26b-a4b`, `embedding-gemma`). During Phase 0/7 unification, all model IDs will be consolidated into this registry and validated against actually installed Ollama/vLLM/Gemini endpoints.

---

## 2. Model Routing & Safety Rules

1. **No Raw Execution:** LLMs never emit raw SQL, shell commands, or arbitrary URLs to fetch. All actions invoke allowlisted, Pydantic-validated tools in `personal_ai_tools.py` / `ToolRegistry.ts`.
2. **Write-Action Confirmation:** Any tool that mutates financial logs, calendar events, tasks, or wardrobe items requires explicit user confirmation before committing.
3. **Zero Fabrication:** If weather, live marketplace prices, or transit APIs are unavailable, OP AI reports an honest unavailable state rather than estimating external facts.
4. **Observability & Evaluation:** Log model ID, latency, token/compute cost, tool call success rate, and groundedness checks (without logging sensitive PII payloads).
