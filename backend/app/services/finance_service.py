import re
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Dict, List, Tuple
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.finance import Budget, FinancialCategory, FinancialTransaction
from app.models.identity import UserPreference
from app.schemas.finance import FinanceSummaryResponse


def decimal_major_to_minor(raw: str) -> int:
    """Safely converts a decimal currency string (e.g. '1250.50') to integer minor units without float."""
    try:
        dec = Decimal(raw.strip())
        minor = int((dec * 100).to_integral_value())
        if minor <= 0:
            raise ValueError("Amount must be positive.")
        return minor
    except (InvalidOperation, ValueError) as exc:
        raise ValueError(f"Invalid monetary value: {raw}") from exc


def parse_receipt_filename_or_text(filename: str, ocr_text: str = "") -> Tuple[str, int, float]:
    """
    Deterministic fallback receipt parser when PaddleOCR GPU/weights are not installed.
    Returns (merchant, amount_minor, confidence) with explicit low-confidence flagging.
    """
    text = f"{filename} {ocr_text}".strip()
    m_amt = re.search(r"(\d+(?:\.\d{1,2})?)", text)
    amount_minor = decimal_major_to_minor(m_amt.group(1)) if m_amt else 10000
    merchant = filename.rsplit(".", 1)[0].replace("_", " ").replace("-", " ").title() or "Receipt Merchant"
    confidence = 0.72 if m_amt and ocr_text else 0.35
    return merchant[:120], amount_minor, confidence


class FinanceService:
    """Deterministic financial calculations using integer minor units exclusively."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_monthly_summary(
        self, user_id: str, period_month: str
    ) -> FinanceSummaryResponse:
        year_str, month_str = period_month.split("-")
        year, month = int(year_str), int(month_str)
        start_dt = datetime(year, month, 1, tzinfo=timezone.utc)
        end_dt = (
            datetime(year + 1, 1, 1, tzinfo=timezone.utc)
            if month == 12
            else datetime(year, month + 1, 1, tzinfo=timezone.utc)
        )

        pref = (
            await self.db.execute(
                select(UserPreference).where(UserPreference.user_id == user_id)
            )
        ).scalar_one_or_none()
        currency = pref.currency if pref else "INR"

        budget_stmt = select(func.coalesce(func.sum(Budget.limit_minor), 0)).where(
            Budget.user_id == user_id,
            Budget.period_month == period_month,
            Budget.deleted_at.is_(None),
        )
        total_budget_minor = int((await self.db.execute(budget_stmt)).scalar_one())

        tx_rows = (
            await self.db.execute(
                select(FinancialTransaction).where(
                    FinancialTransaction.user_id == user_id,
                    FinancialTransaction.occurred_at >= start_dt,
                    FinancialTransaction.occurred_at < end_dt,
                    FinancialTransaction.deleted_at.is_(None),
                )
            )
        ).scalars().all()

        cat_rows = (
            await self.db.execute(
                select(FinancialCategory).where(
                    FinancialCategory.user_id == user_id,
                    FinancialCategory.deleted_at.is_(None),
                )
            )
        ).scalars().all()
        cat_map = {c.id: c.name for c in cat_rows}

        total_spent_minor = 0
        total_income_minor = 0
        sub_total_minor = 0
        by_category: Dict[str, int] = {}

        for tx in tx_rows:
            if tx.kind == "income":
                total_income_minor += tx.amount_minor
            else:
                total_spent_minor += tx.amount_minor
                if tx.is_subscription:
                    sub_total_minor += tx.amount_minor
                cname = cat_map.get(tx.category_id or "", "Uncategorized")
                by_category[cname] = by_category.get(cname, 0) + tx.amount_minor

        remaining = total_budget_minor - total_spent_minor
        alerts: List[str] = []
        if total_budget_minor > 0:
            pct = (total_spent_minor * 100) // total_budget_minor
            if total_spent_minor > total_budget_minor:
                alerts.append(f"Over monthly budget ({pct}% used).")
            elif pct >= 80:
                alerts.append(f"Approaching monthly budget limit ({pct}% used).")

        # Integer-only ±15% forecast band based on current month spend
        forecast_low = (total_spent_minor * 85) // 100
        forecast_high = (total_spent_minor * 115) // 100

        return FinanceSummaryResponse(
            period_month=period_month,
            currency=currency,
            total_budget_minor=total_budget_minor,
            total_spent_minor=total_spent_minor,
            total_income_minor=total_income_minor,
            remaining_budget_minor=remaining,
            subscription_total_minor=sub_total_minor,
            forecast_low_minor=forecast_low,
            forecast_high_minor=forecast_high,
            alerts=alerts,
            by_category_minor=by_category,
        )
