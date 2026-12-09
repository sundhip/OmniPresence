import json
from typing import Any, List, Optional
from sqlalchemy import JSON, BigInteger
from sqlalchemy.types import TypeDecorator


class VectorType(TypeDecorator):
    """Uses pgvector.sqlalchemy.Vector on PostgreSQL and JSON array on SQLite."""

    impl = JSON
    cache_ok = True

    def __init__(self, dim: int = 384) -> None:
        super().__init__()
        self.dim = dim

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            from pgvector.sqlalchemy import Vector

            return dialect.type_descriptor(Vector(self.dim))
        return dialect.type_descriptor(JSON())

    def process_bind_param(self, value: Optional[List[float]], dialect) -> Any:
        if value is None:
            return None
        if dialect.name == "postgresql":
            return value
        return [float(x) for x in value]

    def process_result_value(self, value: Any, dialect) -> Optional[List[float]]:
        if value is None:
            return None
        if isinstance(value, str):
            return json.loads(value)
        return [float(x) for x in value]


# Monetary values are ALWAYS stored as integer minor units (e.g., paise/cents), never float.
MoneyMinor = BigInteger
