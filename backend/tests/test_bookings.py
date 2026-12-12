"""TDD tests for ticket booking, cancellation, business rules, and concurrency."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Booking, BookingStatus, Event, User, UserRole
from tests.conftest import hash_test_password


def _create_event(
    db: Session,
    *,
    event_code: str = "BOOK-1",
    days_offset: int = 10,
    ticket_price: str = "49.50",
    total_seats: int = 20,
    available_seats: int = 20,
) -> Event:
    event = Event(
        event_code=event_code,
        name="Booking Test Event",
        description="Event for booking tests",
        venue="Main Hall",
        category="Music",
        event_date=datetime.now(timezone.utc) + timedelta(days=days_offset),
        ticket_price=Decimal(ticket_price),
        total_seats=total_seats,
        available_seats=available_seats,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


class TestTicketBooking:
    """Tests for POST /api/events/{id}/book."""

    def test_successful_booking_and_seat_deduction(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        event = _create_event(db_session, ticket_price="25.50", total_seats=10, available_seats=10)
        response = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 3},
            headers=user_headers,
        )
        assert response.status_code == 201
        data = response.json()
        assert data["tickets"] == 3
        assert Decimal(str(data["total_price"])) == Decimal("76.50")
        assert data["status"] == "CONFIRMED"
        assert data["event"]["id"] == event.id

        db_session.expire_all()
        updated_event = db_session.query(Event).filter(Event.id == event.id).first()
        assert updated_event is not None
        assert updated_event.available_seats == 7

    def test_booking_price_remains_unchanged_when_event_price_changes(
        self,
        client: TestClient,
        user_headers: dict[str, str],
        admin_headers: dict[str, str],
        db_session: Session,
    ):
        event = _create_event(db_session, ticket_price="40.00", total_seats=10, available_seats=10)
        book_res = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 2},
            headers=user_headers,
        )
        assert book_res.status_code == 201
        assert Decimal(str(book_res.json()["total_price"])) == Decimal("80.00")

        # Admin updates event ticket price
        update_res = client.put(
            f"/api/events/{event.id}",
            json={"ticket_price": "100.00"},
            headers=admin_headers,
        )
        assert update_res.status_code == 200

        # User's booking history still shows original total_price
        history_res = client.get("/api/bookings/me", headers=user_headers)
        assert history_res.status_code == 200
        assert Decimal(str(history_res.json()[0]["total_price"])) == Decimal("80.00")

    def test_booking_zero_tickets_rejected(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        event = _create_event(db_session, total_seats=10, available_seats=10)
        response = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 0},
            headers=user_headers,
        )
        assert response.status_code == 422

        db_session.expire_all()
        assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 10

    def test_booking_negative_tickets_rejected(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        event = _create_event(db_session, total_seats=10, available_seats=10)
        response = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": -2},
            headers=user_headers,
        )
        assert response.status_code == 422

        db_session.expire_all()
        assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 10

    def test_booking_insufficient_seats_rejected_and_seats_unchanged(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        event = _create_event(db_session, total_seats=10, available_seats=3)
        response = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 5},
            headers=user_headers,
        )
        assert response.status_code == 409

        db_session.expire_all()
        assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 3

    def test_booking_past_event_rejected(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        event = _create_event(db_session, days_offset=-1, total_seats=10, available_seats=10)
        response = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 1},
            headers=user_headers,
        )
        assert response.status_code == 400

    def test_booking_non_existing_event_returns_404(
        self, client: TestClient, user_headers: dict[str, str]
    ):
        response = client.post(
            "/api/events/99999/book",
            json={"tickets": 1},
            headers=user_headers,
        )
        assert response.status_code == 404


class TestBookingHistoryAndCancellation:
    """Tests for GET /api/bookings/me and POST /api/bookings/{id}/cancel."""

    def test_user_can_view_own_bookings(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        event = _create_event(db_session, ticket_price="30.00")
        client.post(f"/api/events/{event.id}/book", json={"tickets": 2}, headers=user_headers)

        response = client.get("/api/bookings/me", headers=user_headers)
        assert response.status_code == 200
        bookings = response.json()
        assert len(bookings) == 1
        assert bookings[0]["tickets"] == 2
        assert Decimal(str(bookings[0]["total_price"])) == Decimal("60.00")
        assert bookings[0]["event"]["name"] == event.name

    def test_user_cannot_cancel_another_users_booking(
        self,
        client: TestClient,
        user_headers: dict[str, str],
        db_session: Session,
    ):
        other_user = User(
            name="Other User",
            email="other@example.com",
            hashed_password=hash_test_password("OtherPass123!"),
            role=UserRole.USER,
        )
        db_session.add(other_user)
        db_session.commit()
        db_session.refresh(other_user)

        event = _create_event(db_session, total_seats=10, available_seats=8)
        booking = Booking(
            user_id=other_user.id,
            event_id=event.id,
            tickets=2,
            total_price=Decimal("99.00"),
            status=BookingStatus.CONFIRMED,
        )
        db_session.add(booking)
        db_session.commit()
        db_session.refresh(booking)

        response = client.post(f"/api/bookings/{booking.id}/cancel", headers=user_headers)
        assert response.status_code == 403

    def test_successful_cancellation_restores_seats_once(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        event = _create_event(db_session, total_seats=10, available_seats=10)
        book_res = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 4},
            headers=user_headers,
        )
        booking_id = book_res.json()["id"]

        cancel_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
        assert cancel_res.status_code == 200
        assert cancel_res.json()["status"] == "CANCELLED"

        db_session.expire_all()
        assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 10

        # Duplicate cancellation is rejected and does not double-restore seats
        dup_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
        assert dup_res.status_code == 409
        db_session.expire_all()
        assert db_session.query(Event).filter(Event.id == event.id).first().available_seats == 10

    def test_cancellation_after_event_starts_is_rejected(
        self,
        client: TestClient,
        user_headers: dict[str, str],
        test_user: User,
        db_session: Session,
    ):
        event = _create_event(db_session, days_offset=-1, total_seats=10, available_seats=8)
        booking = Booking(
            user_id=test_user.id,
            event_id=event.id,
            tickets=2,
            total_price=Decimal("99.00"),
            status=BookingStatus.CONFIRMED,
        )
        db_session.add(booking)
        db_session.commit()
        db_session.refresh(booking)

        response = client.post(f"/api/bookings/{booking.id}/cancel", headers=user_headers)
        assert response.status_code == 400


class TestConcurrentBooking:
    """Tests verifying atomic seat deduction under concurrent booking requests."""

    def test_concurrent_bookings_never_overbook_or_go_negative(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        event = _create_event(db_session, event_code="CONC-1", total_seats=4, available_seats=4)

        def attempt_book(_idx: int) -> int:
            res = client.post(
                f"/api/events/{event.id}/book",
                json={"tickets": 2},
                headers=user_headers,
            )
            return res.status_code

        with ThreadPoolExecutor(max_workers=5) as executor:
            statuses = list(executor.map(attempt_book, range(5)))

        success_count = sum(1 for s in statuses if s == 201)
        assert success_count == 2
        assert sum(1 for s in statuses if s == 409) == 3

        db_session.expire_all()
        refreshed = db_session.query(Event).filter(Event.id == event.id).first()
        assert refreshed is not None
        assert refreshed.available_seats == 0
        assert refreshed.available_seats >= 0
