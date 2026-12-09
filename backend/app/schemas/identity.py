from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    device_label: Optional[str] = Field(default="web", max_length=120)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=16)


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None


class VerifyEmailRequest(BaseModel):
    token: str = Field(min_length=10)


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirmRequest(BaseModel):
    token: str = Field(min_length=10)
    new_password: str = Field(min_length=8, max_length=128)


class GoogleAuthRequest(BaseModel):
    id_token: str = Field(min_length=16)


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    is_active: bool
    is_verified: bool
    created_at: datetime


class AuthTokenBundle(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserSummary


class ProfileUpdateRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    bio: Optional[str] = Field(default=None, max_length=500)
    location: Optional[str] = Field(default=None, max_length=120)
    timezone_name: Optional[str] = Field(default=None, max_length=64)
    height_cm: Optional[int] = Field(default=None, ge=80, le=260)
    body_type: Optional[str] = Field(default=None, max_length=50)
    onboarding_completed: Optional[bool] = None


class ProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    display_name: str
    bio: Optional[str]
    location: Optional[str]
    timezone_name: str
    height_cm: Optional[int]
    body_type: Optional[str]
    onboarding_completed: bool


class ConsentUpdateRequest(BaseModel):
    consent_type: str = Field(min_length=2, max_length=64)
    granted: bool
    policy_version: str = Field(default="2.0.0", max_length=32)


class ConsentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    consent_type: str
    granted: bool
    policy_version: str
    created_at: datetime


class PreferenceUpdateRequest(BaseModel):
    primary_style: Optional[str] = None
    secondary_styles: Optional[List[str]] = None
    preferred_fit: Optional[str] = None
    neutral_colors: Optional[List[str]] = None
    accent_colors: Optional[List[str]] = None
    occasions: Optional[List[str]] = None
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    theme_mode: Optional[str] = Field(default=None, pattern="^(dark|light|system)$")
    reduced_motion: Optional[bool] = None
