# Movie Ticket Booking System (CineBook) — Complete Architecture Guide

This document explains how the console C++ program (`Movie`, `Customer`, `Ticket`) was upgraded into a full-stack web application using **React + Vite + Tailwind CSS**, **Node.js + Express**, and **PostgreSQL**.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
    U["User Browser (React + Vite :5173)"] -->|"/api/* (JSON + JWT)"| API["Express REST API (:5001)"]
    API -->|"Validate (Zod) & Auth (JWT)"| CTRL["Controllers"]
    CTRL --> SVC["Services (Business & Booking Rules)"]
    SVC --> REPO["Repositories (Parameterized SQL)"]
    REPO --> DB[("PostgreSQL / Dev PGlite")]
    JOB["seatLockCleanup Job (every 30s)"] -->|"Release expired LOCKED seats"| DB
```

### Three-Layer Stack
1. **Frontend (`client/`)**: React 19, Vite, React Router, Tailwind CSS v4.
2. **Backend (`server/`)**: Node.js + Express REST API structured as `Routes → Middleware → Controllers → Services → Repositories`.
3. **Database (`database/`)**: PostgreSQL (`schema.sql`, `seed.sql`) with transactional row locking (`FOR UPDATE`), unique constraints, and partial unique indexes. (In local development, `pool.js` falls back to embedded `@electric-sql/pglite` when no local PostgreSQL server is running.)

---

## 2. C++ Console Program → Web App Mapping

| C++ Console Concept | Web / Database Equivalent | Implementation Location |
|---|---|---|
| `class Movie` (`title`, `totalSeats`, `price`) | `movies` + `shows` + `theatres` + `screens` tables | `database/schema.sql` |
| `vector<bool> seatAvailable` | `seats` table (1 row per seat per show; `AVAILABLE`, `LOCKED`, `BOOKED`) | `database/schema.sql`, `seatRepository.js` |
| `class Customer` (`name`, `phone`) | `users` table + `customer_name` / `customer_phone` on `bookings` | `database/schema.sql`, `authService.js` |
| `class Ticket` (`movie`, `customer`, `seats`, `totalAmount`) | `bookings` + `booking_seats` + `payments` tables | `bookingRepository.js`, `TicketCard.jsx` |
| `throw "Invalid seat number!"` | `AppError(400, "Invalid seat number!")` (HTTP `400 Bad Request`) | `bookingService.js`, `errorHandler.js` |
| `throw "Seat is already booked!"` | `AppError(409, "Seat is already booked!")` (HTTP `409 Conflict`) | `bookingService.js`, `errorHandler.js` |
| Menu options 1–4 | REST API endpoints + React pages (`Home`, `Seat Map`, `Checkout`, `My Bookings`, `Admin`) | `client/src/pages/`, `server/src/routes/` |

---

## 3. Database Schema (9 Tables)

Defined in `database/schema.sql`:

1. **`users`**: `id`, `name`, `phone`, `email` (`UNIQUE`), `password_hash`, `role` (`'customer' | 'admin'`), `created_at`.
2. **`movies`**: `id`, `title`, `description`, `poster_url`, `duration_minutes`, `language`, `genre`, `total_seats`, `price`, `created_at`, `updated_at`.
3. **`theatres`**: `id`, `name`, `city`, `address`, `created_at`.
4. **`screens`**: `id`, `theatre_id` (FK → `theatres`), `name`, `total_seats`, `UNIQUE (theatre_id, name)`.
5. **`shows`**: `id`, `movie_id` (FK → `movies`), `screen_id` (FK → `screens`), `show_time`, `price`, `created_at`, `UNIQUE (screen_id, show_time)`.
6. **`seats`**: `id`, `show_id` (FK → `shows`), `seat_number`, `seat_label`, `status` (`AVAILABLE | LOCKED | BOOKED`), `locked_by_user_id`, `lock_token`, `locked_until`, **`CONSTRAINT uq_show_seat_number UNIQUE (show_id, seat_number)`**.
7. **`bookings`**: `id`, `booking_reference` (`UNIQUE`), `user_id` (FK → `users`), `show_id` (FK → `shows`), `customer_name`, `customer_phone`, `total_seats`, `total_amount`, `status` (`PENDING | CONFIRMED | CANCELLED`), `created_at`, `cancelled_at`.
8. **`booking_seats`**: `id`, `booking_id` (FK → `bookings`), `seat_id` (FK → `seats`), `show_id` (FK → `shows`), `seat_number`, `price_at_booking`, `is_active`, plus partial unique index **`uq_active_booking_seat` on `(show_id, seat_number) WHERE is_active = TRUE`**.
9. **`payments`**: `id`, `booking_id` (FK → `bookings`), `amount`, `payment_method`, `transaction_ref` (`UNIQUE`), `status` (`PENDING | SUCCESS | FAILED | REFUNDED`), `paid_at`.

### Seeded Data (`database/seed.sql`)
- **Movies**:
  - `F1: The Movie` — `26` seats at `₹150.00`
  - `Avengers: DoomsDay` — `38` seats at `₹250.00`
  - `The Odyssey` — `30` seats at `₹200.00`
- **Demo Accounts**:
  - Admin: `admin@cinebook.com` / `Admin@123`
  - Customer: `user@cinebook.com` / `User@123`

---

## 4. Transactional Booking & Double-Booking Prevention

```mermaid
sequenceDiagram
    participant C as React Client
    participant API as Express / bookingService
    participant DB as PostgreSQL

    C->>API: POST /api/shows/:id/lock-seats { seatNumbers }
    API->>DB: BEGIN + releaseExpiredLocks + SELECT ... FOR UPDATE
    alt Invalid seat number
        API-->>C: 400 Bad Request ("Invalid seat number!")
    else Already BOOKED or locked by another user
        API-->>C: 409 Conflict ("Seat is already booked!")
    else All AVAILABLE
        API->>DB: UPDATE seats SET status='LOCKED', locked_until=NOW()+5m + COMMIT
        API-->>C: 200 OK { lockToken, lockedUntil, estimatedTotal }
    end

    C->>API: POST /api/bookings { showId, seatNumbers, customerName, customerPhone, lockToken }
    API->>DB: BEGIN + SELECT ... FOR UPDATE (ordered by seat_number)
    API->>API: Verify availability/lockToken & compute totalAmount = seats * show.price
    API->>DB: Mark seats BOOKED + INSERT bookings, booking_seats, payments + COMMIT
    API-->>C: 201 Created (Ticket JSON)
