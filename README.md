# Movie Ticket Booking System

Full-stack web application upgrading a C++ console ticket booking program (`Movie`, `Customer`, `Ticket`) into a modern web app with React, Node.js/Express, and PostgreSQL.

## Live Deployment (Render)

- **Live Web App**: [https://movie-booking-client-me1p.onrender.com](https://movie-booking-client-me1p.onrender.com)
- **Live REST API**: [https://movie-booking-api-7mt4.onrender.com](https://movie-booking-api-7mt4.onrender.com) ([Health Check](https://movie-booking-api-7mt4.onrender.com/api/health))
- **Architecture Guide**: [ARCHITECTURE.md](./ARCHITECTURE.md) | [ARCHITECTURE_SLIDES.html](./ARCHITECTURE_SLIDES.html)

## Folder Structure

```text
movie-booking/
  client/     # React + Vite + Tailwind CSS frontend (Phase 4-5)
  server/     # Node.js + Express REST API (Phase 2-3, 5-6)
  database/   # PostgreSQL schema and seed scripts (Phase 1)
    schema.sql
    seed.sql
  README.md
```

## Build Phases

- [x] **Phase 1**: PostgreSQL schema (`schema.sql`) and seed data (`seed.sql`)
- [x] **Phase 2**: Backend APIs for movies, shows, and seats
- [x] **Phase 3**: Seat locking (5-minute hold) and transactional booking
- [x] **Phase 4**: Frontend pages and interactive seat map
- [x] **Phase 5**: JWT authentication, My Bookings, and Admin Dashboard
- [x] **Phase 6**: Unit & integration tests, error handling polish, and Render deployment blueprint (`render.yaml`)

---

## Phase 1: Database Setup (PostgreSQL)

### Prerequisites

Install PostgreSQL locally if it is not already installed (for example on macOS with Homebrew):

```bash
brew install postgresql@16
brew services start postgresql@16
```

### Initialize & Seed the Database

1. Create the database:
   ```bash
   createdb movie_booking
   ```

2. Run the schema and seed scripts:
   ```bash
   psql -d movie_booking -f database/schema.sql
   psql -d movie_booking -f database/seed.sql
   ```

3. Verify the seeded movies, shows, and seat counts:
   ```bash
   psql -d movie_booking -c "
   SELECT m.id, m.title, m.total_seats, m.price, COUNT(DISTINCT sh.id) AS show_count, COUNT(se.id) AS total_seat_rows
   FROM movies m
   JOIN shows sh ON sh.movie_id = m.id
   JOIN seats se ON se.show_id = sh.id
   GROUP BY m.id, m.title, m.total_seats, m.price
   ORDER BY m.id;
   "
   ```

Expected movies:
- **F1: The Movie** — 26 seats at 150.00 (2 shows = 52 seat rows)
- **Avengers: DoomsDay** — 38 seats at 250.00 (2 shows = 76 seat rows)
- **The Odyssey** — 30 seats at 200.00 (2 shows = 60 seat rows)

## Environment Variables (`server/.env`)

Backend environment variables live in `server/.env` (see `server/.env.example`):
- `PORT=5001`
- `DATABASE_URL=postgresql://localhost:5432/movie_booking`
- `CLIENT_URL=http://localhost:5173`
- `JWT_SECRET=change_me_to_a_long_random_secret`
- `SEAT_LOCK_MINUTES=5`

---

## Phase 2: Backend API (Movies, Shows & Seats)

### Install & Start

```bash
cd server
npm install
npm run dev
```

### Implemented Endpoints

- `GET /api/health` — API + PostgreSQL health check
- `GET /api/movies` — List all movies with show counts
- `GET /api/movies/:id` — Movie details and its upcoming shows
- `GET /api/movies/:id/shows` — Shows for a movie with live seat availability counts
- `GET /api/shows/:id/seats` — Seat map (`AVAILABLE`, `LOCKED`, `BOOKED`) and summary counts for a show

### Test with `curl`

```bash
curl http://localhost:5001/api/health
curl http://localhost:5001/api/movies
curl http://localhost:5001/api/movies/1
curl http://localhost:5001/api/movies/1/shows
curl http://localhost:5001/api/shows/1/seats
```

---

## Phase 3: Seat Locking & Transactional Booking

### Implemented Endpoints & Background Job

- `POST /api/shows/:id/lock-seats` — Holds selected seats for `SEAT_LOCK_MINUTES` (5 minutes) and returns `lockToken`, `lockedUntil`, and `estimatedTotal`.
- `POST /api/bookings` — Runs a single PostgreSQL transaction (`FOR UPDATE` row locking) to re-check seat availability, calculate `total_amount = total_seats * price` on the server, mark seats `BOOKED`, create `bookings`, `booking_seats`, and `payments`, and return the ticket.
- `GET /api/bookings/me?phone=...` — Lists bookings for the customer phone (or authenticated user in Phase 5).
- `GET /api/bookings/:id` — Returns ticket details by booking ID.
- `DELETE /api/bookings/:id` — Cancels a booking inside a transaction, releases seats back to `AVAILABLE`, and marks the payment `REFUNDED`.
- Scheduled job (`src/jobs/seatLockCleanup.js`) — Runs every 30 seconds to release expired seat locks.

### Run Unit Tests

```bash
cd server
npm test
```

### Test with `curl` (requires PostgreSQL initialized & seeded)

```bash
# 1. Lock seats 1 and 2 for show 1
curl -X POST http://localhost:5001/api/shows/1/lock-seats \
  -H "Content-Type: application/json" \
  -d '{"seatNumbers":[1,2]}'

# 2. Confirm booking using the returned lockToken
curl -X POST http://localhost:5001/api/bookings \
  -H "Content-Type: application/json" \
  -d '{"showId":1,"seatNumbers":[1,2],"customerName":"Alex","customerPhone":"9876543210","lockToken":"PASTE_LOCK_TOKEN"}'

# 3. Verify double-booking returns 409 Conflict
curl -X POST http://localhost:5001/api/bookings \
  -H "Content-Type: application/json" \
  -d '{"showId":1,"seatNumbers":[1],"customerName":"Other","customerPhone":"9999999999"}'

# 4. Verify invalid seat number returns 400 Bad Request
curl -X POST http://localhost:5001/api/shows/1/lock-seats \
  -H "Content-Type: application/json" \
  -d '{"seatNumbers":[999]}'
```

---

## Phase 4: React Frontend & Interactive Seat Map

### Install & Run

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` (Vite proxies `/api/*` requests to `http://localhost:5001`).

### Pages Built
- `/` — Home page listing movies with posters, genres, seat counts, and ticket price
- `/movies/:id` — Movie details and upcoming showtimes with live available seat counts
- `/shows/:id/seats` — Interactive color-coded seat map (`AVAILABLE`, `SELECTED`, `LOCKED`, `BOOKED`) with 5-minute seat locking
- `/checkout` — Live hold countdown timer, customer name/phone form, and mock payment checkout
- `/confirmation/:id` — Printable booking ticket confirmation
- `/my-bookings` — Phone-based booking lookup and ticket cancellation

---

## Phase 5: JWT Authentication, My Bookings & Admin Dashboard

### Seeded Demo Accounts (from `database/seed.sql`)
- **Admin**: `admin@cinebook.com` / `Admin@123`
- **Customer**: `user@cinebook.com` / `User@123`

### Auth & Admin Endpoints
- `POST /api/auth/register` — Register a customer account (bcrypt + JWT)
- `POST /api/auth/login` — Authenticate and receive JWT token
- `GET /api/auth/me` — Fetch current user profile (JWT required)
- `POST /api/movies`, `PUT /api/movies/:id`, `DELETE /api/movies/:id` — Admin movie CRUD
- `POST /api/shows`, `DELETE /api/shows/:id` — Admin show scheduling (auto-generates seats)
- `GET /api/admin/screens`, `GET /api/admin/bookings` — Admin screen list and all bookings

### Frontend Routes Added
- `/login` — Tabbed Login / Register page
- `/admin` — Admin Dashboard (Movies CRUD, Schedule Shows, All Bookings table)

---

## Phase 6: Tests, Local Run & Render / GitHub Deployment

### Automated Tests (Unit + Full SQL Integration)

```bash
cd server
npm test
```

### Local Development Fallback

When `NODE_ENV=development`, `server` connects to `DATABASE_URL` (PostgreSQL). If PostgreSQL is not running locally yet, it automatically falls back to embedded PostgreSQL (`@electric-sql/pglite` in `server/.pglite-data`) and applies `database/schema.sql` and `database/seed.sql` so the entire app works immediately at `http://localhost:5173`.

### Deploy to Render (`render.yaml`) & GitHub

1. Push the repository to GitHub (root `.gitignore` excludes `node_modules/`, `dist/`, `.env`, `.pglite-data/`).
2. In Render, choose **New -> Blueprint** and select your GitHub repository (`render.yaml` provisions `movie-booking-db`, `movie-booking-api`, and `movie-booking-client`).
3. Set `CLIENT_URL` on `movie-booking-api` to your Render static site URL, and `VITE_API_BASE_URL` on `movie-booking-client` to `https://<your-api>.onrender.com/api`.
