"""TDD tests for event management, search, and filtering APIs."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Booking, BookingStatus, Event, User


def _future_iso(days: int = 10) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def _past_iso(days: int = 5) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


def _create_event_in_db(
    db: Session,
    *,
    event_code: str,
    name: str,
    venue: str,
    category: str,
    days_offset: int,
    ticket_price: str = "50.00",
    total_seats: int = 100,
    available_seats: int = 100,
) -> Event:
    event = Event(
        event_code=event_code,
        name=name,
        description=f"Description for {name}",
        venue=venue,
        category=category,
        event_date=datetime.now(timezone.utc) + timedelta(days=days_offset),
        ticket_price=Decimal(ticket_price),
        total_seats=total_seats,
        available_seats=available_seats,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


class TestEventCreation:
    """Tests for POST /api/events."""

    def test_admin_creates_event(
        self, client: TestClient, admin_headers: dict[str, str]
    ):
        payload = {
            "event_code": "TECH-2026",
            "name": "Global Tech Summit",
            "description": "Annual technology conference",
            "venue": "Convention Center",
            "category": "Technology",
            "event_date": _future_iso(14),
            "ticket_price": "149.99",
            "total_seats": 200,
        }
        response = client.post("/api/events", json=payload, headers=admin_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["event_code"] == "TECH-2026"
        assert data["name"] == "Global Tech Summit"
        assert data["total_seats"] == 200
        assert data["available_seats"] == 200
        assert Decimal(str(data["ticket_price"])) == Decimal("149.99")

    def test_normal_user_cannot_create_event(
        self, client: TestClient, user_headers: dict[str, str]
    ):
        payload = {
            "event_code": "USER-EVT",
            "name": "Unauthorized Event",
            "venue": "Hall A",
            "category": "Music",
            "event_date": _future_iso(10),
            "ticket_price": "25.00",
            "total_seats": 50,
        }
        response = client.post("/api/events", json=payload, headers=user_headers)
        assert response.status_code == 403

    def test_duplicate_event_code_rejected(
        self, client: TestClient, admin_headers: dict[str, str], db_session: Session
    ):
        _create_event_in_db(
            db_session,
            event_code="DUP-001",
            name="Existing Event",
            venue="Arena",
            category="Sports",
            days_offset=5,
        )
        payload = {
            "event_code": "DUP-001",
            "name": "New Event",
            "venue": "Stadium",
            "category": "Music",
            "event_date": _future_iso(10),
            "ticket_price": "40.00",
            "total_seats": 100,
        }
        response = client.post("/api/events", json=payload, headers=admin_headers)
        assert response.status_code == 409


class TestEventListingAndSearch:
    """Tests for GET /api/events and GET /api/events/search."""

    def test_retrieve_upcoming_events_excludes_past_events(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        _create_event_in_db(
            db_session,
            event_code="PAST-1",
            name="Past Concert",
            venue="Old Hall",
            category="Music",
            days_offset=-3,
        )
        _create_event_in_db(
            db_session,
            event_code="FUT-1",
            name="Future Concert",
            venue="New Arena",
            category="Music",
            days_offset=5,
        )

        response = client.get("/api/events", headers=user_headers)
        assert response.status_code == 200
        events = response.json()
        assert len(events) == 1
        assert events[0]["event_code"] == "FUT-1"

    def test_search_by_name_category_venue_date_and_price(
        self, client: TestClient, user_headers: dict[str, str], db_session: Session
    ):
        _create_event_in_db(
            db_session,
            event_code="MUS-1",
            name="Indie Rock Night",
            venue="Madison Square",
            category="Music",
            days_offset=5,
            ticket_price="45.00",
        )
        _create_event_in_db(
            db_session,
            event_code="TECH-1",
            name="AI Builders Conf",
            venue="Moscone Center",
            category="Technology",
            days_offset=20,
            ticket_price="199.00",
        )
        _create_event_in_db(
            db_session,
            event_code="ART-1",
            name="Modern Art Expo",
            venue="City Gallery",
            category="Art",
            days_offset=12,
            ticket_price="20.00",
        )

        # Search by name
        res_name = client.get("/api/events/search?name=rock", headers=user_headers)
        assert res_name.status_code == 200
        assert [e["event_code"] for e in res_name.json()] == ["MUS-1"]

        # Search by category
        res_cat = client.get("/api/events/search?category=Technology", headers=user_headers)
        assert res_cat.status_code == 200
        assert [e["event_code"] for e in res_cat.json()] == ["TECH-1"]

        # Search by venue
        res_venue = client.get("/api/events/search?venue=Gallery", headers=user_headers)
        assert res_venue.status_code == 200
        assert [e["event_code"] for e in res_venue.json()] == ["ART-1"]

        # Search using date range
        start = (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()
        end = (datetime.now(timezone.utc) + timedelta(days=15)).isoformat()
        res_date = client.get(
            "/api/events/search",
            params={"start_date": start, "end_date": end},
            headers=user_headers,
        )
        assert res_date.status_code == 200
        assert [e["event_code"] for e in res_date.json()] == ["ART-1"]

        # Search using price range
        res_price = client.get(
            "/api/events/search",
            params={"min_price": "30", "max_price": "100"},
            headers=user_headers,
        )
        assert res_price.status_code == 200
        assert [e["event_code"] for e in res_price.json()] == ["MUS-1"]


class TestEventUpdateDeleteAndSeats:
    """Tests for PUT /api/events/{id}, DELETE /api/events/{id}, POST /api/events/{id}/add-seats."""

    def test_update_event(
        self, client: TestClient, admin_headers: dict[str, str], db_session: Session
    ):
        event = _create_event_in_db(
            db_session,
            event_code="UPD-1",
            name="Original Name",
            venue="Old Venue",
            category="Music",
            days_offset=10,
            ticket_price="30.00",
        )
        response = client.put(
            f"/api/events/{event.id}",
            json={"name": "Updated Name", "ticket_price": "55.00"},
            headers=admin_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Updated Name"
        assert Decimal(str(data["ticket_price"])) == Decimal("55.00")

    def test_delete_event_without_bookings(
        self, client: TestClient, admin_headers: dict[str, str], db_session: Session
    ):
        event = _create_event_in_db(
            db_session,
            event_code="DEL-1",
            name="Deletable Event",
            venue="Hall B",
            category="Art",
            days_offset=8,
        )
        response = client.delete(f"/api/events/{event.id}", headers=admin_headers)
        assert response.status_code == 200
        assert db_session.query(Event).filter(Event.id == event.id).first() is None

    def test_delete_event_with_existing_bookings_rejected(
        self,
        client: TestClient,
        admin_headers: dict[str, str],
        test_user: User,
        db_session: Session,
    ):
        event = _create_event_in_db(
            db_session,
            event_code="NODELETE-1",
            name="Booked Event",
            venue="Arena",
            category="Sports",
            days_offset=8,
        )
        booking = Booking(
            user_id=test_user.id,
            event_id=event.id,
            tickets=2,
            total_price=Decimal("100.00"),
            status=BookingStatus.CONFIRMED,
        )
        db_session.add(booking)
        db_session.commit()

        response = client.delete(f"/api/events/{event.id}", headers=admin_headers)
        assert response.status_code == 409

    def test_add_additional_seats(
        self, client: TestClient, admin_headers: dict[str, str], db_session: Session
    ):
        event = _create_event_in_db(
            db_session,
            event_code="SEATS-1",
            name="Seat Expansion",
            venue="Stadium",
            category="Sports",
            days_offset=12,
            total_seats=100,
            available_seats=25,
        )
        response = client.post(
            f"/api/events/{event.id}/add-seats",
            json={"seats": 50},
            headers=admin_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["total_seats"] == 150
        assert data["available_seats"] == 75
