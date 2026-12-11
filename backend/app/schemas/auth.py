"""Pydantic schemas for authentication and user responses."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models import UserRole


class UserRegisterRequest(BaseModel):
    """Payload for user registration."""

    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class UserLoginRequest(BaseModel):
    """Payload for user login."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    """Public user representation (never exposes password hash)."""

    id: int
    name: str
    email: EmailStr
    role: UserRole
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    """JWT access token response with authenticated user metadata."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse
