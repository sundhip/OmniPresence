from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import NotFoundError
from app.core.logging import request_id_ctx
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.identity import ConsentRecord, User, UserPreference, UserProfile
from app.schemas.common import ApiResponse
from app.schemas.identity import (
    AuthTokenBundle,
    ConsentResponse,
    ConsentUpdateRequest,
    GoogleAuthRequest,
    LoginRequest,
    LogoutRequest,
    PasswordResetConfirmRequest,
    PasswordResetRequest,
    PreferenceUpdateRequest,
    ProfileResponse,
    ProfileUpdateRequest,
    RefreshRequest,
    RegisterRequest,
    UserSummary,
    VerifyEmailRequest,
)
from app.services.auth_service import AuthService

router = APIRouter()


@router.post("/auth/register", response_model=ApiResponse[AuthTokenBundle], status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)):
    svc = AuthService(db)
    user, access, refresh, _verify_token = await svc.register(
        payload.email, payload.password, payload.display_name
    )
    return ApiResponse(
        data=AuthTokenBundle(
            access_token=access,
            refresh_token=refresh,
            user=UserSummary.model_validate(user),
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/auth/login", response_model=ApiResponse[AuthTokenBundle])
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    svc = AuthService(db)
    user, access, refresh = await svc.login(
        payload.email, payload.password, payload.device_label
    )
    return ApiResponse(
        data=AuthTokenBundle(
            access_token=access,
            refresh_token=refresh,
            user=UserSummary.model_validate(user),
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/auth/refresh", response_model=ApiResponse[AuthTokenBundle])
async def refresh_session(payload: RefreshRequest, db: AsyncSession = Depends(get_db)):
    svc = AuthService(db)
    user, access, new_refresh = await svc.refresh_session(payload.refresh_token)
    return ApiResponse(
        data=AuthTokenBundle(
            access_token=access,
            refresh_token=new_refresh,
            user=UserSummary.model_validate(user),
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/auth/logout", response_model=ApiResponse[dict])
async def logout(
    payload: LogoutRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await AuthService(db).logout(current_user.id, payload.refresh_token)
    return ApiResponse(data={"logged_out": True}, request_id=request_id_ctx.get("-"))


@router.post("/auth/verify-email", response_model=ApiResponse[UserSummary])
async def verify_email(payload: VerifyEmailRequest, db: AsyncSession = Depends(get_db)):
    user = await AuthService(db).verify_email(payload.token)
    return ApiResponse(
        data=UserSummary.model_validate(user),
        request_id=request_id_ctx.get("-"),
    )


@router.post("/auth/password-reset/request", response_model=ApiResponse[dict])
async def request_password_reset(
    payload: PasswordResetRequest, db: AsyncSession = Depends(get_db)
):
    raw_token = await AuthService(db).request_password_reset(payload.email)
    data = {"accepted": True}
    # Only expose reset token in non-production test/dev environments
    if settings.ENV != "production" and raw_token:
        data["dev_reset_token"] = raw_token
    return ApiResponse(data=data, request_id=request_id_ctx.get("-"))


@router.post("/auth/password-reset/confirm", response_model=ApiResponse[dict])
async def confirm_password_reset(
    payload: PasswordResetConfirmRequest, db: AsyncSession = Depends(get_db)
):
    await AuthService(db).confirm_password_reset(payload.token, payload.new_password)
    return ApiResponse(data={"password_updated": True}, request_id=request_id_ctx.get("-"))


@router.post("/auth/google", response_model=ApiResponse[AuthTokenBundle])
async def google_auth(payload: GoogleAuthRequest, db: AsyncSession = Depends(get_db)):
    user, access, refresh = await AuthService(db).google_login(payload.id_token)
    return ApiResponse(
        data=AuthTokenBundle(
            access_token=access,
            refresh_token=refresh,
            user=UserSummary.model_validate(user),
        ),
        request_id=request_id_ctx.get("-"),
    )


@router.get("/auth/me", response_model=ApiResponse[UserSummary])
async def get_me(current_user: User = Depends(get_current_user)):
    return ApiResponse(
        data=UserSummary.model_validate(current_user),
        request_id=request_id_ctx.get("-"),
    )


@router.delete("/auth/me", response_model=ApiResponse[dict])
async def delete_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await AuthService(db).delete_account(current_user.id)
    return ApiResponse(data={"deleted": True}, request_id=request_id_ctx.get("-"))


@router.get("/profile", response_model=ApiResponse[ProfileResponse])
async def get_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    profile = (
        await db.execute(select(UserProfile).where(UserProfile.user_id == current_user.id))
    ).scalar_one_or_none()
    if not profile:
        raise NotFoundError("Profile")
    return ApiResponse(
        data=ProfileResponse.model_validate(profile),
        request_id=request_id_ctx.get("-"),
    )


@router.put("/profile", response_model=ApiResponse[ProfileResponse])
async def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    profile = (
        await db.execute(select(UserProfile).where(UserProfile.user_id == current_user.id))
    ).scalar_one_or_none()
    if not profile:
        raise NotFoundError("Profile")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    await db.commit()
    await db.refresh(profile)
    return ApiResponse(
        data=ProfileResponse.model_validate(profile),
        request_id=request_id_ctx.get("-"),
    )


@router.put("/preferences", response_model=ApiResponse[dict])
async def update_preferences(
    payload: PreferenceUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    pref = (
        await db.execute(
            select(UserPreference).where(UserPreference.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not pref:
        pref = UserPreference(user_id=current_user.id)
        db.add(pref)

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(pref, field, value)
    await db.commit()
    return ApiResponse(data={"updated": True}, request_id=request_id_ctx.get("-"))


@router.post("/consents", response_model=ApiResponse[ConsentResponse], status_code=status.HTTP_201_CREATED)
async def record_consent(
    payload: ConsentUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    record = ConsentRecord(
        user_id=current_user.id,
        consent_type=payload.consent_type,
        granted=payload.granted,
        policy_version=payload.policy_version,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return ApiResponse(
        data=ConsentResponse.model_validate(record),
        request_id=request_id_ctx.get("-"),
    )
