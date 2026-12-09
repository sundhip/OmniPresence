from datetime import datetime
from typing import Any, Dict, List, Optional
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.base import UserOwnedMixin, new_uuid


class Collection(UserOwnedMixin, Base):
    __tablename__ = "collections"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class Outfit(UserOwnedMixin, Base):
    __tablename__ = "outfits"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    collection_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("collections.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    occasion: Mapped[str] = mapped_column(String(64), default="Casual", nullable=False)
    weather_context: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    score_breakdown: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    items: Mapped[List["OutfitItem"]] = relationship(
        back_populates="outfit", cascade="all, delete-orphan"
    )


class OutfitItem(UserOwnedMixin, Base):
    __tablename__ = "outfit_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    outfit_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("outfits.id", ondelete="CASCADE"), nullable=False, index=True
    )
    wardrobe_item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("wardrobe_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    slot_role: Mapped[str] = mapped_column(String(32), nullable=False)  # top | bottom | shoes | outer | accessory

    outfit: Mapped["Outfit"] = relationship(back_populates="items")


class WearHistory(UserOwnedMixin, Base):
    __tablename__ = "wear_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    wardrobe_item_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("wardrobe_items.id", ondelete="SET NULL"), nullable=True, index=True
    )
    outfit_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("outfits.id", ondelete="SET NULL"), nullable=True, index=True
    )
    worn_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    occasion: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    rating: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)


class TryOnJob(UserOwnedMixin, Base):
    __tablename__ = "try_on_jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    outfit_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("outfits.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(32), default="queued", nullable=False, index=True)
    input_manifest: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class GeneratedAsset(UserOwnedMixin, Base):
    __tablename__ = "generated_assets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    try_on_job_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("try_on_jobs.id", ondelete="SET NULL"), nullable=True
    )
    asset_type: Mapped[str] = mapped_column(String(40), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(512), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(64), nullable=False)
