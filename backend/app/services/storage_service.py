import os
import uuid
from pathlib import Path
from typing import Tuple

from app.core.config import settings
from app.core.exceptions import AppError

ALLOWED_MIME_MAGIC = {
    "image/jpeg": [b"\xff\xd8\xff"],
    "image/png": [b"\x89PNG\r\n\x1a\n"],
    "image/webp": [b"RIFF"],
    "application/pdf": [b"%PDF-"],
}


def validate_upload(content: bytes, declared_mime: str) -> Tuple[str, int]:
    size = len(content)
    if size == 0:
        raise AppError("EMPTY_UPLOAD", "Uploaded file is empty.", 400)
    if size > settings.MAX_UPLOAD_BYTES:
        raise AppError(
            "FILE_TOO_LARGE",
            f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_BYTES} bytes.",
            413,
        )
    magics = ALLOWED_MIME_MAGIC.get(declared_mime)
    if not magics or not any(content.startswith(m) for m in magics):
        raise AppError(
            "UNSUPPORTED_MEDIA_TYPE",
            "File content does not match an allowed media type (JPEG, PNG, WebP, PDF).",
            415,
        )
    return declared_mime, size


class PrivateStorageService:
    """User-scoped private object storage (S3/MinIO or local private directory)."""

    def _build_key(self, user_id: str, namespace: str, ext: str) -> str:
        safe_ns = "".join(c for c in namespace if c.isalnum() or c in ("-", "_")) or "files"
        return f"users/{user_id}/{safe_ns}/{uuid.uuid4()}.{ext}"

    def put_object(
        self, user_id: str, namespace: str, content: bytes, mime_type: str
    ) -> Tuple[str, str, int]:
        validated_mime, size = validate_upload(content, mime_type)
        ext = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp",
            "application/pdf": "pdf",
        }[validated_mime]
        key = self._build_key(user_id, namespace, ext)

        if settings.STORAGE_BACKEND == "s3":
            import boto3

            client = boto3.client(
                "s3",
                endpoint_url=settings.S3_ENDPOINT_URL,
                aws_access_key_id=settings.S3_ACCESS_KEY_ID,
                aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
                region_name=settings.S3_REGION,
            )
            client.put_object(
                Bucket=settings.S3_BUCKET,
                Key=key,
                Body=content,
                ContentType=validated_mime,
            )
            return key, validated_mime, size

        base_dir = Path(settings.LOCAL_STORAGE_PATH).resolve()
        target = (base_dir / key).resolve()
        if not str(target).startswith(str(base_dir)):
            raise AppError("INVALID_PATH", "Invalid storage path.", 400)
        os.makedirs(target.parent, exist_ok=True)
        target.write_bytes(content)
        return key, validated_mime, size

    def get_object(self, key: str) -> bytes:
        if settings.STORAGE_BACKEND == "s3":
            import boto3

            client = boto3.client(
                "s3",
                endpoint_url=settings.S3_ENDPOINT_URL,
                aws_access_key_id=settings.S3_ACCESS_KEY_ID,
                aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
                region_name=settings.S3_REGION,
            )
            obj = client.get_object(Bucket=settings.S3_BUCKET, Key=key)
            return obj["Body"].read()

        base_dir = Path(settings.LOCAL_STORAGE_PATH).resolve()
        target = (base_dir / key).resolve()
        if not str(target).startswith(str(base_dir)) or not target.exists():
            raise AppError("NOT_FOUND", "Stored asset not found.", 404)
        return target.read_bytes()

    def delete_object(self, key: str) -> None:
        if settings.STORAGE_BACKEND == "s3":
            import boto3

            client = boto3.client(
                "s3",
                endpoint_url=settings.S3_ENDPOINT_URL,
                aws_access_key_id=settings.S3_ACCESS_KEY_ID,
                aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
                region_name=settings.S3_REGION,
            )
            client.delete_object(Bucket=settings.S3_BUCKET, Key=key)
            return

        base_dir = Path(settings.LOCAL_STORAGE_PATH).resolve()
        target = (base_dir / key).resolve()
        if str(target).startswith(str(base_dir)) and target.exists():
            target.unlink()


storage_service = PrivateStorageService()
