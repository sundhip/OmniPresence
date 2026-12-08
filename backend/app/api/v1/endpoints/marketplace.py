import math
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import User
from app.models.marketplace import MarketplaceProduct, WishlistItem
from app.repositories.base import UserScopedRepository
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationMeta
from app.schemas.domains import WishlistCreate, WishlistResponse
from app.services.marketplace_service import (
    SAMPLE_DEMO_PRODUCTS,
    evaluate_purchase_intelligence,
    get_providers_status,
)
from app.services.vision_pipeline import analyze_garment_image

router = APIRouter()


class CustomProductCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    brand: Optional[str] = Field(default="User Entry", max_length=100)
    category: str = Field(min_length=1, max_length=64)
    color: str = Field(default="Charcoal", max_length=64)
    price_minor: int = Field(gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    product_url: str = Field(default="#user-entered", max_length=1024)


class MarketAnalyzeRequest(BaseModel):
    item_query: str = Field(min_length=1, max_length=240)
    price_minor: int = Field(gt=0)
    category: str = Field(default="Tops", max_length=64)
    color: str = Field(default="", max_length=64)
    expected_wears: int = Field(default=20, ge=1, le=500)


@router.get("/providers/status", response_model=ApiResponse[dict])
async def providers_status(current_user: User = Depends(get_current_user)):
    return ApiResponse(data=get_providers_status(), request_id=request_id_ctx.get("-"))


@router.get("/search", response_model=ApiResponse[dict])
async def search_products(
    q: str = Query(default="", max_length=120),
    category: Optional[str] = Query(default=None),
    include_sample_demo: bool = Query(default=True),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    custom_rows = (
        await db.execute(
            select(MarketplaceProduct).where(
                MarketplaceProduct.provider == f"user:{current_user.id}",
                MarketplaceProduct.deleted_at.is_(None),
            )
        )
    ).scalars().all()

    results = [
        {
            "id": p.id,
            "provider": "user_entered",
            "is_sample_demo": False,
            "price_freshness": "user_supplied",
            "title": p.title,
            "brand": p.brand,
            "category": p.category,
            "color": p.metadata_json.get("color", ""),
            "price_minor": p.price_minor,
            "currency": p.currency,
            "product_url": p.product_url,
        }
        for p in custom_rows
    ]

    if include_sample_demo:
        results.extend(SAMPLE_DEMO_PRODUCTS)

    ql = q.strip().lower()
    if ql:
        results = [
            r
            for r in results
            if ql in r["title"].lower()
            or ql in (r["brand"] or "").lower()
            or ql in r["category"].lower()
            or ql in r.get("color", "").lower()
        ]
    if category:
        results = [r for r in results if r["category"].lower() == category.lower()]

    return ApiResponse(
        data={"items": results, "live_providers_configured": False},
        request_id=request_id_ctx.get("-"),
    )


@router.post("/visual-search", response_model=ApiResponse[dict])
async def visual_search(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    raw = await file.read()
    analysis = analyze_garment_image(raw, filename_hint=file.filename or "query.png")
    matched = [
        p
        for p in SAMPLE_DEMO_PRODUCTS
        if p["color"].lower() == analysis["primary_color"].lower()
        or p["category"].lower() == analysis["macro_category"].lower()
    ]
    return ApiResponse(
        data={
            "detected_category": analysis["macro_category"],
            "detected_color": analysis["primary_color"],
            "items": matched or SAMPLE_DEMO_PRODUCTS,
        },
        request_id=request_id_ctx.get("-"),
    )


@router.post("/products/custom", response_model=ApiResponse[dict], status_code=status.HTTP_201_CREATED)
async def add_custom_product(
    payload: CustomProductCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    prod = MarketplaceProduct(
        provider=f"user:{current_user.id}",
        external_id=f"custom-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        title=payload.title,
        brand=payload.brand,
        category=payload.category,
        price_minor=payload.price_minor,
        currency=payload.currency,
        product_url=payload.product_url,
        metadata_json={"color": payload.color},
    )
    db.add(prod)
    await db.commit()
    await db.refresh(prod)
    return ApiResponse(
        data={"id": prod.id, "title": prod.title, "price_minor": prod.price_minor},
        request_id=request_id_ctx.get("-"),
    )


@router.post("/analyze", response_model=ApiResponse[dict])
async def analyze_market_purchase(
    payload: MarketAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    month = datetime.now(timezone.utc).strftime("%Y-%m")
    analysis = await evaluate_purchase_intelligence(
        user_id=current_user.id,
        item_query=payload.item_query,
        price_minor=payload.price_minor,
        category=payload.category,
        color=payload.color,
        expected_wears=payload.expected_wears,
        period_month=month,
        db=db,
    )
    return ApiResponse(data=analysis, request_id=request_id_ctx.get("-"))


@router.get("/wishlist", response_model=PaginatedResponse[WishlistResponse])
async def list_wishlist(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WishlistItem)
    rows, total = await repo.list_owned(current_user.id, page=page, page_size=page_size)
    return PaginatedResponse(
        data=[WishlistResponse.model_validate(r) for r in rows],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total=total,
            total_pages=math.ceil(total / page_size) if total else 0,
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/wishlist", response_model=ApiResponse[WishlistResponse], status_code=status.HTTP_201_CREATED)
async def add_to_wishlist(
    payload: WishlistCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WishlistItem)
    item = await repo.create_owned(current_user.id, **payload.model_dump())
    return ApiResponse(
        data=WishlistResponse.model_validate(item),
        request_id=request_id_ctx.get("-"),
    )


@router.delete("/wishlist/{item_id}", response_model=ApiResponse[dict])
async def delete_wishlist_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    repo = UserScopedRepository(db, WishlistItem)
    await repo.soft_delete_owned(item_id, current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))
