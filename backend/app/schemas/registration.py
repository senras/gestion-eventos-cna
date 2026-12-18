from datetime import datetime
from decimal import Decimal
from typing import Any
import uuid

from pydantic import BaseModel, Field


class PaymentOut(BaseModel):
    id: uuid.UUID
    registration_id: uuid.UUID
    payment_method_id: uuid.UUID
    provider: str
    amount: Decimal
    currency: str
    status: str
    external_reference: str | None = None
    receipt_file_id: uuid.UUID | None = None
    reviewed_by_user_id: uuid.UUID | None = None
    reviewed_at: datetime | None = None
    notes: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class RegistrationCreate(BaseModel):
    profile_id: uuid.UUID
    participant_full_name: str | None = Field(default=None, max_length=150)
    participant_email: str | None = None
    participant_doc_id: str | None = None
    answers_json: dict[str, Any] = Field(default_factory=dict)


class RegistrationUpdate(BaseModel):
    participant_full_name: str | None = None
    participant_email: str | None = None
    participant_doc_id: str | None = None
    answers_json: dict[str, Any] | None = None


class RegistrationReviewRequest(BaseModel):
    action: str  # "approve" | "reject"


class RegistrationOut(BaseModel):
    id: uuid.UUID
    event_id: uuid.UUID
    profile_id: uuid.UUID
    managed_by_user_id: uuid.UUID
    participant_full_name: str
    participant_email: str | None = None
    participant_doc_id: str | None = None
    status: str
    answers_json: dict[str, Any]
    scope_values_json: dict[str, Any]
    qr_token: str | None = None
    checked_in_at: datetime | None = None
    checked_in_by_user_id: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime
    profile_name: str | None = None
    event_title: str | None = None
    managed_by_name: str | None = None
    payments: list[PaymentOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class PaymentSubmitRequest(BaseModel):
    payment_method_id: uuid.UUID
    external_reference: str | None = None
    receipt_file_id: uuid.UUID | None = None
    notes: str | None = None


class PaymentReviewRequest(BaseModel):
    action: str  # "approve" | "reject"
    notes: str | None = None


class CheckinRequest(BaseModel):
    qr_token: str | None = None
    registration_id: uuid.UUID | None = None


class CheckinResponse(BaseModel):
    status: str  # "checked_in" | "already_checked_in"
    message: str
    registration: RegistrationOut
