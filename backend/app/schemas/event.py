from datetime import datetime
from decimal import Decimal
from typing import Any
import uuid

from pydantic import BaseModel, Field


class EventPaymentMethodOut(BaseModel):
    id: uuid.UUID
    event_id: uuid.UUID
    provider: str
    display_name: str
    is_active: bool
    config_json: dict[str, Any]

    model_config = {"from_attributes": True}


class EventPaymentMethodCreate(BaseModel):
    provider: str = "manual_transfer"
    display_name: str = Field(min_length=2, max_length=100)
    is_active: bool = True
    config_json: dict[str, Any] = Field(default_factory=dict)


class EventProfileOut(BaseModel):
    id: uuid.UUID
    event_id: uuid.UUID
    name: str
    description: str | None = None
    max_capacity: int | None = None
    price_amount: Decimal
    price_currency: str
    form_schema_json: dict[str, Any]
    sort_order: int

    model_config = {"from_attributes": True}


class EventProfileCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str | None = None
    max_capacity: int | None = None
    price_amount: Decimal = Decimal("0.00")
    price_currency: str = "ARS"
    form_schema_json: dict[str, Any] = Field(default_factory=lambda: {"version": 1, "sections": []})
    sort_order: int = 0


class EventProfileUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    max_capacity: int | None = None
    price_amount: Decimal | None = None
    price_currency: str | None = None
    form_schema_json: dict[str, Any] | None = None
    sort_order: int | None = None


class EventOut(BaseModel):
    id: uuid.UUID
    title: str
    slug: str
    description: str | None = None
    location: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    status: str
    config_json: dict[str, Any]
    created_at: datetime
    profiles: list[EventProfileOut] = Field(default_factory=list)
    payment_methods: list[EventPaymentMethodOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class EventCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    slug: str = Field(min_length=2, max_length=100)
    description: str | None = None
    location: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    status: str = "published"
    config_json: dict[str, Any] = Field(default_factory=dict)
    profiles: list[EventProfileCreate] = Field(default_factory=list)
    payment_methods: list[EventPaymentMethodCreate] = Field(default_factory=list)


class EventUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    location: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    status: str | None = None
    config_json: dict[str, Any] | None = None
