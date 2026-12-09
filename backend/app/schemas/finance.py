from datetime import date, datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    kind: str = Field(default="expense", pattern="^(expense|income)$")


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    slug: str
    kind: str


class TransactionCreate(BaseModel):
    kind: str = Field(default="expense", pattern="^(expense|income)$")
    amount_minor: int = Field(gt=0, description="Monetary amount in integer minor units (e.g. paise/cents)")
    currency: str = Field(default="INR", min_length=3, max_length=3)
    category_id: Optional[str] = None
    merchant: Optional[str] = Field(default=None, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    is_recurring: bool = False
    recurrence_interval: Optional[str] = Field(default=None, pattern="^(weekly|monthly|yearly)$")
    is_subscription: bool = False
    receipt_storage_key: Optional[str] = None
    ocr_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    occurred_at: Optional[datetime] = None


class TransactionUpdate(BaseModel):
    amount_minor: Optional[int] = Field(default=None, gt=0)
    merchant: Optional[str] = Field(default=None, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    category_id: Optional[str] = None
    is_subscription: Optional[bool] = None


class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    category_id: Optional[str]
    kind: str
    amount_minor: int
    currency: str
    merchant: Optional[str]
    description: Optional[str]
    is_recurring: bool
    recurrence_interval: Optional[str]
    is_subscription: bool
    receipt_storage_key: Optional[str]
    ocr_confidence: Optional[float]
    occurred_at: datetime


class BudgetCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    period_month: str = Field(pattern="^\\d{4}-\\d{2}$")
    limit_minor: int = Field(ge=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    category_id: Optional[str] = None


class BudgetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    name: str
    period_month: str
    limit_minor: int
    currency: str
    category_id: Optional[str]


class FinanceSummaryResponse(BaseModel):
    period_month: str
    currency: str
    total_budget_minor: int
    total_spent_minor: int
    total_income_minor: int
    remaining_budget_minor: int
    subscription_total_minor: int = 0
    forecast_low_minor: int = 0
    forecast_high_minor: int = 0
    forecast_note: str = "Informational estimate (±15% range) — not a financial guarantee."
    alerts: List[str] = Field(default_factory=list)
    by_category_minor: Dict[str, int] = Field(default_factory=dict)


class GoalCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    target_minor: int = Field(gt=0)
    current_minor: int = Field(default=0, ge=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    target_date: Optional[date] = None


class GoalContributionRequest(BaseModel):
    add_minor: int = Field(gt=0)


class GoalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    target_minor: int
    current_minor: int
    currency: str
    target_date: Optional[date]


class PurchaseAnalyzeRequest(BaseModel):
    item_query: str = Field(min_length=1, max_length=160)
    price_minor: int = Field(gt=0)
    category: str = Field(default="Tops", max_length=64)
    currency: str = Field(default="INR", min_length=3, max_length=3)
