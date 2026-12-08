import asyncio
import time
from typing import Any, Dict, List, Optional

from app.core.config import settings

MODEL_REGISTRY: List[Dict[str, Any]] = [
    {
        "capability": "reasoning_and_tool_calling",
        "selected_model_id": "Qwen/Qwen2.5-7B-Instruct",
        "revision": "main (Q4_K_M GGUF / vLLM FP16)",
        "license": "Apache-2.0",
        "commercial_ok": True,
        "redistribution": "Permissive (Apache-2.0)",
        "maintenance_status": "actively_maintained",
        "quantization": "Q4_K_M / AWQ / GPTQ",
        "estimated_ram_mb": 6144,
        "estimated_vram_mb": 5200,
        "deployment_mode": "local_ollama_dev_or_vllm_worker_prod",
        "privacy": "private_on_prem_or_local",
        "alternatives_evaluated": [
            {"id": "meta-llama/Llama-3.1-8B-Instruct", "license": "Llama-3.1-Community", "reason_not_default": "Custom community license restrictions vs Apache-2.0"},
            {"id": "mistralai/Mistral-7B-Instruct-v0.3", "license": "Apache-2.0", "reason_not_default": "Slightly weaker JSON/tool-calling accuracy than Qwen2.5-7B"},
            {"id": "google/gemma-2-9b-it", "license": "Gemma-Terms", "reason_not_default": "Higher VRAM (~7.5GB Q4) and custom Gemma Terms"},
            {"id": "deepseek-ai/DeepSeek-R1-Distill-Qwen-7B", "license": "MIT", "reason_not_default": "Verbose chain-of-thought increases latency for interactive tool calls"},
        ],
        "deterministic_fallback": "op-deterministic-v2 (intent allowlist + Pydantic schema validation)",
        "grounding_policy": "All responses must cite tool outputs; zero-claim policy for missing data; no zero-hallucination claim.",
    },
    {
        "capability": "vision_garment_detection_and_segmentation",
        "selected_model_id": "IDEA-Research/grounding-dino-tiny + facebook/sam2-hiera-tiny",
        "revision": "v1.0 / sam2.1",
        "license": "Apache-2.0",
        "commercial_ok": True,
        "redistribution": "Permissive (Apache-2.0)",
        "maintenance_status": "actively_maintained",
        "quantization": "FP16 / ONNX INT8",
        "estimated_ram_mb": 2048,
        "estimated_vram_mb": 1800,
        "deployment_mode": "hosted_gpu_worker",
        "privacy": "private_worker",
        "alternatives_evaluated": [
            {"id": "ZhengPeng7/BiRefNet", "license": "MIT", "reason_not_default": "Paired as optional background-removal stage"},
        ],
        "deterministic_fallback": "vision_pipeline.py (PIL RGB/Lab histogram + keyword classification + uncertainty score)",
        "grounding_policy": "Returns material_confidence and requires user confirmation for uncertain attributes.",
    },
    {
        "capability": "fashion_embeddings",
        "selected_model_id": "Marqo/marqo-fashionSigLIP",
        "revision": "main",
        "license": "Apache-2.0",
        "commercial_ok": True,
        "redistribution": "Permissive (Apache-2.0)",
        "maintenance_status": "actively_maintained",
        "quantization": "FP16 / ONNX",
        "estimated_ram_mb": 1536,
        "estimated_vram_mb": 1200,
        "deployment_mode": "hosted_gpu_worker",
        "privacy": "private_worker",
        "alternatives_evaluated": [
            {"id": "patrickjohncyh/fashion-clip", "license": "MIT", "reason_not_default": "Marqo-FashionSigLIP shows stronger fine-grained attribute retrieval"},
        ],
        "deterministic_fallback": "build_deterministic_embedding (512-d RGB histogram + category/color hash)",
        "grounding_policy": "Used for similarity ranking alongside hard availability/laundry/weather rules.",
    },
    {
        "capability": "document_parsing_and_ocr",
        "selected_model_id": "docling + PaddleOCR-v4 (optional worker)",
        "revision": "docling-2.x / PP-OCRv4",
        "license": "MIT / Apache-2.0",
        "commercial_ok": True,
        "redistribution": "Permissive",
        "maintenance_status": "actively_maintained",
        "quantization": "ONNX CPU/GPU",
        "estimated_ram_mb": 1024,
        "estimated_vram_mb": 0,
        "deployment_mode": "cpu_worker_or_in_process",
        "privacy": "private_in_process",
        "alternatives_evaluated": [
            {"id": "pypdf + python-docx", "license": "BSD-3-Clause / MIT", "reason_not_default": "Active lightweight CPU default; Docling used when layout/table OCR worker is enabled"},
        ],
        "deterministic_fallback": "pypdf + python-docx + ocr_required status flag (never fabricates OCR text)",
        "grounding_policy": "Preserves page numbers; marks image-only PDFs ocr_required.",
    },
    {
        "capability": "text_embeddings_and_reranking",
        "selected_model_id": "BAAI/bge-m3 + BAAI/bge-reranker-v2-m3",
        "revision": "main",
        "license": "MIT",
        "commercial_ok": True,
        "redistribution": "Permissive (MIT)",
        "maintenance_status": "actively_maintained",
        "quantization": "FP16 / ONNX INT8",
        "estimated_ram_mb": 2560,
        "estimated_vram_mb": 2200,
        "deployment_mode": "hosted_gpu_worker",
        "privacy": "private_worker",
        "alternatives_evaluated": [
            {"id": "sentence-transformers/all-MiniLM-L6-v2", "license": "Apache-2.0", "reason_not_default": "BGE-M3 supports 100+ languages and 8192 context"},
        ],
        "deterministic_fallback": "compute_embedding_384 + rerank_passages (384-d token hash + BM25 overlap)",
        "grounding_policy": "Citations include exact document_id, page_number, and chunk_index.",
    },
    {
        "capability": "speech_stt_and_tts",
        "selected_model_id": "Systran/faster-whisper-small + hexgrad/Kokoro-82M",
        "revision": "small-int8 / v1.0",
        "license": "MIT / Apache-2.0",
        "commercial_ok": True,
        "redistribution": "Permissive",
        "maintenance_status": "actively_maintained",
        "quantization": "CTranslate2 INT8 / ONNX",
        "estimated_ram_mb": 1024,
        "estimated_vram_mb": 800,
        "deployment_mode": "local_or_worker",
        "privacy": "private_on_device_or_worker",
        "alternatives_evaluated": [
            {"id": "Web Speech API", "license": "Browser Native", "reason_not_default": "Browser-dependent; faster-whisper provides consistent offline STT"},
        ],
        "deterministic_fallback": "Browser Web Speech API + editable text transcript input",
        "grounding_policy": "Voice transcripts are editable before indexing or tool execution.",
    },
]


