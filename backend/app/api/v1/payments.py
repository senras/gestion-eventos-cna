from datetime import UTC, datetime
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.event import Event, EventProfile
from app.models.payment import EventPaymentMethod, Payment
from app.models.registration import Registration, UploadedFile
from app.models.user import User
from app.schemas.registration import PaymentOut, PaymentReviewRequest, PaymentSubmitRequest
from app.services.permissions import can_edit_registration, can_review_payments
from app.services.qr_service import generate_qr_token

router = APIRouter(tags=["payments"])


@router.post("/registrations/{registration_id}/payments", response_model=PaymentOut, status_code=status.HTTP_201_CREATED)
def submit_payment(
    registration_id: uuid.UUID,
    payload: PaymentSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    reg = db.get(Registration, registration_id)
    if not reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inscripción no encontrada.")
    if not can_edit_registration(db, current_user, reg):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permisos sobre esta inscripción.")

    pm = (
        db.query(EventPaymentMethod)
        .filter(EventPaymentMethod.id == payload.payment_method_id, EventPaymentMethod.event_id == reg.event_id)
        .first()
    )
    if not pm or not pm.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medio de pago no disponible.")

    profile = db.get(EventProfile, reg.profile_id)
    if payload.receipt_file_id:
        receipt = db.get(UploadedFile, payload.receipt_file_id)
        if not receipt:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comprobante no encontrado.")
        receipt.registration_id = reg.id

    payment_status = "submitted_receipt" if payload.receipt_file_id else "pending"
    payment = Payment(
        registration_id=reg.id,
        payment_method_id=pm.id,
        provider=pm.provider,
        amount=profile.price_amount,
        currency=profile.price_currency,
        status=payment_status,
        external_reference=payload.external_reference,
        receipt_file_id=payload.receipt_file_id,
        notes=payload.notes,
    )
    db.add(payment)
    if reg.status == "pending_payment" and payment_status == "submitted_receipt":
        reg.status = "pending_approval"

    db.commit()
    db.refresh(payment)
    return PaymentOut.model_validate(payment)


@router.post("/payments/{payment_id}/review", response_model=PaymentOut)
def review_payment(
    payment_id: uuid.UUID,
    payload: PaymentReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    payment = db.get(Payment, payment_id)
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pago no encontrado.")

    reg = db.get(Registration, payment.registration_id)
    if not can_review_payments(db, current_user, reg.event_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sin permiso para revisar comprobantes.")

    payment.reviewed_by_user_id = current_user.id
    payment.reviewed_at = datetime.now(UTC)
    if payload.notes is not None:
        payment.notes = payload.notes

    if payload.action == "approve":
        payment.status = "approved"
        reg.status = "confirmed"
        event = db.get(Event, reg.event_id)
        if (event.config_json or {}).get("checkin_enabled", True) and not reg.qr_token:
            reg.qr_token = generate_qr_token()
    elif payload.action == "reject":
        payment.status = "rejected"
        reg.status = "pending_payment"
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Acción inválida (approve o reject).")

    db.commit()
    db.refresh(payment)
    return PaymentOut.model_validate(payment)
