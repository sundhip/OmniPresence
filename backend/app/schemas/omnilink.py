from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

CanvasComponentType = Literal[
    "outfit_comparison",
    "garment_gallery",
    "financial_chart",
    "budget_summary",
    "event_timeline",
    "task_checklist",
    "route_comparison",
    "map_preview",
    "document_citations",
    "product_comparison",
    "purchase_analysis",
    "preference_editor",
    "confirmation_interface",
    "interactive_recommendations",
]

CANVAS_COMPONENT_TYPES = {
    "outfit_comparison",
    "garment_gallery",
    "financial_chart",
    "budget_summary",
    "event_timeline",
    "task_checklist",
    "route_comparison",
    "map_preview",
    "document_citations",
    "product_comparison",
    "purchase_analysis",
    "preference_editor",
    "confirmation_interface",
    "interactive_recommendations",
}

WorkflowType = Literal["event_preparation", "purchase_analysis", "daily_preparation"]


class WorkflowNodeSpec(BaseModel):
    node_id: str
    module: str
    tool_name: str
    depends_on: List[str] = Field(default_factory=list)
    requires_confirmation: bool = False
    timeout_s: float = 5.0
    retries: int = 1


class WorkflowNodeResult(BaseModel):
    node_id: str
    module: str
    tool_name: str
    depends_on: List[str] = Field(default_factory=list)
    status: Literal["completed", "failed", "skipped", "pending_confirmation", "cancelled"]
    duration_ms: int = 0
    data: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


class CanvasAction(BaseModel):
    action_id: str
    label: str
    execution_id: Optional[str] = None
    requires_confirmation: bool = True
    status: Literal["pending_confirmation", "executed", "rejected"] = "pending_confirmation"


class OmniCanvasBlock(BaseModel):
    id: str
    component_type: CanvasComponentType
    title: str
    module: str
    status: Literal["ready", "partial", "unavailable"] = "ready"
    data: Dict[str, Any] = Field(default_factory=dict)
    permitted_actions: List[CanvasAction] = Field(default_factory=list)


class OmniCanvasWorkspace(BaseModel):
    workspace_id: str
    title: str
    workflow_type: WorkflowType
    blocks: List[OmniCanvasBlock] = Field(default_factory=list)


class OmniLinkRunRequest(BaseModel):
    query: str = Field(default="", max_length=500)
    workflow_type: Optional[WorkflowType] = None
    event_id: Optional[str] = None
    item_query: Optional[str] = Field(default=None, max_length=160)
    price_minor: Optional[int] = Field(default=None, gt=0)
    category: str = Field(default="Outerwear", max_length=64)
    idempotency_key: Optional[str] = Field(default=None, max_length=120)
    fail_node: Optional[str] = Field(default=None, max_length=64)


class OmniLinkRunResponse(BaseModel):
    workflow_id: str
    workflow_type: WorkflowType
    status: Literal["completed", "partial", "cancelled"]
    nodes: List[WorkflowNodeResult]
    summary: str
    canvas: OmniCanvasWorkspace
    pending_confirmations: List[Dict[str, Any]] = Field(default_factory=list)
    idempotent_replay: bool = False
