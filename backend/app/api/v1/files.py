import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.registration import Registration, UploadedFile
from app.models.user import User
from app.services.permissions import can_view_registration, is_global_admin
from app.services.storage import ALLOWED_MIME_TYPES, MAX_UPLOAD_BYTES, resolve_local_file, save_local_file

router = APIRouter(prefix="/files", tags=["files"])


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    field_key: str = Form("document"),
    registration_id: uuid.UUID | None = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mime = file.content_type or "application/octet-stream"
    if mime not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato no permitido. Subí JPG, PNG, WEBP o PDF.",
        )

    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El archivo supera el máximo de 10 MB.")

    storage_key = save_local_file(content, file.filename or "archivo", mime)
    uploaded = UploadedFile(
        registration_id=registration_id,
        field_key=field_key,
        storage_key=storage_key,
        original_filename=file.filename or "archivo",
        mime_type=mime,
        size_bytes=len(content),
        uploaded_by_user_id=current_user.id,
    )
    db.add(uploaded)
    db.commit()
    db.refresh(uploaded)

    return {
        "id": str(uploaded.id),
        "original_filename": uploaded.original_filename,
        "mime_type": uploaded.mime_type,
        "size_bytes": uploaded.size_bytes,
    }


@router.get("/{file_id}")
def get_file(
    file_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    uploaded = db.get(UploadedFile, file_id)
    if not uploaded:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Archivo no encontrado.")

    allowed = is_global_admin(current_user) or uploaded.uploaded_by_user_id == current_user.id
    if not allowed and uploaded.registration_id:
        reg = db.get(Registration, uploaded.registration_id)
        if reg and can_view_registration(db, current_user, reg):
            allowed = True

    if not allowed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permiso para ver este archivo.")

    path = resolve_local_file(uploaded.storage_key)
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Archivo físico no encontrado.")

    return FileResponse(path, media_type=uploaded.mime_type, filename=uploaded.original_filename)
