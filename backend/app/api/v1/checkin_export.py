from datetime import UTC, datetime
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.api.v1.registrations import serialize_registration
from app.core.db import get_db
from app.models.event import Event
from app.models.registration import Registration
from app.models.user import User
from app.schemas.registration import CheckinRequest, CheckinResponse
from app.services.excel_export import build_registrations_workbook
from app.services.permissions import (
    can_checkin,
    can_export_event,
    can_view_registration,
    filter_registrations_for_staff,
)
from app.services.qr_service import render_qr_png

router = APIRouter(tags=["checkin-export"])


@router.get("/registrations/{registration_id}/qr")
def get_registration_qr(
    registration_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    reg = db.get(Registration, registration_id)
    if not reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inscripción no encontrada.")
    if not can_view_registration(db, current_user, reg):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permisos.")
    if not reg.qr_token:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="La inscripción aún no tiene QR emitido.")

    png_bytes = render_qr_png(reg.qr_token)
    return Response(content=png_bytes, media_type="image/png")


@router.post("/events/{event_id}/checkin", response_model=CheckinResponse)
def perform_checkin(
    event_id: uuid.UUID,
    payload: CheckinRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not can_checkin(db, current_user, event_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permisos para acreditar en este evento.")

    query = db.query(Registration).options(
        joinedload(Registration.profile),
        joinedload(Registration.event),
        joinedload(Registration.managed_by_user),
        joinedload(Registration.payments),
    )

    if payload.qr_token:
        reg = query.filter(Registration.event_id == event_id, Registration.qr_token == payload.qr_token.strip()).first()
    elif payload.registration_id:
        reg = query.filter(Registration.event_id == event_id, Registration.id == payload.registration_id).first()
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Indicá qr_token o registration_id.")

    if not reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="QR o inscripción no válida para este evento.")
    if reg.status != "confirmed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"La inscripción de {reg.participant_full_name} no está confirmada (estado: {reg.status}).",
        )

    if reg.checked_in_at is not None:
        return CheckinResponse(
            status="already_checked_in",
            message=f"{reg.participant_full_name} ya fue acreditado anteriormente.",
            registration=serialize_registration(reg),
        )

    reg.checked_in_at = datetime.now(UTC)
    reg.checked_in_by_user_id = current_user.id
    db.commit()
    db.refresh(reg)

    return CheckinResponse(
        status="checked_in",
        message=f"Asistencia confirmada para {reg.participant_full_name}.",
        registration=serialize_registration(reg),
    )


@router.get("/events/{event_id}/export/xlsx")
def export_event_xlsx(
    event_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not can_export_event(db, current_user, event_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permiso para exportar este evento.")

    event = db.query(Event).options(joinedload(Event.profiles)).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evento no encontrado.")

    regs = (
        db.query(Registration)
        .options(
            joinedload(Registration.profile),
            joinedload(Registration.managed_by_user),
            joinedload(Registration.payments),
        )
        .filter(Registration.event_id == event_id)
        .order_by(Registration.created_at.asc())
        .all()
    )
    visible = filter_registrations_for_staff(db, current_user, event_id, regs)
    xlsx_bytes = build_registrations_workbook(event, visible)

    filename = f"inscripciones-{event.slug}.xlsx"
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
