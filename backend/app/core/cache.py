import json
import time
from typing import Any, Dict, Optional, Tuple
from app.core.config import settings
from app.core.logging import logger


class CacheBackend:
    """Async cache backed by Redis/Valkey with a transparent in-memory TTL fallback."""

    def __init__(self) -> None:
        self._memory: Dict[str, Tuple[float, str]] = {}
        self._redis = None

    async def _get_redis(self):
        if self._redis is None and settings.REDIS_URL:
            try:
                import redis.asyncio as aioredis

                self._redis = aioredis.from_url(
                    settings.REDIS_URL, encoding="utf-8", decode_responses=True
                )
            except Exception as exc:
                logger.warning("Redis unavailable, falling back to memory cache: %s", exc)
                self._redis = False
        return self._redis if self._redis else None

    async def get(self, key: str) -> Optional[Any]:
        client = await self._get_redis()
        if client is not None:
            try:
                raw = await client.get(key)
                return json.loads(raw) if raw is not None else None
            except Exception:
                pass
        entry = self._memory.get(key)
        if not entry:
            return None
        expires_at, raw = entry
        if expires_at < time.monotonic():
            self._memory.pop(key, None)
            return None
        return json.loads(raw)

    async def set(self, key: str, value: Any, ttl_seconds: int = 300) -> None:
        raw = json.dumps(value, default=str)
        client = await self._get_redis()
        if client is not None:
            try:
                await client.setex(key, ttl_seconds, raw)
                return
            except Exception:
                pass
        self._memory[key] = (time.monotonic() + ttl_seconds, raw)

    async def delete(self, key: str) -> None:
        client = await self._get_redis()
        if client is not None:
            try:
                await client.delete(key)
            except Exception:
                pass
        self._memory.pop(key, None)

    async def ping(self) -> bool:
        client = await self._get_redis()
        if client is None:
            return True
        try:
            return bool(await client.ping())
        except Exception:
            return False


cache = CacheBackend()
