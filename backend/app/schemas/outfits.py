from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class OutfitRecommendRequest(BaseModel):
    occasion: str = Field(default="Casual", max_length=64)
    temp_c: float = Field(default=24.0, ge=-40.0, le=55.0)
    rain_expected: bool = False
    locked_item_ids: List[str] = Field(default_factory=list)
    weights: Optional[Dict[str, float]] = None
    limit: int = Field(default=3, ge=1, le=6)


class OutfitCandidateDto(BaseModel):
    item_ids: List[str]
    item_names: List[str]
    total_score: float
    breakdown: Dict[str, float]
    explanation: str
    is_heuristic_score: bool = True


class OutfitFeedbackRequest(BaseModel):
    signal: str = Field(pattern="^(liked|disliked|saved)$")
    comment: Optional[str] = Field(default=None, max_length=300)


class CapsuleRequest(BaseModel):
    max_items: int = Field(default=10, ge=3, le=30)
    days: int = Field(default=5, ge=1, le=30)


class TryOnJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    status: str
    outfit_id: Optional[str]
    input_manifest: Dict[str, Any]
    error_message: Optional[str]
    created_at: datetime
    disclaimer: str = "Visual approximation only — does not guarantee physical fit."
    result_asset_id: Optional[str] = None