class ModelRuntimeManager:
    """Lazy model handle registry, concurrency limiter, and bounded inference cache."""

    def __init__(self, max_concurrency: int = 4, cache_max_entries: int = 256):
        self._semaphore = asyncio.Semaphore(max_concurrency)
        self._max_concurrency = max_concurrency
        self._cache: Dict[str, Dict[str, Any]] = {}
        self._cache_max = cache_max_entries
        self._loaded_models: Dict[str, float] = {}

    def ensure_lazy_loaded(self, model_id: str) -> bool:
        if model_id not in self._loaded_models:
            self._loaded_models[model_id] = time.time()
            return True
        return False

    def get_cached(self, key: str, ttl_s: float = 300.0) -> Optional[Any]:
        entry = self._cache.get(key)
        if not entry:
            return None
        if time.time() - entry["ts"] > ttl_s:
            self._cache.pop(key, None)
            return None
        return entry["value"]

    def set_cached(self, key: str, value: Any) -> None:
        if len(self._cache) >= self._cache_max:
            oldest = next(iter(self._cache))
            self._cache.pop(oldest, None)
        self._cache[key] = {"value": value, "ts": time.time()}

    async def run_guarded(self, model_id: str, fn: Any) -> Any:
        async with self._semaphore:
            self.ensure_lazy_loaded(model_id)
            return await fn()

    def telemetry(self) -> Dict[str, Any]:
        return {
            "env_mode": settings.ENV,
            "worker_architecture": (
                "local_dev_fallback" if settings.ENV in ("development", "test") else "hosted_worker_pool"
            ),
            "frontend_gpu_hosting": False,
            "max_concurrency": self._max_concurrency,
            "loaded_models_count": len(self._loaded_models),
            "loaded_models": list(self._loaded_models.keys()),
            "cache_entries": len(self._cache),
        }


runtime_manager = ModelRuntimeManager()
