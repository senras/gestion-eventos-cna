import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_optional_user
from app.core.db import get_db
from app.models.event import Event, EventProfile
from app.models.payment import EventPaymentMethod
from app.models.user import User
from app.schemas.event import (
    EventCreate,
    EventOut,
    EventPaymentMethodCreate,
    EventPaymentMethodOut,
    EventProfileCreate,
    EventProfileOut,
    EventProfileUpdate,
    EventUpdate,
)
from app.services.permissions import get_event_assignments, is_event_admin, is_global_admin

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[EventOut])
def list_events(db: Session = Depends(get_db), current_user: User | None = Depends(get_optional_user)):
    query = db.query(Event).options(joinedload(Event.profiles), joinedload(Event.payment_methods))
    if not (current_user and is_global_admin(current_user)):
        query = query.filter(Event.status == "published")
    events = query.order_by(Event.created_at.desc()).all()
    return [EventOut.model_validate(e) for e in events]


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not is_global_admin(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Solo administradores pueden crear eventos.")

    if db.query(Event).filter(Event.slug == payload.slug).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ya existe un evento con ese slug.")

    event = Event(
        title=payload.title,
        slug=payload.slug,
        description=payload.description,
        location=payload.location,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        status=payload.status,
        config_json=payload.config_json,
    )
    db.add(event)
    db.flush()

    profiles_data = payload.profiles or [EventProfileCreate(name="Participante", sort_order=0)]
    for idx, p in enumerate(profiles_data):
        db.add(
            EventProfile(
                event_id=event.id,
                name=p.name,
                description=p.description,
                max_capacity=p.max_capacity,
                price_amount=p.price_amount,
                price_currency=p.price_currency,
                form_schema_json=p.form_schema_json,
                sort_order=p.sort_order or idx,
            )
        )

    for pm in payload.payment_methods:
        db.add(
            EventPaymentMethod(
                event_id=event.id,
                provider=pm.provider,
                display_name=pm.display_name,
                is_active=pm.is_active,
                config_json=pm.config_json,
            )
        )

    db.commit()
    db.refresh(event)
    return EventOut.model_validate(event)


@router.get("/{event_id}", response_model=EventOut)
def get_event(
    event_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    event = (
        db.query(Event)
        .options(joinedload(Event.profiles), joinedload(Event.payment_methods))
        .filter(Event.id == event_id)
        .first()
    )
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evento no encontrado.")
    if event.status != "published" and not (current_user and is_event_admin(db, current_user, event.id)):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evento no encontrado.")
    return EventOut.model_validate(event)


@router.patch("/{event_id}", response_model=EventOut)
def update_event(
    event_id: uuid.UUID,
    payload: EventUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = db.get(Event, event_id)
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evento no encontrado.")
    if not is_event_admin(db, current_user, event.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permisos de administración.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(event, field, value)
    db.commit()
    db.refresh(event)
    return EventOut.model_validate(event)


@router.post("/{event_id}/profiles", response_model=EventProfileOut, status_code=status.HTTP_201_CREATED)
def create_profile(
    event_id: uuid.UUID,
    payload: EventProfileCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = db.get(Event, event_id)
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evento no encontrado.")
    if not is_event_admin(db, current_user, event.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permisos de administración.")

    profile = EventProfile(event_id=event.id, **payload.model_dump())
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return EventProfileOut.model_validate(profile)


@router.patch("/{event_id}/profiles/{profile_id}", response_model=EventProfileOut)
def update_profile(
    event_id: uuid.UUID,
    profile_id: uuid.UUID,
    payload: EventProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not is_event_admin(db, current_user, event_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permisos de administración.")
    profile = db.query(EventProfile).filter(EventProfile.id == profile_id, EventProfile.event_id == event_id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Perfil no encontrado.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return EventProfileOut.model_validate(profile)


@router.post("/{event_id}/payment-methods", response_model=EventPaymentMethodOut, status_code=status.HTTP_201_CREATED)
def create_payment_method(
    event_id: uuid.UUID,
    payload: EventPaymentMethodCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not is_event_admin(db, current_user, event_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permisos de administración.")
    pm = EventPaymentMethod(event_id=event_id, **payload.model_dump())
    db.add(pm)
    db.commit()
    db.refresh(pm)
    return EventPaymentMethodOut.model_validate(pm)


@router.get("/{event_id}/my-roles")
def get_my_event_roles(
    event_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    assignments = get_event_assignments(db, current_user, event_id)
    return {
        "global_role": current_user.global_role,
        "assignments": [
            {"role": a.role, "scope_filter_json": a.scope_filter_json}
            for a in assignments
        ],
    }
