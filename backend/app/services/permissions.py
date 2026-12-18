from typing import Any
import uuid

from sqlalchemy.orm import Session

from app.models.event import EventRoleAssignment
from app.models.registration import Registration
from app.models.user import User


def is_global_admin(user: User) -> bool:
    return user.global_role == "admin"


def get_event_assignments(db: Session, user: User, event_id: uuid.UUID) -> list[EventRoleAssignment]:
    return (
        db.query(EventRoleAssignment)
        .filter(EventRoleAssignment.event_id == event_id, EventRoleAssignment.user_id == user.id)
        .all()
    )


def matches_scope(scope_filter: dict[str, Any] | None, scope_values: dict[str, Any] | None) -> bool:
    if not scope_filter:
        return True
    values = scope_values or {}
    return all(values.get(k) == v for k, v in scope_filter.items())


def is_event_admin(db: Session, user: User, event_id: uuid.UUID) -> bool:
    if is_global_admin(user):
        return True
    assignments = get_event_assignments(db, user, event_id)
    return any(a.role == "event_admin" for a in assignments)


def can_review_payments(db: Session, user: User, event_id: uuid.UUID) -> bool:
    if is_global_admin(user):
        return True
    assignments = get_event_assignments(db, user, event_id)
    return any(a.role in ("event_admin", "finance_reviewer") for a in assignments)


def can_checkin(db: Session, user: User, event_id: uuid.UUID) -> bool:
    if is_global_admin(user):
        return True
    assignments = get_event_assignments(db, user, event_id)
    return any(a.role in ("event_admin", "checkin_staff") for a in assignments)


def can_export_event(db: Session, user: User, event_id: uuid.UUID) -> bool:
    if is_global_admin(user):
        return True
    assignments = get_event_assignments(db, user, event_id)
    return any(a.role in ("event_admin", "scoped_manager", "finance_reviewer") for a in assignments)


def can_view_registration(db: Session, user: User, reg: Registration) -> bool:
    if is_global_admin(user) or reg.managed_by_user_id == user.id:
        return True
    assignments = get_event_assignments(db, user, reg.event_id)
    for a in assignments:
        if a.role in ("event_admin", "finance_reviewer", "checkin_staff"):
            return True
        if a.role == "scoped_manager" and matches_scope(a.scope_filter_json, reg.scope_values_json):
            return True
    return False


def can_edit_registration(db: Session, user: User, reg: Registration) -> bool:
    if is_global_admin(user) or reg.managed_by_user_id == user.id:
        return True
    assignments = get_event_assignments(db, user, reg.event_id)
    for a in assignments:
        if a.role == "event_admin":
            return True
        if a.role == "scoped_manager" and matches_scope(a.scope_filter_json, reg.scope_values_json):
            return True
    return False


def filter_registrations_for_staff(
    db: Session, user: User, event_id: uuid.UUID, registrations: list[Registration]
) -> list[Registration]:
    if is_global_admin(user):
        return registrations
    assignments = get_event_assignments(db, user, event_id)
    roles = {a.role for a in assignments}
    if roles & {"event_admin", "finance_reviewer", "checkin_staff"}:
        return registrations
    scoped = [a for a in assignments if a.role == "scoped_manager"]
    if not scoped:
        return []
    return [
        reg
        for reg in registrations
        if any(matches_scope(a.scope_filter_json, reg.scope_values_json) for a in scoped)
    ]
