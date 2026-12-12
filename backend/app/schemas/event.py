"""Pydantic schemas for event creation, update, seat management, and responses."""

from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class EventCreateRequest(BaseModel):
    """Payload for creating a new event."""

    event_code: str = Field(..., min_length=2, max_length=50)
    name: str = Field(..., min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    venue: str = Field(..., min_length=2, max_length=200)
    category: str = Field(..., min_length=2, max_length=100)
    event_date: datetime
    ticket_price: Decimal = Field(..., ge=Decimal("0.00"), max_digits=10, decimal_places=2)
    total_seats: int = Field(..., ge=1)


class EventUpdateRequest(BaseModel):
    """Payload for updating an existing event."""

    event_code: str | None = Field(default=None, min_length=2, max_length=50)
    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    venue: str | None = Field(default=None, min_length=2, max_length=200)
    category: str | None = Field(default=None, min_length=2, max_length=100)
    event_date: datetime | None = None
    ticket_price: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=10, decimal_places=2
    )
    total_seats: int | None = Field(default=None, ge=1)


class AddSeatsRequest(BaseModel):
    """Payload for adding seats to an existing event."""

    seats: int = Field(..., ge=1)


class EventResponse(BaseModel):
    """Public event representation."""

    id: int
    event_code: str
    name: str
    description: str | None
    venue: str
    category: str
    event_date: datetime
    ticket_price: Decimal
    total_seats: int
    available_seats: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
