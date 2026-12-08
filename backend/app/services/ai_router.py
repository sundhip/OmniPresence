from dataclasses import dataclass
from typing import Any, Dict
import httpx
from app.core.config import settings


@dataclass
class RouteDecision:
    provider: str  # ollama | gemini | deterministic
    model_id: str
    reason: str
    privacy_mode: str


async def check_ollama_available() -> bool:
    try:
        async with httpx.AsyncClient(timeout=1.2) as client:
            r = await client.get(f"{settings.OLLAMA_BASE_URL}/api/tags")
            return r.status_code == 200
    except Exception:
        return False


async def route_model(
    task_type: str,
    modality: str = "text",
    privacy_sensitive: bool = True,
) -> RouteDecision:
    """
    Provider-independent model router evaluating task type, modality,
    privacy requirements, hardware availability, and latency.
    """
    if privacy_sensitive:
        if await check_ollama_available():
            return RouteDecision(
                provider="ollama",
                model_id="qwen2.5:7b-instruct",
                reason="Local Ollama available for private on-device reasoning.",
                privacy_mode="local_only",
            )
        return RouteDecision(
            provider="deterministic",
            model_id="op-deterministic-v2",
            reason="Ollama not running locally; using deterministic grounded engine.",
            privacy_mode="local_only",
        )

    if settings.GEMINI_API_KEY and modality in ("text", "image", "document"):
        return RouteDecision(
            provider="gemini",
            model_id=settings.GEMINI_MODEL,
            reason="Configured Gemini API for multimodal synthesis.",
            privacy_mode="cloud_consented",
        )

    return RouteDecision(
        provider="deterministic",
        model_id="op-deterministic-v2",
        reason="No external API key configured; using deterministic fallback.",
        privacy_mode="local_only",
    )


async def get_model_registry_status() -> Dict[str, Any]:
    ollama_up = await check_ollama_available()
    return {
        "deterministic": {"available": True, "license": "internal", "role": "grounded_fallback"},
        "ollama": {
            "available": ollama_up,
            "endpoint": settings.OLLAMA_BASE_URL,
            "recommended_default": "qwen2.5:7b-instruct (Apache-2.0)",
        },
        "gemini": {
            "available": bool(settings.GEMINI_API_KEY),
            "model": settings.GEMINI_MODEL,
            "license": "proprietary_api",
        },
        "speech": {
            "stt_evaluated": "faster-whisper (MIT)",
            "vad_evaluated": "Silero VAD (MIT)",
            "tts_evaluated": "Kokoro-82M (Apache-2.0)",
            "browser_fallback": "Web Speech API",
        },
    }
