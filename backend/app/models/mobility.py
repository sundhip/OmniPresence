from datetime import datetime
from typing import Optional
from sqlalchemy import DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base
from app.db.types import MoneyMinor
from app.models.base import UserOwnedMixin, new_uuid


class SavedLocation(UserOwnedMixin, Base):
    __tablename__ = "saved_locations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    label: Mapped[str] = mapped_column(String(80), nullable=False)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)


class Journey(UserOwnedMixin, Base):
    __tablename__ = "journeys"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    event_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("calendar_events.id", ondelete="SET NULL"), nullable=True
    )
    origin_label: Mapped[str] = mapped_column(String(160), nullable=False)
    destination_label: Mapped[str] = mapped_column(String(160), nullable=False)
    mode: Mapped[str] = mapped_column(String(32), nullable=False)  # metro | cab | auto | train | bus | walk
    departure_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    distance_km: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    estimated_cost_minor: Mapped[int] = mapped_column(MoneyMinor, default=0, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    data_freshness: Mapped[str] = mapped_column(String(32), default="estimated", nullable=False)
    cost_assumptions: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
