from datetime import datetime, timezone
from typing import Generic, List, Tuple, Type, TypeVar
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError

ModelT = TypeVar("ModelT")


class UserScopedRepository(Generic[ModelT]):
    """Base repository that enforces user_id ownership and soft-delete filtering."""

    def __init__(self, db: AsyncSession, model: Type[ModelT]) -> None:
        self.db = db
        self.model = model

    async def get_owned(self, record_id: str, user_id: str) -> ModelT:
        stmt = select(self.model).where(
            self.model.id == record_id,
            self.model.user_id == user_id,
            self.model.deleted_at.is_(None),
        )
        res = await self.db.execute(stmt)
        obj = res.scalar_one_or_none()
        if obj is None:
            raise NotFoundError(self.model.__name__)
        return obj

    async def list_owned(
        self,
        user_id: str,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[ModelT], int]:
        base = select(self.model).where(
            self.model.user_id == user_id,
            self.model.deleted_at.is_(None),
        )
        count_stmt = select(func.count()).select_from(base.subquery())
        total = int((await self.db.execute(count_stmt)).scalar_one())

        stmt = (
            base.order_by(self.model.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = list((await self.db.execute(stmt)).scalars().all())
        return rows, total

    async def create_owned(self, user_id: str, **kwargs) -> ModelT:
        obj = self.model(user_id=user_id, **kwargs)
        self.db.add(obj)
        await self.db.commit()
        await self.db.refresh(obj)
        return obj

    async def soft_delete_owned(self, record_id: str, user_id: str) -> None:
        obj = await self.get_owned(record_id, user_id)
        obj.deleted_at = datetime.now(timezone.utc)
        await self.db.commit()