```

### Key Safeguards
- **Row-Level Locking (`FOR UPDATE`)**: Queries sort by `seat_number ASC` to prevent deadlocks across concurrent requests.
- **Database Unique Safeguards**: `uq_show_seat_number` on `seats` and `uq_active_booking_seat` on `booking_seats (show_id, seat_number) WHERE is_active = TRUE`.
- **Server-Side Pricing**: `totalAmount` is always computed on the server from `seatRows.length * Number(show.price)`.
- **Automatic Lock Expiry Cleanup**: `server/src/jobs/seatLockCleanup.js` runs every 30 seconds to release expired `LOCKED` seats, and `showService` / `bookingService` also release expired locks on demand.

---

## 5. REST API Reference

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server & database connectivity check |
| `POST` | `/api/auth/register` | Public | Create customer account (`bcryptjs` + JWT) |
| `POST` | `/api/auth/login` | Public | Sign in and obtain JWT |
| `GET` | `/api/auth/me` | JWT | Get current authenticated user |
| `GET` | `/api/movies` | Public | List all movies and show counts |
| `GET` | `/api/movies/:id` | Public | Movie details + upcoming shows |
| `GET` | `/api/movies/:id/shows` | Public | Showtimes and live seat counts |
| `GET` | `/api/shows/:id/seats` | Public | Seat map (`AVAILABLE` / `LOCKED` / `BOOKED`) |
| `POST` | `/api/shows/:id/lock-seats` | Optional JWT | Lock selected seats for 5 minutes |
| `POST` | `/api/bookings` | Optional JWT | Confirm booking inside DB transaction |
| `GET` | `/api/bookings/me` | Optional JWT | List user bookings (or `?phone=...`) |
| `GET` | `/api/bookings/:id` | Optional JWT | Get booking ticket details |
| `DELETE` | `/api/bookings/:id` | Optional JWT | Cancel booking, release seats, refund payment |
| `POST/PUT/DELETE` | `/api/movies`, `/api/movies/:id` | Admin JWT | Admin movie CRUD |
| `POST/DELETE` | `/api/shows`, `/api/shows/:id` | Admin JWT | Admin show scheduling (auto-generates seats) |
| `GET` | `/api/admin/screens`, `/api/admin/bookings` | Admin JWT | Screen list & all bookings |

---

## 6. Frontend Pages (`client/src/pages/`)

- **`HomePage.jsx` (`/`)**: Movie catalog cards with posters, genre, duration, seat count, and ticket price.
- **`MovieDetailsPage.jsx` (`/movies/:id`)**: Movie synopsis and available showtimes with live available-seat counts.
- **`SeatSelectionPage.jsx` (`/shows/:id/seats`)**: Interactive color-coded seat map (`AVAILABLE`, `SELECTED`, `LOCKED`, `BOOKED`), legend, and **Lock Seats & Checkout**.
- **`CheckoutPage.jsx` (`/checkout`)**: Live 5-minute countdown timer (`useCountdown`), customer name/phone inputs, mock payment selector, and booking confirmation.
- **`BookingConfirmationPage.jsx` (`/confirmation/:id`)**: Ticket summary card (`TicketCard`) with print option.
- **`MyBookingsPage.jsx` (`/my-bookings`)**: Ticket history and cancellation for signed-in users or guest phone lookup.
- **`LoginRegisterPage.jsx` (`/login`)**: Tabbed Login/Register UI.
- **`AdminDashboardPage.jsx` (`/admin`)**: Movies CRUD, schedule shows, and view all bookings.

---

## 7. Folder Structure & Deployment

```text
movie-booking/
├── .gitignore
├── ARCHITECTURE.md            # This architecture guide
├── ARCHITECTURE_SLIDES.html   # Interactive browser slide presentation
├── README.md                  # Setup & run commands
├── render.yaml                # Render Blueprint (DB + Express API + React Static Site)
├── database/
│   ├── schema.sql             # 9 tables, constraints, indexes
│   └── seed.sql               # 3 movies, theatre/screens/shows/seats, demo users
├── server/
│   ├── src/
│   │   ├── config/env.js
│   │   ├── db/{pool.js,initDb.js}
│   │   ├── jobs/seatLockCleanup.js
│   │   ├── middleware/{auth.js,validate.js,errorHandler.js}
│   │   ├── repositories/
│   │   ├── services/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── app.js
│   │   └── server.js
│   └── tests/{authService.test.js,bookingService.test.js,integration.test.js}
└── client/
    ├── vite.config.js
    └── src/{api,components,context,hooks,pages}
```

### Deployment (Render + GitHub)
- Push to GitHub (`.gitignore` excludes `node_modules/`, `dist/`, `.env`, `.pglite-data/`).
- Deploy using `render.yaml` (**New → Blueprint** in Render) which provisions PostgreSQL (`movie-booking-db`), the Node/Express API (`movie-booking-api`), and the Vite static frontend (`movie-booking-client`).
