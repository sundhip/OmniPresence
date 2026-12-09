from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import (
    ConflictError,
    NotFoundError,
    ServiceUnavailableError,
    UnauthorizedError,
)
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.identity import (
    AuthIdentity,
    AuthSession,
    ConsentRecord,
    User,
    UserPreference,
    UserProfile,
    VerificationToken,
)
from app.models.system import AuditLog


class AuthService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def _issue_session_tokens(
        self, user: User, device_label: Optional[str] = None
    ) -> Tuple[str, str, AuthSession]:
        raw_refresh = generate_opaque_token(32)
        expires_at = datetime.now(timezone.utc) + timedelta(
            days=settings.REFRESH_TOKEN_EXPIRE_DAYS
        )
        session = AuthSession(
            user_id=user.id,
            refresh_token_hash=hash_token(raw_refresh),
            device_label=device_label or "web",
            expires_at=expires_at,
        )
        self.db.add(session)
        await self.db.flush()

        access_token = create_access_token(user_id=user.id, session_id=session.id)
        return access_token, raw_refresh, session

    async def _audit(self, user_id: str, action: str, details: Optional[dict] = None) -> None:
        self.db.add(
            AuditLog(
                user_id=user_id,
                action=action,
                resource_type="auth",
                resource_id=user_id,
                details_json=details or {},
            )
        )

    async def register(
        self, email: str, password: str, display_name: str
    ) -> Tuple[User, str, str, str]:
        normalized_email = email.strip().lower()
        existing = (
            await self.db.execute(select(User).where(User.email == normalized_email))
        ).scalar_one_or_none()
        if existing:
            raise ConflictError("An account with this email already exists.")

        user = User(
            email=normalized_email,
            hashed_password=hash_password(password),
            is_active=True,
            is_verified=False,
        )
        self.db.add(user)
        await self.db.flush()

        self.db.add(UserProfile(user_id=user.id, display_name=display_name.strip()))
        self.db.add(UserPreference(user_id=user.id))
        self.db.add(
            AuthIdentity(
                user_id=user.id,
                provider="password",
                provider_subject=normalized_email,
                provider_email=normalized_email,
            )
        )
        self.db.add(
            ConsentRecord(
                user_id=user.id,
                consent_type="terms_and_privacy",
                granted=True,
                policy_version="2.0.0",
            )
        )

        raw_verify = generate_opaque_token(24)
        self.db.add(
            VerificationToken(
                user_id=user.id,
                purpose="email_verify",
                token_hash=hash_token(raw_verify),
                expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
            )
        )

        access_token, raw_refresh, _ = await self._issue_session_tokens(user)
        await self._audit(user.id, "auth.register")
        await self.db.commit()
        await self.db.refresh(user)
        return user, access_token, raw_refresh, raw_verify

    async def login(
        self, email: str, password: str, device_label: Optional[str] = None
    ) -> Tuple[User, str, str]:
        normalized_email = email.strip().lower()
        user = (
            await self.db.execute(select(User).where(User.email == normalized_email))
        ).scalar_one_or_none()
        if not user or not user.hashed_password or not verify_password(password, user.hashed_password):
            raise UnauthorizedError("Invalid email or password.")
        if not user.is_active:
            raise UnauthorizedError("Account is disabled.")

        access_token, raw_refresh, _ = await self._issue_session_tokens(user, device_label)
        await self._audit(user.id, "auth.login", {"device": device_label or "web"})
        await self.db.commit()
        return user, access_token, raw_refresh

    async def refresh_session(self, raw_refresh_token: str) -> Tuple[User, str, str]:
        token_hash = hash_token(raw_refresh_token)
        session = (
            await self.db.execute(
                select(AuthSession).where(
                    AuthSession.refresh_token_hash == token_hash,
                    AuthSession.revoked_at.is_(None),
                )
            )
        ).scalar_one_or_none()
        if not session:
            raise UnauthorizedError("Invalid or revoked refresh token.")

        now = datetime.now(timezone.utc)
        expires_at = (
            session.expires_at
            if session.expires_at.tzinfo is not None
            else session.expires_at.replace(tzinfo=timezone.utc)
        )
        if expires_at <= now:
            raise UnauthorizedError("Refresh token has expired.")

        user = (
            await self.db.execute(
                select(User).where(User.id == session.user_id, User.is_active.is_(True))
            )
        ).scalar_one_or_none()
        if not user:
            raise UnauthorizedError("User account is inactive.")

        # Rotate refresh token: revoke old session and issue a fresh one
        session.revoked_at = now
        access_token, new_refresh, _ = await self._issue_session_tokens(
            user, session.device_label
        )
        await self._audit(user.id, "auth.refresh")
        await self.db.commit()
        return user, access_token, new_refresh

    async def logout(self, user_id: str, raw_refresh_token: Optional[str] = None) -> None:
        now = datetime.now(timezone.utc)
        if raw_refresh_token:
            token_hash = hash_token(raw_refresh_token)
            sess = (
                await self.db.execute(
                    select(AuthSession).where(
                        AuthSession.user_id == user_id,
                        AuthSession.refresh_token_hash == token_hash,
                        AuthSession.revoked_at.is_(None),
                    )
                )
            ).scalar_one_or_none()
            if sess:
                sess.revoked_at = now
        else:
            sessions = (
                await self.db.execute(
                    select(AuthSession).where(
                        AuthSession.user_id == user_id,
                        AuthSession.revoked_at.is_(None),
                    )
                )
            ).scalars().all()
            for sess in sessions:
                sess.revoked_at = now
        await self._audit(user_id, "auth.logout")
        await self.db.commit()

    async def verify_email(self, raw_token: str) -> User:
        token_hash = hash_token(raw_token)
        record = (
            await self.db.execute(
                select(VerificationToken).where(
                    VerificationToken.token_hash == token_hash,
                    VerificationToken.purpose == "email_verify",
                    VerificationToken.consumed_at.is_(None),
                )
            )
        ).scalar_one_or_none()
        if not record:
            raise UnauthorizedError("Invalid or already used verification token.")

        now = datetime.now(timezone.utc)
        exp = (
            record.expires_at
            if record.expires_at.tzinfo is not None
            else record.expires_at.replace(tzinfo=timezone.utc)
        )
        if exp <= now:
            raise UnauthorizedError("Verification token has expired.")

        user = (
            await self.db.execute(select(User).where(User.id == record.user_id))
        ).scalar_one()
        user.is_verified = True
        user.verified_at = now
        record.consumed_at = now
        await self._audit(user.id, "auth.email_verified")
        await self.db.commit()
        return user

    async def request_password_reset(self, email: str) -> Optional[str]:
        normalized_email = email.strip().lower()
        user = (
            await self.db.execute(select(User).where(User.email == normalized_email))
        ).scalar_one_or_none()
        if not user:
            return None

        raw_token = generate_opaque_token(24)
        self.db.add(
            VerificationToken(
                user_id=user.id,
                purpose="password_reset",
                token_hash=hash_token(raw_token),
                expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
            )
        )
        await self._audit(user.id, "auth.password_reset_requested")
        await self.db.commit()
        return raw_token

    async def confirm_password_reset(self, raw_token: str, new_password: str) -> None:
        token_hash = hash_token(raw_token)
        record = (
            await self.db.execute(
                select(VerificationToken).where(
                    VerificationToken.token_hash == token_hash,
                    VerificationToken.purpose == "password_reset",
                    VerificationToken.consumed_at.is_(None),
                )
            )
        ).scalar_one_or_none()
        if not record:
            raise UnauthorizedError("Invalid or expired password reset token.")

        now = datetime.now(timezone.utc)
        exp = (
            record.expires_at
            if record.expires_at.tzinfo is not None
            else record.expires_at.replace(tzinfo=timezone.utc)
        )
        if exp <= now:
            raise UnauthorizedError("Password reset token has expired.")

        user = (
            await self.db.execute(select(User).where(User.id == record.user_id))
        ).scalar_one()
        user.hashed_password = hash_password(new_password)
        record.consumed_at = now

        # Revoke all active sessions on password change
        sessions = (
            await self.db.execute(
                select(AuthSession).where(
                    AuthSession.user_id == user.id,
                    AuthSession.revoked_at.is_(None),
                )
            )
        ).scalars().all()
        for sess in sessions:
            sess.revoked_at = now

        await self._audit(user.id, "auth.password_reset_completed")
        await self.db.commit()

    async def google_login(self, id_token_str: str) -> Tuple[User, str, str]:
        if not settings.GOOGLE_CLIENT_ID:
            raise ServiceUnavailableError(
                "Google authentication is not configured on this server."
            )
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token as google_id_token

        try:
            idinfo = google_id_token.verify_oauth2_token(
                id_token_str,
                google_requests.Request(),
                settings.GOOGLE_CLIENT_ID,
            )
        except Exception as exc:
            raise UnauthorizedError("Invalid Google ID token.") from exc

        subject = idinfo.get("sub")
        email = (idinfo.get("email") or "").strip().lower()
        name = idinfo.get("name") or email.split("@")[0]
        if not subject or not email:
            raise UnauthorizedError("Google token missing required claims.")

        identity = (
            await self.db.execute(
                select(AuthIdentity).where(
                    AuthIdentity.provider == "google",
                    AuthIdentity.provider_subject == subject,
                )
            )
        ).scalar_one_or_none()

        if identity:
            user = (
                await self.db.execute(select(User).where(User.id == identity.user_id))
            ).scalar_one()
        else:
            user = (
                await self.db.execute(select(User).where(User.email == email))
            ).scalar_one_or_none()
            if not user:
                user = User(
                    email=email,
                    hashed_password=None,
                    is_active=True,
                    is_verified=bool(idinfo.get("email_verified", True)),
                    verified_at=datetime.now(timezone.utc),
                )
                self.db.add(user)
                await self.db.flush()
                self.db.add(UserProfile(user_id=user.id, display_name=name))
                self.db.add(UserPreference(user_id=user.id))
            self.db.add(
                AuthIdentity(
                    user_id=user.id,
                    provider="google",
                    provider_subject=subject,
                    provider_email=email,
                )
            )

        access_token, raw_refresh, _ = await self._issue_session_tokens(user, "google-oauth")
        await self._audit(user.id, "auth.google_login")
        await self.db.commit()
        return user, access_token, raw_refresh

    async def delete_account(self, user_id: str) -> None:
        user = (
            await self.db.execute(select(User).where(User.id == user_id))
        ).scalar_one_or_none()
        if not user:
            raise NotFoundError("User")
        await self.db.delete(user)
        await self.db.commit()
