# EventPass — Event Ticket Booking System

A full-stack Event Ticket Booking System built with **FastAPI**, **SQLAlchemy**, **PostgreSQL**, **Alembic**, **React**, **Vite**, and **Tailwind CSS**.

---

## 1. Project Overview

EventPass enables users to discover upcoming events, search and filter by multiple criteria, book tickets with atomic seat reservation, view booking history, and cancel eligible reservations. Administrators can create, update, delete, and expand seat capacity for events through a dedicated dashboard.

---

## 2. Features

### User Capabilities
- Secure registration and JWT-based login.
- Browse upcoming events (past events automatically excluded).
- Search and filter events by name, venue, category, date range, and price range.
- Book tickets with real-time total price calculation and atomic seat deduction.
- View personal booking history with locked-in booking prices.
- Cancel eligible upcoming bookings (with confirmation dialog) and restore seats atomically.

### Admin Capabilities
- Role-protected Admin Dashboard (`ADMIN` role required on both backend and frontend).
- View total and upcoming event counts.
- Create events with unique event codes.
- Update event details and pricing (existing bookings retain their original price).
- Add additional seats to existing events (`total_seats` and `available_seats` updated together).
- Delete events that have no existing booking records.

---

## 3. Technology Stack

### Backend
- **Python 3.15** & **FastAPI**
- **SQLAlchemy 2.0 ORM** & **Alembic** migrations
- **PostgreSQL** (via `pg8000` driver)
- **PyJWT** for JWT authentication & **bcrypt** for password hashing
- **Pydantic v2** & **pydantic-settings** for validation and configuration
- **Pytest** & **HTTPX** for Test-Driven Development (TDD)

### Frontend
- **React 18** & **Vite**
- **Tailwind CSS**
- **React Router DOM**
- **Axios** with request/response interceptors
- **React Context API** for authentication state

---

## 4. Project Architecture

```text
Even_Ticket_System/
├── docker-compose.yml              # PostgreSQL 16 service
├── backend/
│   ├── alembic/                    # Database migrations
│   ├── alembic.ini
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── .env.example
│   ├── app/
│   │   ├── config.py               # Environment configuration
│   │   ├── database.py             # SQLAlchemy engine & session management
│   │   ├── exceptions.py           # Centralized HTTP error handlers
│   │   ├── main.py                 # FastAPI app, CORS, routers
│   │   ├── seed.py                 # CLI script to seed initial ADMIN user
│   │   ├── dependencies/auth.py    # JWT & role dependencies (get_current_user, require_admin)
│   │   ├── models/                 # User, Event, Booking ORM models
│   │   ├── schemas/                # Pydantic request/response schemas
│   │   ├── services/               # Business logic (auth, events, bookings)
│   │   └── routers/                # Thin API route handlers
│   └── tests/                      # Pytest TDD test suite
└── frontend/
    ├── .env.example
    ├── package.json
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── components/             # Navbar, EventCard, SearchBar, CategoryFilter, etc.
        ├── context/AuthContext.jsx # Auth state & session persistence
        ├── pages/                  # Login, Register, Events, EventBooking, MyBookings, AdminDashboard
        ├── services/               # Axios API clients
        └── utils/formatters.js     # Currency, date, and API error formatters
```

---

## 5. Database Design

Three primary relational tables with `Numeric` monetary columns and database-level check constraints:

1. **`users`**
   - `id` (PK), `name`, `email` (unique, indexed), `hashed_password`, `role` (`ADMIN` | `USER`), `created_at`
2. **`events`**
   - `id` (PK), `event_code` (unique, indexed), `name`, `description`, `venue`, `category`, `event_date`, `ticket_price` (`Numeric(10, 2)`), `total_seats`, `available_seats`, `created_at`, `updated_at`
   - Constraints: `total_seats >= 0`, `available_seats >= 0`, `available_seats <= total_seats`, `ticket_price >= 0`
3. **`bookings`**
   - `id` (PK), `user_id` (FK -> `users.id`), `event_id` (FK -> `events.id`), `tickets`, `total_price` (`Numeric(12, 2)`), `booking_date`, `status` (`CONFIRMED` | `CANCELLED`)
   - Constraints: `tickets >= 1`, `total_price >= 0`

---

## 6. API Endpoints

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new `USER` account (returns `409` on duplicate email; ignores any client-supplied role).
- `POST /api/auth/login` — Authenticate and receive a JWT access token.
- `GET /api/auth/me` — Return the authenticated user's profile.

### Events (`/api/events`)
- `GET /api/events` — List upcoming events (requires authentication; supports `?include_past=true` for admins).
- `GET /api/events/search` — Filter upcoming events by `name`, `venue`, `category`, `start_date`, `end_date`, `min_price`, and `max_price`.
- `GET /api/events/{id}` — Retrieve details for a single event.
- `POST /api/events` — Create an event (**Admin only**).
- `PUT /api/events/{id}` — Update an event (**Admin only**).
- `DELETE /api/events/{id}` — Delete an event without existing bookings (**Admin only**).
- `POST /api/events/{id}/add-seats` — Add seats to `total_seats` and `available_seats` (**Admin only**).

