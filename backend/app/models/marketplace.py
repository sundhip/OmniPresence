from typing import Any, Dict, List, Optional
from sqlalchemy import ForeignKey, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base
from app.db.types import MoneyMinor
from app.models.base import TimestampMixin, UserOwnedMixin, new_uuid


class MarketplaceProduct(TimestampMixin, Base):
    """Shared or cached marketplace product catalog record (provider-sourced)."""

    __tablename__ = "marketplace_products"
    __table_args__ = (UniqueConstraint("provider", "external_id", name="uq_mkt_provider_ext_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    provider: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    external_id: Mapped[str] = mapped_column(String(128), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    brand: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    price_minor: Mapped[int] = mapped_column(MoneyMinor, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    product_url: Mapped[str] = mapped_column(String(1024), nullable=False)
    image_url: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)
    metadata_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)


class WishlistItem(UserOwnedMixin, Base):
    __tablename__ = "wishlist_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    product_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("marketplace_products.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    target_price_minor: Mapped[Optional[int]] = mapped_column(MoneyMinor, nullable=True)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class PurchaseAnalysis(UserOwnedMixin, Base):
    __tablename__ = "purchase_analyses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    product_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("marketplace_products.id", ondelete="SET NULL"), nullable=True
    )
    item_query: Mapped[str] = mapped_column(String(240), nullable=False)
    price_minor: Mapped[int] = mapped_column(MoneyMinor, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    verdict: Mapped[str] = mapped_column(String(64), nullable=False)
    redundancy_count: Mapped[int] = mapped_column(default=0, nullable=False)
    reasoning_json: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
