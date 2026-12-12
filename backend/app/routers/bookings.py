"""Ticket booking and cancellation API endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models import User
from app.schemas.booking import BookingCreateRequest, BookingResponse
from app.services import booking_service

router = APIRouter(tags=["Bookings"])


@router.post(
    "/api/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event_tickets(
    event_id: int,
    payload: BookingCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BookingResponse:
    """Book tickets for an upcoming event."""
    return booking_service.book_tickets(db, current_user, event_id, payload)


@router.get("/api/bookings/me", response_model=list[BookingResponse])
def get_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[BookingResponse]:
    """Return bookings belonging to the currently authenticated user."""
    return booking_service.get_user_bookings(db, current_user)


@router.post("/api/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_my_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BookingResponse:
    """Cancel an eligible booking owned by the current user."""
    return booking_service.cancel_booking(db, current_user, booking_id)
