from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class OutfitCreate(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    occasion: str = Field(default="Casual", max_length=64)
    item_ids: List[str] = Field(default_factory=list)


class OutfitResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    name: str
    occasion: str
    is_favorite: bool
    created_at: datetime


class EventCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None
    location: Optional[str] = Field(default=None, max_length=240)
    starts_at: datetime
    ends_at: datetime
    occasion_type: str = Field(default="General", max_length=64)


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    location: Optional[str]
    starts_at: datetime
    ends_at: datetime
    occasion_type: str
    readiness_score: int


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    priority: str = Field(default="medium", pattern="^(low|medium|high)$")
    event_id: Optional[str] = None
    due_at: Optional[datetime] = None


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    status: str
    priority: str
    event_id: Optional[str]
    due_at: Optional[datetime]


class SavedLocationCreate(BaseModel):
    label: str = Field(min_length=1, max_length=80)
    address: str = Field(min_length=1, max_length=255)
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class SavedLocationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    label: str
    address: str
    latitude: Optional[float]
    longitude: Optional[float]


class DocumentCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    source_type: str = Field(default="note", pattern="^(note|pdf|markdown|web)$")
    content_text: str = Field(min_length=1)


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    source_type: str
    content_text: Optional[str]
    created_at: datetime


class WishlistCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    target_price_minor: Optional[int] = Field(default=None, ge=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    notes: Optional[str] = None


class WishlistResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    target_price_minor: Optional[int]
    currency: str
    notes: Optional[str]


class TwinAttributeUpsert(BaseModel):
    namespace: str = Field(min_length=1, max_length=64)
    key: str = Field(min_length=1, max_length=80)
    value_json: Dict[str, Any] = Field(default_factory=dict)


class TwinAttributeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    namespace: str
    key: str
    value_json: Dict[str, Any]


class ChatMessageRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str = Field(min_length=1, max_length=4000)
    module_context: Optional[str] = None


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    channel: str
    title: str
    body: str
    is_read: bool
    created_at: datetime


class SyncMutationItem(BaseModel):
    entity_type: str = Field(min_length=1, max_length=64)
    entity_id: str = Field(min_length=1, max_length=36)
    mutation_type: str = Field(pattern="^(upsert|delete)$")
    version: int = Field(ge=1)
    payload_json: Dict[str, Any] = Field(default_factory=dict)


class SyncBatchRequest(BaseModel):
    device_id: str = Field(min_length=1, max_length=120)
    mutations: List[SyncMutationItem] = Field(default_factory=list)
