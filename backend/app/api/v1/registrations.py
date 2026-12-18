import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.event import Event, EventProfile
from app.models.registration import Registration, UploadedFile
from app.models.user import User
from app.schemas.registration import (
    RegistrationCreate,
    RegistrationOut,
    RegistrationReviewRequest,
    RegistrationUpdate,
)
from app.services.form_validator import validate_and_normalize_answers
from app.services.permissions import (
    can_edit_registration,
    can_view_registration,
    filter_registrations_for_staff,
    get_event_assignments,
    is_event_admin,
    is_global_admin,
)
from app.services.qr_service import generate_qr_token

router = APIRouter(tags=["registrations"])


def serialize_registration(reg: Registration) -> RegistrationOut:
    data = RegistrationOut.model_validate(reg)
    data.profile_name = reg.profile.name if reg.profile else None
    data.event_title = reg.event.title if reg.event else None
    data.managed_by_name = reg.managed_by_user.full_name if reg.managed_by_user else None
    return data


def _derive_participant_summary(
    payload_name: str | None,
    payload_email: str | None,
    payload_doc: str | None,
    answers: dict,
    fallback_name: str,
) -> tuple[str, str | None, str | None]:
    name = (payload_name or "").strip()
    if not name:
        first_name = str(answers.get("nombre") or "").strip()
        last_name = str(answers.get("apellido") or "").strip()
        if first_name or last_name:
            name = f"{first_name} {last_name}".strip()
        else:
            for key in ("nombre_completo", "full_name", "participant_full_name", "nombre_apellido"):
                if answers.get(key):
                    name = str(answers[key]).strip()
                    break
    if not name:
        name = fallback_name

    email = payload_email or (str(answers["email"]).strip() if answers.get("email") else None)
    doc = payload_doc or (
        str(answers.get("dni") or answers.get("dni_pasaporte") or answers.get("documento") or "").strip() or None
    )
    return name, email, doc


def _attach_uploaded_files(db: Session, reg: Registration, answers: dict, user: User) -> None:
    file_ids: list[uuid.UUID] = []
    for val in answers.values():
        if isinstance(val, str):
            try:
                file_ids.append(uuid.UUID(val))
            except ValueError:
                pass
    if not file_ids:
        return
    files = db.query(UploadedFile).filter(UploadedFile.id.in_(file_ids)).all()
    for f in files:
        if f.uploaded_by_user_id == user.id or is_global_admin(user):
            f.registration_id = reg.id


@router.get("/my/registrations", response_model=list[RegistrationOut])
def list_my_registrations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    regs = (
        db.query(Registration)
        .options(
            joinedload(Registration.profile),
            joinedload(Registration.event),
            joinedload(Registration.managed_by_user),
            joinedload(Registration.payments),
        )
        .filter(Registration.managed_by_user_id == current_user.id)
        .order_by(Registration.created_at.desc())
        .all()
    )
    return [serialize_registration(r) for r in regs]


