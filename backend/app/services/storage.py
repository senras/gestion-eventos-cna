from pathlib import Path
import uuid

from app.core.config import settings


ALLOWED_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


def save_local_file(content: bytes, original_filename: str, mime_type: str, subdir: str = "uploads") -> str:
    ext = Path(original_filename).suffix.lower()
    if not ext and mime_type in ALLOWED_MIME_TYPES:
        ext = ALLOWED_MIME_TYPES[mime_type]
    safe_name = f"{uuid.uuid4().hex}{ext}"
    rel_key = f"{subdir}/{safe_name}"
    target = (settings.STORAGE_DIR / rel_key).resolve()
    base = settings.STORAGE_DIR.resolve()
    if not str(target).startswith(str(base)):
        raise ValueError("Invalid storage path")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return rel_key


def resolve_local_file(storage_key: str) -> Path:
    base = settings.STORAGE_DIR.resolve()
    target = (base / storage_key).resolve()
    if not str(target).startswith(str(base)):
        raise ValueError("Invalid storage path")
    return target
