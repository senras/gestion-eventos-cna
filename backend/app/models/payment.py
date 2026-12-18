from datetime import UTC, datetime
from decimal import Decimal
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Numeric, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, JSONVariant


def utcnow() -> datetime:
    return datetime.now(UTC)


class EventPaymentMethod(Base):
    __tablename__ = "event_payment_methods"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    config_json: Mapped[dict] = mapped_column(JSONVariant, default=dict, nullable=False)

    event = relationship("Event", back_populates="payment_methods")
    payments = relationship("Payment", back_populates="payment_method")


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    registration_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("registrations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    payment_method_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("event_payment_methods.id"), nullable=False
    )
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="ARS", nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    external_reference: Mapped[str | None] = mapped_column(String(150), nullable=True)
    receipt_file_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("uploaded_files.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_by_user_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    registration = relationship("Registration", back_populates="payments")
    payment_method = relationship("EventPaymentMethod", back_populates="payments")
    receipt_file = relationship("UploadedFile", foreign_keys=[receipt_file_id])
    reviewed_by_user = relationship("User", foreign_keys=[reviewed_by_user_id])
