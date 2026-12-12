"""Business logic for event creation, search, update, deletion, and seat management."""

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.exceptions import BadRequestError, ConflictError, NotFoundError
from app.models import Booking, Event
from app.schemas.event import AddSeatsRequest, EventCreateRequest, EventUpdateRequest


def _utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


def get_event_or_404(db: Session, event_id: int) -> Event:
    """Fetch an event by ID or raise NotFoundError."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if event is None:
        raise NotFoundError(f"Event with id {event_id} not found")
    return event


def create_event(db: Session, payload: EventCreateRequest) -> Event:
    """Create a new event with unique event_code."""
    normalized_code = payload.event_code.strip().upper()
    existing = db.query(Event).filter(Event.event_code == normalized_code).first()
    if existing is not None:
        raise ConflictError(f"Event code '{normalized_code}' already exists")

    event = Event(
        event_code=normalized_code,
        name=payload.name.strip(),
        description=payload.description.strip() if payload.description else None,
        venue=payload.venue.strip(),
        category=payload.category.strip(),
        event_date=payload.event_date,
        ticket_price=payload.ticket_price,
        total_seats=payload.total_seats,
        available_seats=payload.total_seats,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def list_events(db: Session, include_past: bool = False) -> list[Event]:
    """Return upcoming events (or all events if include_past=True) ordered by event_date."""
    query = db.query(Event)
    if not include_past:
        query = query.filter(Event.event_date >= _utc_now())
    return query.order_by(Event.event_date.asc()).all()


def search_events(
    db: Session,
    *,
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
) -> list[Event]:
    """Search and filter upcoming events with combinable criteria."""
    query = db.query(Event).filter(Event.event_date >= _utc_now())

    if name:
        query = query.filter(Event.name.ilike(f"%{name.strip()}%"))
    if venue:
        query = query.filter(Event.venue.ilike(f"%{venue.strip()}%"))
    if category:
        query = query.filter(func.lower(Event.category) == category.strip().lower())
    if start_date is not None:
        query = query.filter(Event.event_date >= start_date)
    if end_date is not None:
        query = query.filter(Event.event_date <= end_date)
    if min_price is not None:
        query = query.filter(Event.ticket_price >= min_price)
    if max_price is not None:
        query = query.filter(Event.ticket_price <= max_price)

    return query.order_by(Event.event_date.asc()).all()


def update_event(db: Session, event_id: int, payload: EventUpdateRequest) -> Event:
    """Update an existing event's fields while preserving seat consistency."""
    event = get_event_or_404(db, event_id)
    updates = payload.model_dump(exclude_unset=True)

    if "event_code" in updates and updates["event_code"] is not None:
        normalized_code = updates["event_code"].strip().upper()
        duplicate = (
            db.query(Event)
            .filter(Event.event_code == normalized_code, Event.id != event_id)
            .first()
        )
        if duplicate is not None:
            raise ConflictError(f"Event code '{normalized_code}' already exists")
        updates["event_code"] = normalized_code

    if "total_seats" in updates and updates["total_seats"] is not None:
        new_total = updates["total_seats"]
        booked_seats = event.total_seats - event.available_seats
        if new_total < booked_seats:
            raise BadRequestError(
                f"Total seats cannot be less than already booked seats ({booked_seats})"
            )
        event.available_seats = new_total - booked_seats
        event.total_seats = new_total
        del updates["total_seats"]

    for field, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(event, field, value)

    db.commit()
    db.refresh(event)
    return event


def delete_event(db: Session, event_id: int) -> None:
    """Delete an event if it has no associated booking records."""
    event = get_event_or_404(db, event_id)
    has_bookings = (
        db.query(Booking.id).filter(Booking.event_id == event_id).first() is not None
    )
    if has_bookings:
        raise ConflictError(
            "Cannot delete event with existing booking records"
        )
    db.delete(event)
    db.commit()


def add_seats(db: Session, event_id: int, payload: AddSeatsRequest) -> Event:
    """Add seats to both total_seats and available_seats atomically."""
    event = get_event_or_404(db, event_id)
    event.total_seats += payload.seats
    event.available_seats += payload.seats
    db.commit()
    db.refresh(event)
    return event
