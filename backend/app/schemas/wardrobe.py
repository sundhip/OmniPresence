from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class WardrobeImageSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    image_kind: str
    mime_type: str
    byte_size: int
    is_primary: bool


class WardrobeItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    macro_category: str = Field(min_length=1, max_length=64)
    subcategory: Optional[str] = Field(default=None, max_length=64)
    primary_color: str = Field(min_length=1, max_length=64)
    secondary_colors: List[str] = Field(default_factory=list)
    pattern: str = Field(default="Solid", max_length=48)
    material: Optional[str] = Field(default=None, max_length=64)
    material_confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    attributes_verified: bool = True
    condition: str = Field(default="excellent", pattern="^(new|excellent|good|worn|repair_needed)$")
    brand: Optional[str] = Field(default=None, max_length=80)
    season: str = Field(default="All-Season", max_length=32)
    occasions: List[str] = Field(default_factory=list)
    collection_name: Optional[str] = Field(default=None, max_length=80)
    purchase_price_minor: Optional[int] = Field(default=None, ge=0)
    purchase_date: Optional[date] = None
    currency: str = Field(default="INR", min_length=3, max_length=3)


class WardrobeItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    macro_category: Optional[str] = Field(default=None, min_length=1, max_length=64)
    subcategory: Optional[str] = Field(default=None, max_length=64)
    primary_color: Optional[str] = Field(default=None, min_length=1, max_length=64)
    secondary_colors: Optional[List[str]] = None
    pattern: Optional[str] = Field(default=None, max_length=48)
    material: Optional[str] = Field(default=None, max_length=64)
    attributes_verified: Optional[bool] = None
    condition: Optional[str] = Field(default=None, pattern="^(new|excellent|good|worn|repair_needed)$")
    brand: Optional[str] = Field(default=None, max_length=80)
    season: Optional[str] = Field(default=None, max_length=32)
    occasions: Optional[List[str]] = None
    collection_name: Optional[str] = Field(default=None, max_length=80)
    purchase_price_minor: Optional[int] = Field(default=None, ge=0)
    purchase_date: Optional[date] = None
    availability_status: Optional[str] = Field(
        default=None, pattern="^(available|in_laundry|dry_cleaning|archived)$"
    )
    is_favorite: Optional[bool] = None


class WardrobeItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    name: str
    macro_category: str
    subcategory: Optional[str]
    primary_color: str
    secondary_colors: List[str]
    pattern: str
    material: Optional[str]
    material_confidence: float
    attributes_verified: bool
    condition: str
    brand: Optional[str]
    season: str
    occasions: List[str]
    collection_name: Optional[str]
    purchase_price_minor: Optional[int]
    purchase_date: Optional[date]
    currency: str
    availability_status: str
    archived_at: Optional[datetime]
    wear_count: int
    last_worn_at: Optional[datetime]
    is_favorite: bool
    created_at: datetime
    cost_per_wear_minor: Optional[int] = None
    primary_image_id: Optional[str] = None
    processed_image_id: Optional[str] = None


class LaundryUpdateRequest(BaseModel):
    status: str = Field(pattern="^(in_laundry|dry_cleaning|available)$")
    notes: Optional[str] = Field(default=None, max_length=300)


class WearLogRequest(BaseModel):
    occasion: Optional[str] = Field(default=None, max_length=64)
    rating: Optional[int] = Field(default=None, ge=1, le=5)


class WearLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    wardrobe_item_id: Optional[str]
    worn_at: datetime
    occasion: Optional[str]
    rating: Optional[int]


class ProcessingJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    status: str
    filename: str
    detections_json: List[Dict[str, Any]]
    predicted_attributes_json: Dict[str, Any]
    duplicate_candidates_json: List[Dict[str, Any]]
    saved_item_id: Optional[str]
    error_message: Optional[str]


class WardrobeAnalyticsResponse(BaseModel):
    total_items: int
    available_items: int
    in_laundry_items: int
    archived_items: int
    total_value_minor: int
    average_cost_per_wear_minor: Optional[int]
    by_category: Dict[str, int]
    by_color: Dict[str, int]
