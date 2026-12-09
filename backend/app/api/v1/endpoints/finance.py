import csv
import io
import math
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError
from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.finance import (
    Budget,
    FinancialCategory,
    FinancialGoal,
    FinancialTransaction,
)
from app.models.identity import User
from app.models.wardrobe import WardrobeItem
from app.repositories.base import UserScopedRepository
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationMeta
from app.schemas.finance import (
    BudgetCreate,
    BudgetResponse,
    CategoryCreate,
    CategoryResponse,
    FinanceSummaryResponse,
    GoalContributionRequest,
    GoalCreate,
    GoalResponse,
    PurchaseAnalyzeRequest,
    TransactionCreate,
    TransactionResponse,
    TransactionUpdate,
)
from app.services.finance_service import (
    FinanceService,
    decimal_major_to_minor,
    parse_receipt_filename_or_text,
)
from app.services.storage_service import storage_service

router = APIRouter()


@router.get("/categories", response_model=ApiResponse[List[CategoryResponse]])
async def list_categories(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(FinancialCategory).where(
                FinancialCategory.user_id == current_user.id,
                FinancialCategory.deleted_at.is_(None),
            )
        )
    ).scalars().all()
    return ApiResponse(
        data=[CategoryResponse.model_validate(r) for r in rows],
        request_id=request_id_ctx.get("-"),
    )


