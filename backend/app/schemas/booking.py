"""Pydantic schemas for ticket booking and booking history responses."""

from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field

from app.models import BookingStatus


class BookingCreateRequest(BaseModel):
    """Payload for booking tickets for an event."""

    tickets: int = Field(..., ge=1)


class BookingEventSummary(BaseModel):
    """Embedded event details returned with a booking."""

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    event_date: datetime
    ticket_price: Decimal

    model_config = ConfigDict(from_attributes=True)


class BookingResponse(BaseModel):
    """Booking representation returned to the authenticated user."""

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: Decimal
    booking_date: datetime
    status: BookingStatus
    event: BookingEventSummary

    model_config = ConfigDict(from_attributes=True)
