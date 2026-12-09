from datetime import date, datetime
from typing import Any, Dict, List, Optional
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.db.types import MoneyMinor, VectorType
from app.models.base import UserOwnedMixin, new_uuid


class WardrobeItem(UserOwnedMixin, Base):
    __tablename__ = "wardrobe_items"
    __table_args__ = (
        CheckConstraint("wear_count >= 0", name="ck_wardrobe_wear_count_nonneg"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    macro_category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    subcategory: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    primary_color: Mapped[str] = mapped_column(String(64), nullable=False)
    secondary_colors: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    pattern: Mapped[str] = mapped_column(String(48), default="Solid", nullable=False)
    material: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    material_confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    attributes_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    condition: Mapped[str] = mapped_column(String(32), default="excellent", nullable=False)
    brand: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    season: Mapped[str] = mapped_column(String(32), default="All-Season", nullable=False)
    occasions: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    collection_name: Mapped[Optional[str]] = mapped_column(String(80), nullable=True, index=True)
    purchase_price_minor: Mapped[Optional[int]] = mapped_column(MoneyMinor, nullable=True)
    purchase_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    availability_status: Mapped[str] = mapped_column(
        String(32), default="available", nullable=False, index=True
    )  # available | in_laundry | dry_cleaning | archived
    archived_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    wear_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_worn_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    images: Mapped[List["WardrobeImage"]] = relationship(
        back_populates="item", cascade="all, delete-orphan"
    )
    attributes: Mapped[List["WardrobeAttribute"]] = relationship(
        back_populates="item", cascade="all, delete-orphan"
    )


class WardrobeImage(UserOwnedMixin, Base):
    __tablename__ = "wardrobe_images"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    wardrobe_item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("wardrobe_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    storage_key: Mapped[str] = mapped_column(String(512), nullable=False)
    image_kind: Mapped[str] = mapped_column(String(24), default="original", nullable=False)  # original | processed
    mime_type: Mapped[str] = mapped_column(String(64), nullable=False)
    byte_size: Mapped[int] = mapped_column(Integer, nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    item: Mapped["WardrobeItem"] = relationship(back_populates="images")


class WardrobeAttribute(UserOwnedMixin, Base):
    __tablename__ = "wardrobe_attributes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    wardrobe_item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("wardrobe_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    key: Mapped[str] = mapped_column(String(64), nullable=False)
    value: Mapped[str] = mapped_column(String(255), nullable=False)
    source: Mapped[str] = mapped_column(String(32), default="user", nullable=False)

    item: Mapped["WardrobeItem"] = relationship(back_populates="attributes")


class WardrobeEmbedding(UserOwnedMixin, Base):
    __tablename__ = "wardrobe_embeddings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    wardrobe_item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("wardrobe_items.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)
    embedding: Mapped[Optional[List[float]]] = mapped_column(VectorType(512), nullable=True)


class WardrobeProcessingJob(UserOwnedMixin, Base):
    __tablename__ = "wardrobe_processing_jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    status: Mapped[str] = mapped_column(String(32), default="queued", nullable=False, index=True)
    filename: Mapped[str] = mapped_column(String(240), nullable=False)
    original_storage_key: Mapped[str] = mapped_column(String(512), nullable=False)
    processed_storage_key: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    detections_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    predicted_attributes_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    duplicate_candidates_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    saved_item_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("wardrobe_items.id", ondelete="SET NULL"), nullable=True
    )
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class LaundryRecord(UserOwnedMixin, Base):
    __tablename__ = "laundry_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    wardrobe_item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("wardrobe_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(32), default="in_laundry", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expected_ready_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
