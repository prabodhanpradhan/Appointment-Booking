# Appointment Booking (Northline)

A full-stack appointment booking app. Customers pick a service and an open calendar slot, admins accept or cancel bookings, and a super admin controls the working hours, slot length, and lunch break.

## Features

- **Calendar booking** with 1-hour slots (configurable). Slots already booked for a service are shown as *Booked* and cannot be booked again.
- **Working hours and lunch break** set by the super admin (defaults: 10:00–18:00, 60-minute slots, lunch 13:00–14:00).
- **Three roles:**

  | Role | Can do |
  |---|---|
  | `user` | Register, book open slots, view and cancel own bookings |
  | `admin` | View all bookings; accept (confirm), complete, cancel, or delete any booking |
  | `super_admin` | Everything an admin can do, plus change booking settings |

- Accounts for the admin and super admin are created automatically on backend startup from `.env`.

## Tech stack

- **Backend:** Node.js, Express 5, TypeScript (run with `tsx`), PostgreSQL (`pg`), JWT auth, bcrypt
- **Frontend:** React 19, Vite 7, TypeScript
- **Database:** PostgreSQL 17, with Adminer for browsing data
- **Infrastructure:** Docker Compose
- **API testing:** Postman collection in `postman/`

## Project structure

```
.
├── backend/              Express API
│   └── src/
│       ├── modules/      auth, services, appointments, availability, settings
│       ├── middleware/   JWT auth and role checks
│       ├── db/init.ts    Creates tables and seeds data on startup
│       └── utils/        Slot generation and role helpers
├── frontend/             React app
│   └── src/
│       ├── App.tsx       Pages: home, sign in, book, my visits, manage, settings
│       ├── components/   SlotCalendar (week strip + slot grid)
│       └── api.ts        API client
├── postman/              Postman collection and local environment
├── docker-compose.yml    backend, frontend, postgres, adminer
└── .env.example          Template for required environment variables
```

## Getting started

### 1. Create your `.env` file

Copy the template and fill in real values:

```bash
cp .env.example .env
```

Never commit `.env`. It is listed in `.gitignore`.

### 2. Start everything with Docker

```bash
docker compose up -d --build
```

| Service | URL |
|---|---|
| Frontend (booking app) | http://localhost:5173 |
| Backend API | http://localhost:5001 |
| Adminer (database UI) | http://localhost:8080 |

To browse the database in Adminer, use:

- System: `PostgreSQL`
- Server: `postgres`
- Username: `appointment_user`
- Password: `appointment_password` (or your `POSTGRES_PASSWORD`)
- Database: `appointment_booking`

### 3. Sign in

The backend seeds two accounts on startup from `.env`:

| Role | Email (default) | Password (default) |
|---|---|---|
| Super admin | `superadmin@northline.local` | `SuperAdmin@12345` |
| Admin | `admin@northline.local` | `Admin@12345` |

Regular users register themselves from the **Sign in → Register** tab.

**Change these default passwords before deploying anywhere.**

### Running without Docker

Backend (needs a running PostgreSQL and a `DATABASE_URL` that points to it):

```bash
cd backend
npm install
npm run dev        # http://localhost:5000 unless PORT is set
```

Frontend:

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

Set `VITE_API_URL` to the backend URL the frontend should call.

## Environment variables

| Variable | Purpose |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Database credentials used by the postgres container |
| `DATABASE_URL` | Connection string the backend uses (inside Docker, host is `postgres`) |
| `PORT` | Backend port inside the container (default `5000`) |
| `NODE_ENV` | `development` or `production` |
| `JWT_SECRET` | Secret used to sign login tokens. Use a long random string. |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | Seeded super admin account |
| `BOOKING_ADMIN_NAME`, `BOOKING_ADMIN_EMAIL`, `BOOKING_ADMIN_PASSWORD` | Seeded admin account |
| `VITE_API_URL` | Backend URL used by the frontend (default `http://localhost:5001`) |

## API overview

Base URL: `http://localhost:5001/api`. Protected routes need the header `Authorization: Bearer <token>`.

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/health` | Public | API and database status |
| POST | `/auth/register` | Public | Create a `user` account |
| POST | `/auth/login` | Public | Sign in and receive a token |
| GET | `/auth/me` | Signed in | Current user |
| GET | `/services` | Public | List active services |
| GET | `/services/:id` | Public | One service |
| POST | `/services` | See note below | Create a service |
| GET | `/settings` | Public | Working hours, slot length, lunch break |
| PUT | `/settings` | Super admin | Update working hours, slot length, lunch break |
| GET | `/availability?date=YYYY-MM-DD&serviceId=ID` | Public | Slots for a day, each marked `available`, `booked`, or `past` |
| GET | `/appointments` | Signed in | Users see their own bookings; admins see all |
| GET | `/appointments/:id` | Signed in | One booking (users only see their own) |
| POST | `/appointments` | Signed in | Book a slot (must be open and in the future) |
| PATCH | `/appointments/:id/status` | Admin: any status. User: cancel own booking only. | Body: `{ "status": "pending" \| "confirmed" \| "cancelled" \| "completed" }` |
| DELETE | `/appointments/:id` | Booking owner, admin, or super admin | Delete a booking |

> **Note:** `POST /services` currently has no authentication check, so anyone who can reach the API can create a service. Restrict it to admins before exposing the API publicly.

## Booking rules

- Slots run from `open_time` to `close_time` in steps of `slot_minutes`.
- Any slot that overlaps the lunch break is not offered.
- A slot is bookable only if it is in the future and no active (not cancelled) booking exists for the same service at that time.
- Booking a taken slot returns `409 Conflict`.

## Postman

Import `postman/Appointment-Booking-API.postman_collection.json` and `postman/Local.postman_environment.json` into Postman to test the endpoints.
