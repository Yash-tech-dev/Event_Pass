"""Business logic for atomic ticket booking, history retrieval, and cancellation."""

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from app.models import Booking, BookingStatus, Event, User
from app.schemas.booking import BookingCreateRequest


def _as_utc(dt: datetime) -> datetime:
    """Ensure a datetime is timezone-aware in UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def book_tickets(
    db: Session, user: User, event_id: int, payload: BookingCreateRequest
) -> Booking:
    """Book tickets atomically, preventing overbooking under concurrent requests."""
    if payload.tickets < 1:
        raise BadRequestError("Ticket count must be at least 1")

    event = (
        db.query(Event)
        .filter(Event.id == event_id)
        .with_for_update()
        .first()
    )
    if event is None:
        raise NotFoundError(f"Event with id {event_id} not found")

    if _as_utc(event.event_date) <= datetime.now(timezone.utc):
        raise BadRequestError("Cannot book tickets for an event that has already started")

    if event.available_seats < payload.tickets:
        raise ConflictError(
            f"Only {event.available_seats} seat(s) available for this event"
        )

    # Atomic conditional seat deduction protects against race conditions across dialects
    result = db.execute(
        update(Event)
        .where(Event.id == event_id, Event.available_seats >= payload.tickets)
        .values(available_seats=Event.available_seats - payload.tickets)
    )
    if result.rowcount != 1:
        db.rollback()
        raise ConflictError("Insufficient available seats for this event")

    total_price = (Decimal(event.ticket_price) * payload.tickets).quantize(Decimal("0.01"))
    booking = Booking(
        user_id=user.id,
        event_id=event.id,
        tickets=payload.tickets,
        total_price=total_price,
        status=BookingStatus.CONFIRMED,
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking


def get_user_bookings(db: Session, user: User) -> list[Booking]:
    """Return all bookings belonging to the authenticated user, newest first."""
    return (
        db.query(Booking)
        .filter(Booking.user_id == user.id)
        .order_by(Booking.booking_date.desc(), Booking.id.desc())
        .all()
    )


def cancel_booking(db: Session, user: User, booking_id: int) -> Booking:
    """Cancel an eligible booking and restore seats atomically."""
    booking = (
        db.query(Booking)
        .filter(Booking.id == booking_id)
        .with_for_update()
        .first()
    )
    if booking is None:
        raise NotFoundError(f"Booking with id {booking_id} not found")

    if booking.user_id != user.id:
        raise ForbiddenError("You are not authorized to cancel this booking")

    if booking.status == BookingStatus.CANCELLED:
        raise ConflictError("Booking has already been cancelled")

    event = (
        db.query(Event)
        .filter(Event.id == booking.event_id)
        .with_for_update()
        .first()
    )
    if event is None:
        raise NotFoundError("Associated event not found")

    if _as_utc(event.event_date) <= datetime.now(timezone.utc):
        raise BadRequestError("Cannot cancel a booking after the event has started")

    # Atomic conditional status transition prevents double-restoring seats
    result = db.execute(
        update(Booking)
        .where(Booking.id == booking_id, Booking.status == BookingStatus.CONFIRMED)
        .values(status=BookingStatus.CANCELLED)
    )
    if result.rowcount != 1:
        db.rollback()
        raise ConflictError("Booking has already been cancelled")

    db.execute(
        update(Event)
        .where(Event.id == event.id)
        .values(available_seats=Event.available_seats + booking.tickets)
    )
    db.commit()
    db.refresh(booking)
    return booking