### Bookings
- `POST /api/events/{id}/book` — Atomically book tickets (`with_for_update()` + conditional `UPDATE`).
- `GET /api/bookings/me` — Retrieve the authenticated user's bookings with embedded event details.
- `POST /api/bookings/{id}/cancel` — Cancel an eligible booking before the event starts and restore seats once.

---

## 7. Installation Instructions

Clone the repository and configure both backend and frontend environments as described below.

---

## 8. Backend Setup

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Run database migrations and start the API server:

```bash
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Interactive API docs are available at `http://localhost:8000/docs`.

---

## 9. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The React app runs at `http://localhost:5173`.

---

## 10. Database Configuration

Start PostgreSQL using Docker Compose (or connect to an existing PostgreSQL instance):

```bash
docker compose up -d
```

Update `backend/.env` with your PostgreSQL credentials:

```env
DATABASE_URL=postgresql+pg8000://postgres:postgres@localhost:5432/event_ticket_db
TEST_DATABASE_URL=postgresql+pg8000://postgres:postgres@localhost:5432/event_ticket_test_db
SECRET_KEY=replace-with-a-long-random-secret-key
ACCESS_TOKEN_EXPIRE_MINUTES=60
FRONTEND_URL=http://localhost:5173
```

---

## 11. How to Create an Admin Account

Public registration (`POST /api/auth/register`) always assigns the `USER` role. Create the initial `ADMIN` account using the CLI seed script from `backend/`:

```bash
python -m app.seed --name "System Admin" --email "admin@example.com" --password "StrongAdminPassword123!"
```

You can also pass `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` as environment variables.

---

## 12. How to Run Automated Tests

Run the backend Pytest suite from `backend/`:

```bash
.\venv\Scripts\python.exe -m pytest
```

By default, `tests/conftest.py` uses an isolated test database (`TEST_DATABASE_URL` if set, or an isolated SQLite test database `tests/test_event_tickets.db` created and torn down per test).

---

## 13. Test Results

Full backend test suite run (`pytest`):

- **Total tests:** 31 passed, 0 failed
- **Suites covered:**
  - `tests/test_auth.py` (10 passed): registration, duplicate email `409`, role escalation prevention, login, invalid password `401`, missing/invalid JWT `401`, admin authorization `403`/`200`.
  - `tests/test_events.py` (9 passed): admin event creation, non-admin `403`, duplicate `event_code` `409`, upcoming event filtering, search by name/category/venue/date range/price range, update, delete without bookings, delete with bookings `409`, add seats.
  - `tests/test_bookings.py` (12 passed): booking & seat deduction, price immutability after event price update, zero/negative ticket `422`, insufficient seats `409`, past event `400`, non-existent event `404`, booking history, cross-user cancel `403`, cancellation & duplicate cancel `409`, past-event cancel `400`, concurrent multi-threaded booking overbooking prevention.
- **Frontend production build (`npm run build`):** Built cleanly via Vite (`120 modules transformed`).

---

## 14. Screenshots

Start both the backend (`uvicorn app.main:app --reload`) and frontend (`npm run dev`), then add screenshots of the following views here:
- Login & Registration pages
- Upcoming Events Dashboard with Search & Category Filters
- Event Booking & Confirmation view
- My Bookings with Cancel Confirmation Dialog
- Admin Dashboard & Event Management modal

---

## 15. My AI Usage

- **AI Tools Used:** Antigravity (powered by Gemini) for architecture planning, TDD test scaffolding, backend/frontend implementation, and documentation.
- **How AI Helped:**
  - Structured the layered FastAPI backend (`models`, `schemas`, `services`, `routers`, `dependencies`, centralized `exceptions.py`) and Alembic initial migration.
  - Followed Red-Green-Refactor TDD by writing failing Pytest suites first for auth, events, and bookings (including a `ThreadPoolExecutor` concurrency test) before implementing service logic.
  - Scaffolded the React + Vite + Tailwind CSS SPA with reusable components (`Navbar`, `EventCard`, `SearchBar`, `CategoryFilter`, `BookingCard`, `BookingModal`, `ConfirmationDialog`, `ProtectedRoute`, `AdminRoute`).
- **Manual Review & Verification:**
  - Verified Python 3.15 compatibility (switched from `psycopg[binary]` to pure-Python `pg8000` when `libpq` was absent on Windows).
  - Verified all 31 Pytest test cases pass and the Vite production build completes without errors.
- **Impact on Workflow:** Accelerated boilerplate and test-first iteration while keeping business rules, atomic seat-locking logic, and error handling clean and maintainable.
