import asyncio
from sqlalchemy import select
from app.core.config import settings
from app.core.logging import logger
from app.db.session import AsyncSessionLocal
from app.models.finance import Budget
from app.models.identity import User
from app.models.wardrobe import WardrobeItem
from app.services.auth_service import AuthService


async def run_dev_seed() -> None:
    if settings.ENV == "production" or not settings.ALLOW_DEMO_SEED:
        raise RuntimeError("Demo seeding is strictly forbidden in production.")

    async with AsyncSessionLocal() as db:
        demo_email = "demo.local@omnixperience.dev"
        existing = (
            await db.execute(select(User).where(User.email == demo_email))
        ).scalar_one_or_none()
        if existing:
            logger.info("Demo user already seeded (%s)", demo_email)
            return

        user, _, _, _ = await AuthService(db).register(
            email=demo_email,
            password="DevSeedPassword!2026",
            display_name="Local Dev Demo",
        )
        db.add(
            WardrobeItem(
                user_id=user.id,
                name="Obsidian Merino Crewneck",
                macro_category="Tops",
                subcategory="Sweater",
                primary_color="Black",
                season="Winter",
                purchase_price_minor=299900,
                currency="INR",
            )
        )
        db.add(
            Budget(
                user_id=user.id,
                name="Monthly Wardrobe",
                period_month="2026-12",
                limit_minor=500000,
                currency="INR",
            )
        )
        await db.commit()
        logger.info("Seeded isolated local dev user: %s", demo_email)


if __name__ == "__main__":
    asyncio.run(run_dev_seed())
