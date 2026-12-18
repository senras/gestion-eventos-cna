from datetime import UTC, datetime
import uuid

from sqlalchemy import DateTime, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, JSONVariant


def utcnow() -> datetime:
    return datetime.now(UTC)


class Registration(Base):
    __tablename__ = "registrations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    profile_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("event_profiles.id"), nullable=False, index=True)
    managed_by_user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False, index=True)

    participant_full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    participant_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    participant_doc_id: Mapped[str | None] = mapped_column(String(50), nullable=True)

    status: Mapped[str] = mapped_column(String(30), default="pending_approval", nullable=False, index=True)
    answers_json: Mapped[dict] = mapped_column(JSONVariant, default=dict, nullable=False)
    scope_values_json: Mapped[dict] = mapped_column(JSONVariant, default=dict, nullable=False)

    qr_token: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True, index=True)
    checked_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    checked_in_by_user_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    event = relationship("Event", back_populates="registrations")
    profile = relationship("EventProfile", back_populates="registrations")
    managed_by_user = relationship("User", back_populates="managed_registrations", foreign_keys=[managed_by_user_id])
    checked_in_by_user = relationship("User", foreign_keys=[checked_in_by_user_id])
    files = relationship("UploadedFile", back_populates="registration", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="registration", cascade="all, delete-orphan")


class UploadedFile(Base):
    __tablename__ = "uploaded_files"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    registration_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("registrations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    field_key: Mapped[str] = mapped_column(String(80), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(500), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    uploaded_by_user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    registration = relationship("Registration", back_populates="files")
