from app.db.session import Base
from app.models.finance import Budget, FinancialCategory, FinancialGoal, FinancialTransaction
from app.models.identity import (
    AuthIdentity,
    AuthSession,
    ConsentRecord,
    User,
    UserPermission,
    UserPreference,
    UserProfile,
    VerificationToken,
)
from app.models.intelligence import AIToolExecution, Conversation, Message
from app.models.knowledge import Document, DocumentChunk
from app.models.marketplace import MarketplaceProduct, PurchaseAnalysis, WishlistItem
from app.models.mobility import Journey, SavedLocation
from app.models.outfits import Collection, GeneratedAsset, Outfit, OutfitItem, TryOnJob, WearHistory
from app.models.personalization import DigitalTwinAttribute, PersonalMemory, UserFeedback
from app.models.planning import CalendarEvent, Checklist, ChecklistItem, Reminder, Task
from app.models.system import AuditLog, Notification, SyncRecord
from app.models.wardrobe import (
    LaundryRecord,
    WardrobeAttribute,
    WardrobeEmbedding,
    WardrobeImage,
    WardrobeItem,
    WardrobeProcessingJob,
)

__all__ = [
    "Base",
    "User",
    "UserProfile",
    "UserPreference",
    "AuthIdentity",
    "AuthSession",
    "UserPermission",
    "ConsentRecord",
    "VerificationToken",
    "WardrobeItem",
    "WardrobeImage",
    "WardrobeAttribute",
    "WardrobeEmbedding",
    "WardrobeProcessingJob",
    "LaundryRecord",
    "Collection",
    "Outfit",
    "OutfitItem",
    "WearHistory",
    "TryOnJob",
    "GeneratedAsset",
    "FinancialCategory",
    "FinancialTransaction",
    "Budget",
    "FinancialGoal",
    "MarketplaceProduct",
    "WishlistItem",
    "PurchaseAnalysis",
    "CalendarEvent",
    "Task",
    "Reminder",
    "Checklist",
    "ChecklistItem",
    "SavedLocation",
    "Journey",
    "Document",
    "DocumentChunk",
    "PersonalMemory",
    "UserFeedback",
    "DigitalTwinAttribute",
    "Conversation",
    "Message",
    "AIToolExecution",
    "Notification",
    "SyncRecord",
    "AuditLog",
]
