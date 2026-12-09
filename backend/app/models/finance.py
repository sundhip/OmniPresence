from datetime import date, datetime
from typing import Optional
from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, Float, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base
from app.db.types import MoneyMinor
from app.models.base import UserOwnedMixin, new_uuid


class FinancialCategory(UserOwnedMixin, Base):
    __tablename__ = "financial_categories"
    __table_args__ = (UniqueConstraint("user_id", "slug", name="uq_fin_cat_user_slug"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    slug: Mapped[str] = mapped_column(String(80), nullable=False)
    kind: Mapped[str] = mapped_column(String(16), default="expense", nullable=False)  # expense | income


class FinancialTransaction(UserOwnedMixin, Base):
    __tablename__ = "financial_transactions"
    __table_args__ = (
        CheckConstraint("amount_minor > 0", name="ck_fin_tx_amount_pos"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    category_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("financial_categories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    kind: Mapped[str] = mapped_column(String(16), default="expense", nullable=False)  # expense | income
    amount_minor: Mapped[int] = mapped_column(MoneyMinor, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    merchant: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_recurring: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    recurrence_interval: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)  # weekly | monthly | yearly
    is_subscription: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    receipt_storage_key: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    ocr_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)


class Budget(UserOwnedMixin, Base):
    __tablename__ = "budgets"
    __table_args__ = (
        CheckConstraint("limit_minor >= 0", name="ck_budget_limit_nonneg"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    category_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("financial_categories.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    period_month: Mapped[str] = mapped_column(String(7), nullable=False, index=True)  # YYYY-MM
    limit_minor: Mapped[int] = mapped_column(MoneyMinor, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)


class FinancialGoal(UserOwnedMixin, Base):
    __tablename__ = "financial_goals"
    __table_args__ = (
        CheckConstraint("target_minor > 0", name="ck_fin_goal_target_pos"),
        CheckConstraint("current_minor >= 0", name="ck_fin_goal_current_nonneg"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    target_minor: Mapped[int] = mapped_column(MoneyMinor, nullable=False)
    current_minor: Mapped[int] = mapped_column(MoneyMinor, default=0, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    target_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
