"""CLI seed script to create an initial ADMIN account safely."""

import argparse
import os
import sys

from app.database import SessionLocal
from app.models import User, UserRole
from app.services.auth_service import hash_password


def create_admin(name: str, email: str, password: str) -> None:
    """Create an admin user if one with the given email does not already exist."""
    normalized_email = email.lower().strip()
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.email == normalized_email).first()
        if existing is not None:
            print(f"User with email '{normalized_email}' already exists (role={existing.role.value}).")
            return

        admin = User(
            name=name.strip(),
            email=normalized_email,
            hashed_password=hash_password(password),
            role=UserRole.ADMIN,
        )
        db.add(admin)
        db.commit()
        print(f"Created ADMIN account for '{normalized_email}'.")
    finally:
        db.close()


def main() -> None:
    """Parse CLI arguments or environment variables and seed the admin account."""
    parser = argparse.ArgumentParser(description="Create an initial ADMIN account.")
    parser.add_argument("--name", default=os.getenv("ADMIN_NAME", "System Admin"))
    parser.add_argument("--email", default=os.getenv("ADMIN_EMAIL"))
    parser.add_argument("--password", default=os.getenv("ADMIN_PASSWORD"))
    args = parser.parse_args()

    if not args.email or not args.password:
        print(
            "Error: Admin email and password must be provided via --email/--password "
            "or ADMIN_EMAIL/ADMIN_PASSWORD environment variables.",
            file=sys.stderr,
        )
        sys.exit(1)

    create_admin(args.name, args.email, args.password)


if __name__ == "__main__":
    main()
