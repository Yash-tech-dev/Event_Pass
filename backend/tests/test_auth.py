"""TDD tests for authentication and role-based authorization."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import User, UserRole


class TestRegistration:
    """Tests for POST /api/auth/register."""

    def test_successful_registration(self, client: TestClient, db_session: Session):
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Alice Smith",
                "email": "alice@example.com",
                "password": "StrongPassword123!",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Alice Smith"
        assert data["email"] == "alice@example.com"
        assert data["role"] == "USER"
        assert "id" in data
        assert "password" not in data
        assert "hashed_password" not in data

        stored = db_session.query(User).filter(User.email == "alice@example.com").first()
        assert stored is not None
        assert stored.hashed_password != "StrongPassword123!"

    def test_duplicate_email_registration_returns_409(
        self, client: TestClient, test_user: User
    ):
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Duplicate User",
                "email": test_user.email,
                "password": "AnotherPassword123!",
            },
        )
        assert response.status_code == 409

    def test_public_registration_cannot_create_admin(
        self, client: TestClient, db_session: Session
    ):
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Wannabe Admin",
                "email": "wannabe@example.com",
                "password": "StrongPassword123!",
                "role": "ADMIN",
            },
        )
        assert response.status_code == 201
        assert response.json()["role"] == "USER"
        stored = db_session.query(User).filter(User.email == "wannabe@example.com").first()
        assert stored is not None
        assert stored.role == UserRole.USER


class TestLoginAndTokens:
    """Tests for POST /api/auth/login and JWT validation."""

    def test_successful_login(self, client: TestClient, test_user: User):
        response = client.post(
            "/api/auth/login",
            json={"email": test_user.email, "password": "UserPass123!"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert data["user"]["email"] == test_user.email
        assert data["user"]["role"] == "USER"

    def test_invalid_password_returns_401(self, client: TestClient, test_user: User):
        response = client.post(
            "/api/auth/login",
            json={"email": test_user.email, "password": "WrongPassword!"},
        )
        assert response.status_code == 401

    def test_access_protected_endpoint_without_token_returns_401(self, client: TestClient):
        response = client.get("/api/auth/me")
        assert response.status_code == 401

    def test_invalid_jwt_token_returns_401(self, client: TestClient):
        response = client.get(
            "/api/auth/me",
            headers={"Authorization": "Bearer this.is.not.a.valid.jwt"},
        )
        assert response.status_code == 401

    def test_valid_jwt_token_returns_current_user(
        self, client: TestClient, user_headers: dict[str, str], test_user: User
    ):
        response = client.get("/api/auth/me", headers=user_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == test_user.email
        assert data["role"] == "USER"


class TestAdminAuthorization:
    """Tests for admin role enforcement."""

    def test_normal_user_forbidden_from_admin_check(
        self, client: TestClient, user_headers: dict[str, str]
    ):
        response = client.get("/api/auth/admin-check", headers=user_headers)
        assert response.status_code == 403

    def test_admin_allowed_on_admin_check(
        self, client: TestClient, admin_headers: dict[str, str]
    ):
        response = client.get("/api/auth/admin-check", headers=admin_headers)
        assert response.status_code == 200
        assert response.json()["role"] == "ADMIN"
