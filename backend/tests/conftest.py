"""Pytest configuration and shared fixtures using an isolated test database."""

import os
from collections.abc import Generator

import bcrypt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.database import Base, get_db
from app.main import app
from app.models import User, UserRole

TEST_DB_PATH = os.path.join(os.path.dirname(__file__), "test_event_tickets.db")
TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL") or f"sqlite:///{TEST_DB_PATH}"

connect_args = {"check_same_thread": False} if TEST_DATABASE_URL.startswith("sqlite") else {}
test_engine = create_engine(TEST_DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)

if TEST_DATABASE_URL.startswith("sqlite"):

    @event.listens_for(test_engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.execute("PRAGMA busy_timeout=5000;")
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.close()


TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def hash_test_password(password: str) -> str:
    """Hash a password with bcrypt for test fixtures."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


@pytest.fixture(autouse=True)
def reset_database() -> Generator[None, None, None]:
    """Create a fresh schema before each test and drop it afterward."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    """Yield a clean SQLAlchemy session for direct DB assertions."""
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the isolated test database."""

    def override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def test_user(db_session: Session) -> User:
    """Create and return a standard USER account in the test database."""
    user = User(
        name="Test User",
        email="user@example.com",
        hashed_password=hash_test_password("UserPass123!"),
        role=UserRole.USER,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def test_admin(db_session: Session) -> User:
    """Create and return an ADMIN account in the test database."""
    admin = User(
        name="Test Admin",
        email="admin@example.com",
        hashed_password=hash_test_password("AdminPass123!"),
        role=UserRole.ADMIN,
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    return admin


@pytest.fixture
def user_headers(client: TestClient, test_user: User) -> dict[str, str]:
    """Log in as test_user and return Authorization headers."""
    response = client.post(
        "/api/auth/login",
        json={"email": test_user.email, "password": "UserPass123!"},
    )
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers(client: TestClient, test_admin: User) -> dict[str, str]:
    """Log in as test_admin and return Authorization headers."""
    response = client.post(
        "/api/auth/login",
        json={"email": test_admin.email, "password": "AdminPass123!"},
    )
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