@router.post("/categories", response_model=ApiResponse[CategoryResponse], status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    slug = "".join(c if c.isalnum() else "-" for c in payload.name.lower()).strip("-") or "custom"
    cat = FinancialCategory(
        user_id=current_user.id,
        name=payload.name.strip(),
        slug=slug,
        kind=payload.kind,
    )
    db.add(cat)
    await db.commit()
    await db.refresh(cat)
    return ApiResponse(
        data=CategoryResponse.model_validate(cat),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/transactions", response_model=PaginatedResponse[TransactionResponse])
async def list_transactions(
    q: Optional[str] = Query(default=None, max_length=120),
    kind: Optional[str] = Query(default=None, pattern="^(expense|income)$"),
    is_subscription: Optional[bool] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(FinancialTransaction).where(
        FinancialTransaction.user_id == current_user.id,
        FinancialTransaction.deleted_at.is_(None),
    )
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                FinancialTransaction.merchant.ilike(like),
                FinancialTransaction.description.ilike(like),
            )
        )
    if kind:
        stmt = stmt.where(FinancialTransaction.kind == kind)
    if is_subscription is not None:
        stmt = stmt.where(FinancialTransaction.is_subscription.is_(is_subscription))

    all_rows = list(
        (await db.execute(stmt.order_by(FinancialTransaction.occurred_at.desc())))
        .scalars()
        .all()
    )
    total = len(all_rows)
    start = (page - 1) * page_size
    return PaginatedResponse(
        data=[TransactionResponse.model_validate(r) for r in all_rows[start : start + page_size]],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total=total,
            total_pages=math.ceil(total / page_size) if total else 0,
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/transactions", response_model=ApiResponse[TransactionResponse], status_code=status.HTTP_201_CREATED)
async def create_transaction(
    payload: TransactionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, FinancialTransaction)
    data = payload.model_dump()
    if data["occurred_at"] is None:
        data["occurred_at"] = datetime.now(timezone.utc)
    tx = await repo.create_owned(current_user.id, **data)
    return ApiResponse(
        data=TransactionResponse.model_validate(tx),
        request_id=request_id_ctx.get("-"),
    )


@router.patch("/transactions/{tx_id}", response_model=ApiResponse[TransactionResponse])
async def update_transaction(
    tx_id: str,
    payload: TransactionUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, FinancialTransaction)
    tx = await repo.get_owned(tx_id, current_user.id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(tx, k, v)
    await db.commit()
    await db.refresh(tx)
    return ApiResponse(
        data=TransactionResponse.model_validate(tx),
        request_id=request_id_ctx.get("-"),
    )


@router.delete("/transactions/{tx_id}", response_model=ApiResponse[dict])
async def delete_transaction(
    tx_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, FinancialTransaction)
    await repo.soft_delete_owned(tx_id, current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))


@router.post("/receipts/extract", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def extract_receipt(
    file: UploadFile = File(...),
    ocr_hint_text: str = Form(default=""),
    current_user: User = Depends(get_current_user),
):
    raw = await file.read()
    key, mime_type, byte_size = storage_service.put_object(
        user_id=current_user.id,
        namespace="receipts",
        content=raw,
        mime_type=file.content_type or "application/octet-stream",
    )
    merchant, amount_minor, confidence = parse_receipt_filename_or_text(
        file.filename or "receipt.png", ocr_hint_text
    )
    return ApiResponse(
        data={
            "receipt_storage_key": key,
            "mime_type": mime_type,
            "byte_size": byte_size,
            "extracted": {
                "merchant": merchant,
                "amount_minor": amount_minor,
                "currency": "INR",
                "ocr_confidence": confidence,
                "requires_user_review": True,
            },
        },
        request_id=request_id_ctx.get("-"),
    )


@router.get("/budgets", response_model=ApiResponse[List[BudgetResponse]])
async def list_budgets(
    period_month: Optional[str] = Query(default=None, pattern="^\\d{4}-\\d{2}$"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Budget).where(Budget.user_id == current_user.id, Budget.deleted_at.is_(None))
    if period_month:
        stmt = stmt.where(Budget.period_month == period_month)
    rows = (await db.execute(stmt)).scalars().all()
    return ApiResponse(
        data=[BudgetResponse.model_validate(r) for r in rows],
        request_id=request_id_ctx.get("-"),
    )


@router.post("/budgets", response_model=ApiResponse[BudgetResponse], status_code=status.HTTP_201_CREATED)
async def create_budget(
    payload: BudgetCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, Budget)
    budget = await repo.create_owned(current_user.id, **payload.model_dump())
    return ApiResponse(
        data=BudgetResponse.model_validate(budget),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/summary", response_model=ApiResponse[FinanceSummaryResponse])
async def get_summary(
    period_month: str = Query(pattern="^\\d{4}-\\d{2}$"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    summary = await FinanceService(db).get_monthly_summary(current_user.id, period_month)
    return ApiResponse(data=summary, request_id=request_id_ctx.get("-"))


@router.get("/goals", response_model=ApiResponse[List[GoalResponse]])
async def list_goals(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(FinancialGoal).where(
                FinancialGoal.user_id == current_user.id, FinancialGoal.deleted_at.is_(None)
            )
        )
    ).scalars().all()
    return ApiResponse(
        data=[GoalResponse.model_validate(r) for r in rows],
        request_id=request_id_ctx.get("-"),
    )


@router.post("/goals", response_model=ApiResponse[GoalResponse], status_code=status.HTTP_201_CREATED)
async def create_goal(
    payload: GoalCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, FinancialGoal)
    goal = await repo.create_owned(current_user.id, **payload.model_dump())
    return ApiResponse(
        data=GoalResponse.model_validate(goal),
        request_id=request_id_ctx.get("-"),
    )


@router.patch("/goals/{goal_id}/contribute", response_model=ApiResponse[GoalResponse])
async def contribute_goal(
    goal_id: str,
    payload: GoalContributionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, FinancialGoal)
    goal = await repo.get_owned(goal_id, current_user.id)
    goal.current_minor += payload.add_minor
    await db.commit()
    await db.refresh(goal)
    return ApiResponse(
        data=GoalResponse.model_validate(goal),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/analyze-purchase", response_model=ApiResponse[dict])
async def analyze_purchase(
    payload: PurchaseAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    month = datetime.now(timezone.utc).strftime("%Y-%m")
    summary = await FinanceService(db).get_monthly_summary(current_user.id, month)

    similar_items = (
        await db.execute(
            select(WardrobeItem).where(
                WardrobeItem.user_id == current_user.id,
                WardrobeItem.macro_category == payload.category,
                WardrobeItem.deleted_at.is_(None),
            )
        )
    ).scalars().all()

    if summary.total_budget_minor > 0 and payload.price_minor > summary.remaining_budget_minor:
        verdict = "Budget Alert"
    elif len(similar_items) >= 3:
        verdict = "High Redundancy"
    elif len(similar_items) == 0:
        verdict = "Essential Addition"
    else:
        verdict = "Versatile Match"

    return ApiResponse(
        data={
            "item_query": payload.item_query,
            "price_minor": payload.price_minor,
            "currency": summary.currency,
            "verdict": verdict,
            "remaining_budget_minor": summary.remaining_budget_minor,
            "after_purchase_minor": summary.remaining_budget_minor - payload.price_minor,
            "similar_owned_count": len(similar_items),
        },
        request_id=request_id_ctx.get("-"),
    )


@router.get("/export.csv")
async def export_transactions_csv(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(FinancialTransaction)
            .where(
                FinancialTransaction.user_id == current_user.id,
                FinancialTransaction.deleted_at.is_(None),
            )
            .order_by(FinancialTransaction.occurred_at.desc())
        )
    ).scalars().all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["id", "kind", "amount_minor", "currency", "merchant", "description", "is_subscription", "occurred_at"])
    for r in rows:
        writer.writerow([r.id, r.kind, r.amount_minor, r.currency, r.merchant or "", r.description or "", r.is_subscription, r.occurred_at.isoformat()])

    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=omnifinance-transactions.csv"},
    )


@router.post("/import.csv", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def import_transactions_csv(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    raw = (await file.read()).decode("utf-8", errors="replace")
    reader = csv.DictReader(io.StringIO(raw))
    imported = 0
    for row in reader:
        kind = (row.get("kind") or "expense").strip().lower()
        if kind not in ("expense", "income"):
            continue
        if row.get("amount_minor") and row["amount_minor"].strip().isdigit():
            amt = int(row["amount_minor"].strip())
        elif row.get("amount"):
            try:
                amt = decimal_major_to_minor(row["amount"])
            except ValueError as exc:
                raise AppError("INVALID_CSV_AMOUNT", str(exc), 422) from exc
        else:
            continue

        db.add(
            FinancialTransaction(
                user_id=current_user.id,
                kind=kind,
                amount_minor=amt,
                currency=(row.get("currency") or "INR")[:3].upper(),
                merchant=(row.get("merchant") or "")[:120] or None,
                description=(row.get("description") or "")[:500] or None,
                occurred_at=datetime.now(timezone.utc),
            )
        )
        imported += 1

    await db.commit()
    return ApiResponse(data={"imported": imported}, request_id=request_id_ctx.get("-"))
