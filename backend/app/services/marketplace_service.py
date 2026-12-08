import os
from typing import Any, Dict, List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.marketplace import PurchaseAnalysis
from app.models.wardrobe import WardrobeItem
from app.services.finance_service import FinanceService

SAMPLE_DEMO_PRODUCTS: List[Dict[str, Any]] = [
    {
        "id": "sample_1",
        "provider": "sample_demo",
        "is_sample_demo": True,
        "price_freshness": "sample_static",
        "title": "Relaxed Linen Button-Down Shirt",
        "brand": "Sample Studio",
        "category": "Tops",
        "color": "White",
        "price_minor": 249900,
        "currency": "INR",
        "product_url": "#sample-demo-1",
    },
    {
        "id": "sample_2",
        "provider": "sample_demo",
        "is_sample_demo": True,
        "price_freshness": "sample_static",
        "title": "Tailored Charcoal Wool Trousers",
        "brand": "Sample Atelier",
        "category": "Bottoms",
        "color": "Charcoal",
        "price_minor": 349900,
        "currency": "INR",
        "product_url": "#sample-demo-2",
    },
    {
        "id": "sample_3",
        "provider": "sample_demo",
        "is_sample_demo": True,
        "price_freshness": "sample_static",
        "title": "Mineral Teal Utility Overshirt",
        "brand": "Sample Craft",
        "category": "Outerwear",
        "color": "Teal",
        "price_minor": 399900,
        "currency": "INR",
        "product_url": "#sample-demo-3",
    },
]


def get_providers_status() -> Dict[str, Any]:
    return {
        "amazon_paapi": {
            "configured": bool(os.getenv("AMAZON_ACCESS_KEY") and os.getenv("AMAZON_SECRET_KEY")),
            "status": "configured" if os.getenv("AMAZON_ACCESS_KEY") else "not_configured",
        },
        "flipkart_affiliate": {
            "configured": bool(os.getenv("FLIPKART_AFFILIATE_ID") and os.getenv("FLIPKART_AFFILIATE_TOKEN")),
            "status": "configured" if os.getenv("FLIPKART_AFFILIATE_ID") else "not_configured",
        },
        "serpapi": {
            "configured": bool(os.getenv("SERPAPI_KEY")),
            "status": "configured" if os.getenv("SERPAPI_KEY") else "not_configured",
        },
        "sample_demo": {"configured": True, "status": "active_isolated_demo"},
    }


async def evaluate_purchase_intelligence(
    user_id: str,
    item_query: str,
    price_minor: int,
    category: str,
    color: str,
    expected_wears: int,
    period_month: str,
    db: AsyncSession,
) -> Dict[str, Any]:
    wardrobe = (
        await db.execute(
            select(WardrobeItem).where(
                WardrobeItem.user_id == user_id,
                WardrobeItem.deleted_at.is_(None),
                WardrobeItem.archived_at.is_(None),
            )
        )
    ).scalars().all()

    similar = [
        w
        for w in wardrobe
        if w.macro_category.lower() == category.lower()
        and (not color or w.primary_color.lower() == color.lower())
    ]
    same_category = [w for w in wardrobe if w.macro_category.lower() == category.lower()]
    complementary = [w for w in wardrobe if w.macro_category.lower() != category.lower()]

    summary = await FinanceService(db).get_monthly_summary(user_id, period_month)
    est_cpw_minor = price_minor // max(1, expected_wears)

    reasons: List[str] = [
        f"You own {len(same_category)} {category} item(s) ({len(similar)} in {color or 'any color'}).",
        f"Pairs with {len(complementary)} complementary garments in your OmniCloset.",
        f"Estimated cost-per-wear at {expected_wears} wears: ₹{est_cpw_minor // 100}.",
    ]

    if summary.total_budget_minor > 0 and price_minor > summary.remaining_budget_minor:
        verdict = "Budget Alert"
        reasons.append("Price exceeds your remaining monthly budget.")
    elif len(similar) >= 2:
        verdict = "High Redundancy"
        reasons.append("High color/category overlap with existing garments.")
    elif len(same_category) == 0:
        verdict = "Fills Wardrobe Gap"
        reasons.append("Addresses a category gap in your current wardrobe.")
    else:
        verdict = "Versatile Addition"

    record = PurchaseAnalysis(
        user_id=user_id,
        item_query=item_query,
        price_minor=price_minor,
        currency=summary.currency,
        verdict=verdict,
        redundancy_count=len(similar),
        reasoning_json=reasons,
    )
    db.add(record)
    await db.commit()

    return {
        "analysis_id": record.id,
        "verdict": verdict,
        "similar_owned_count": len(similar),
        "complementary_count": len(complementary),
        "estimated_cpw_minor": est_cpw_minor,
        "remaining_budget_minor": summary.remaining_budget_minor,
        "after_purchase_minor": summary.remaining_budget_minor - price_minor,
        "reasons": reasons,
    }