@router.post("/events/{event_id}/registrations", response_model=RegistrationOut, status_code=status.HTTP_201_CREATED)
def create_registration(
    event_id: uuid.UUID,
    payload: RegistrationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if is_global_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Los usuarios administradores solo administran eventos y no pueden inscribirse.",
        )
    event = db.get(Event, event_id)
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evento no encontrado.")

    profile = (
        db.query(EventProfile)
        .filter(EventProfile.id == payload.profile_id, EventProfile.event_id == event_id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Perfil de inscripción no encontrado.")

    cleaned_answers, scope_values, errors = validate_and_normalize_answers(
        profile.form_schema_json or {}, payload.answers_json
    )
    if errors:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=errors)

    summary_name, summary_email, summary_doc = _derive_participant_summary(
        payload.participant_full_name,
        payload.participant_email,
        payload.participant_doc_id,
        cleaned_answers,
        current_user.full_name,
    )

    config = event.config_json or {}
    requires_payment = profile.price_amount > 0
    requires_manual_approval = bool(config.get("requires_manual_approval", False))
    checkin_enabled = bool(config.get("checkin_enabled", True))

    if requires_payment:
        initial_status = "pending_payment"
        qr_token = None
    elif requires_manual_approval:
        initial_status = "pending_approval"
        qr_token = None
    else:
        initial_status = "confirmed"
        qr_token = generate_qr_token() if checkin_enabled else None

    reg = Registration(
        event_id=event.id,
        profile_id=profile.id,
        managed_by_user_id=current_user.id,
        participant_full_name=summary_name,
        participant_email=summary_email,
        participant_doc_id=summary_doc,
        status=initial_status,
        answers_json=cleaned_answers,
        scope_values_json=scope_values,
        qr_token=qr_token,
    )
    db.add(reg)
    db.flush()
    _attach_uploaded_files(db, reg, cleaned_answers, current_user)
    db.commit()
    db.refresh(reg)
    return serialize_registration(reg)


@router.get("/registrations/{registration_id}", response_model=RegistrationOut)
def get_registration(
    registration_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    reg = (
        db.query(Registration)
        .options(
            joinedload(Registration.profile),
            joinedload(Registration.event),
            joinedload(Registration.managed_by_user),
            joinedload(Registration.payments),
        )
        .filter(Registration.id == registration_id)
        .first()
    )
    if not reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inscripción no encontrada.")
    if not can_view_registration(db, current_user, reg):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permiso para ver esta inscripción.")
    return serialize_registration(reg)


@router.patch("/registrations/{registration_id}", response_model=RegistrationOut)
def update_registration(
    registration_id: uuid.UUID,
    payload: RegistrationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    reg = db.get(Registration, registration_id)
    if not reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inscripción no encontrada.")
    if not can_edit_registration(db, current_user, reg):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permiso para editar esta inscripción.")

    if payload.participant_full_name is not None:
        reg.participant_full_name = payload.participant_full_name.strip()
    if payload.participant_email is not None:
        reg.participant_email = payload.participant_email
    if payload.participant_doc_id is not None:
        reg.participant_doc_id = payload.participant_doc_id
    if payload.answers_json is not None:
        profile = db.get(EventProfile, reg.profile_id)
        cleaned, scope_values, errors = validate_and_normalize_answers(
            profile.form_schema_json or {}, payload.answers_json
        )
        if errors:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=errors)
        reg.answers_json = cleaned
        reg.scope_values_json = scope_values
        summary_name, summary_email, summary_doc = _derive_participant_summary(
            payload.participant_full_name,
            payload.participant_email,
            payload.participant_doc_id,
            cleaned,
            reg.participant_full_name,
        )
        reg.participant_full_name = summary_name
        if summary_email:
            reg.participant_email = summary_email
        if summary_doc:
            reg.participant_doc_id = summary_doc
        _attach_uploaded_files(db, reg, cleaned, current_user)

    db.commit()
    db.refresh(reg)
    return serialize_registration(reg)


@router.get("/events/{event_id}/registrations", response_model=list[RegistrationOut])
def list_event_registrations(
    event_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not is_global_admin(current_user):
        assignments = get_event_assignments(db, current_user, event_id)
        if not assignments:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permisos sobre este evento.")

    regs = (
        db.query(Registration)
        .options(
            joinedload(Registration.profile),
            joinedload(Registration.event),
            joinedload(Registration.managed_by_user),
            joinedload(Registration.payments),
        )
        .filter(Registration.event_id == event_id)
        .order_by(Registration.created_at.desc())
        .all()
    )
    visible = filter_registrations_for_staff(db, current_user, event_id, regs)
    return [serialize_registration(r) for r in visible]


@router.post("/events/{event_id}/registrations/{registration_id}/review", response_model=RegistrationOut)
def review_registration(
    event_id: uuid.UUID,
    registration_id: uuid.UUID,
    payload: RegistrationReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not is_event_admin(db, current_user, event_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Solo administradores pueden aprobar o rechazar.")
    reg = db.query(Registration).filter(Registration.id == registration_id, Registration.event_id == event_id).first()
    if not reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inscripción no encontrada.")

    if payload.action == "approve":
        reg.status = "confirmed"
        event = db.get(Event, event_id)
        if (event.config_json or {}).get("checkin_enabled", True) and not reg.qr_token:
            reg.qr_token = generate_qr_token()
    elif payload.action == "reject":
        reg.status = "rejected"
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Acción inválida.")

    db.commit()
    db.refresh(reg)
    return serialize_registration(reg)
