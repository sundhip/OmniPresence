from datetime import datetime
from typing import Any, Dict, List, Optional
from sqlalchemy import Boolean, DateTime, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base
from app.models.base import UserOwnedMixin, new_uuid, utc_now


class Notification(UserOwnedMixin, Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    channel: Mapped[str] = mapped_column(String(32), default="in_app", nullable=False)
    category: Mapped[str] = mapped_column(String(64), default="general", nullable=False, index=True)
    priority: Mapped[str] = mapped_column(String(16), default="medium", nullable=False)
    dedupe_key: Mapped[Optional[str]] = mapped_column(String(160), nullable=True, index=True)
    data_freshness: Mapped[str] = mapped_column(String(32), default="live", nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    read_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    dismissed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class PulsePreference(UserOwnedMixin, Base):
    __tablename__ = "pulse_preferences"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    opt_in_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    push_opt_in: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    timezone_name: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata", nullable=False)
    quiet_hours_start: Mapped[int] = mapped_column(Integer, default=22, nullable=False)
    quiet_hours_end: Mapped[int] = mapped_column(Integer, default=7, nullable=False)
    max_daily_notifications: Mapped[int] = mapped_column(Integer, default=8, nullable=False)
    disabled_categories_json: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)


class SyncRecord(UserOwnedMixin, Base):
    __tablename__ = "sync_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    device_id: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(36), nullable=False)
    mutation_type: Mapped[str] = mapped_column(String(24), nullable=False)  # upsert | delete
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    payload_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)


class AuditLog(UserOwnedMixin, Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    resource_type: Mapped[str] = mapped_column(String(64), nullable=False)
    resource_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    ip_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    details_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
