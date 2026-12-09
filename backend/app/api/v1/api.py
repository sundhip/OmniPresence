from fastapi import APIRouter
from app.api.v1.endpoints import (
    finance,
    identity,
    intelligence,
    knowledge,
    marketplace,
    mobility,
    notifications,
    outfits,
    personalization,
    planning,
    synchronization,
    wardrobe,
)

api_router = APIRouter()

api_router.include_router(identity.router, prefix="/identity", tags=["Identity & Auth"])
api_router.include_router(wardrobe.router, prefix="/wardrobe", tags=["OmniCloset"])
api_router.include_router(outfits.router, prefix="/outfits", tags=["OmniStudio"])
api_router.include_router(finance.router, prefix="/finance", tags=["OmniFinance"])
api_router.include_router(marketplace.router, prefix="/marketplace", tags=["OmniMarket"])
api_router.include_router(planning.router, prefix="/planning", tags=["OmniPlan"])
api_router.include_router(mobility.router, prefix="/mobility", tags=["OmniTransit"])
api_router.include_router(knowledge.router, prefix="/knowledge", tags=["OmniMemory"])
api_router.include_router(personalization.router, prefix="/personalization", tags=["OmniTwin & OmniAdapt"])
api_router.include_router(intelligence.router, prefix="/intelligence", tags=["OP AI & OmniLink"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["OP Pulse"])
api_router.include_router(synchronization.router, prefix="/sync", tags=["OmniSync"])
