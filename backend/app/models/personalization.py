from typing import Any, Dict, Optional
from sqlalchemy import Float, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base
from app.models.base import UserOwnedMixin, new_uuid


class PersonalMemory(UserOwnedMixin, Base):
    __tablename__ = "personal_memories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    source: Mapped[str] = mapped_column(String(64), default="user", nullable=False)


class UserFeedback(UserOwnedMixin, Base):
    __tablename__ = "user_feedback"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    entity_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    signal: Mapped[str] = mapped_column(String(32), nullable=False)  # accepted | rejected | liked | dismissed
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class DigitalTwinAttribute(UserOwnedMixin, Base):
    __tablename__ = "digital_twin_attributes"
    __table_args__ = (UniqueConstraint("user_id", "namespace", "key", name="uq_twin_attr_key"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    namespace: Mapped[str] = mapped_column(String(64), nullable=False)  # style | visual | routine | finance
    key: Mapped[str] = mapped_column(String(80), nullable=False)
    value_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    is_editable: Mapped[bool] = mapped_column(default=True, nullable=False)
