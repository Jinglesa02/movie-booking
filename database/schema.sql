-- ============================================================================
-- Movie Ticket Booking System - PostgreSQL Schema (Phase 1)
-- Maps C++ console classes (Movie, Customer, Ticket) into relational tables:
--   users, movies, theatres, screens, shows, seats, bookings, booking_seats, payments
-- ============================================================================

-- Reset tables in reverse dependency order for clean re-initialization
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS booking_seats CASCADE;
DROP TABLE IF EXISTS bookings CASCADE;
DROP TABLE IF EXISTS seats CASCADE;
DROP TABLE IF EXISTS shows CASCADE;
DROP TABLE IF EXISTS screens CASCADE;
DROP TABLE IF EXISTS theatres CASCADE;
DROP TABLE IF EXISTS movies CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 1. Users (upgrade of C++ Customer class + authentication)
CREATE TABLE users (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(120) NOT NULL,
    phone           VARCHAR(20) NOT NULL,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(20) NOT NULL DEFAULT 'customer'
                    CHECK (role IN ('customer', 'admin')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Movies (upgrade of C++ Movie class metadata: title, totalSeats, price)
CREATE TABLE movies (
    id                SERIAL PRIMARY KEY,
    title             VARCHAR(255) NOT NULL,
    description       TEXT,
    poster_url        TEXT,
    duration_minutes  INTEGER NOT NULL DEFAULT 120 CHECK (duration_minutes > 0),
    language          VARCHAR(50) NOT NULL DEFAULT 'English',
    genre             VARCHAR(100) NOT NULL DEFAULT 'Action',
    total_seats       INTEGER NOT NULL CHECK (total_seats > 0),
    price             NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Theatres
CREATE TABLE theatres (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    city        VARCHAR(100) NOT NULL,
    address     TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Screens inside each theatre
CREATE TABLE screens (
    id           SERIAL PRIMARY KEY,
    theatre_id   INTEGER NOT NULL REFERENCES theatres(id) ON DELETE CASCADE,
    name         VARCHAR(100) NOT NULL,
    total_seats  INTEGER NOT NULL CHECK (total_seats > 0),
    CONSTRAINT uq_theatre_screen UNIQUE (theatre_id, name)
);

-- 5. Shows (a specific screening = movie + screen + show_time)
CREATE TABLE shows (
    id          SERIAL PRIMARY KEY,
    movie_id    INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
    screen_id   INTEGER NOT NULL REFERENCES screens(id) ON DELETE CASCADE,
    show_time   TIMESTAMPTZ NOT NULL,
    price       NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_screen_show_time UNIQUE (screen_id, show_time)
);

-- 6. Seats (upgrade of C++ vector<bool> seatAvailable -> per-show seat rows)
CREATE TABLE seats (
    id                  SERIAL PRIMARY KEY,
    show_id             INTEGER NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
    seat_number         INTEGER NOT NULL CHECK (seat_number > 0),
    seat_label          VARCHAR(10) NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE'
                        CHECK (status IN ('AVAILABLE', 'LOCKED', 'BOOKED')),
    locked_by_user_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
    lock_token          VARCHAR(64),
    locked_until        TIMESTAMPTZ,
    CONSTRAINT uq_show_seat_number UNIQUE (show_id, seat_number),
    CONSTRAINT uq_show_seat_label UNIQUE (show_id, seat_label)
);

-- 7. Bookings (upgrade of C++ Ticket class)
CREATE TABLE bookings (
    id                 SERIAL PRIMARY KEY,
    booking_reference  VARCHAR(32) NOT NULL UNIQUE,
    user_id            INTEGER REFERENCES users(id) ON DELETE SET NULL,
    show_id            INTEGER NOT NULL REFERENCES shows(id) ON DELETE RESTRICT,
    customer_name      VARCHAR(120) NOT NULL,
    customer_phone     VARCHAR(20) NOT NULL,
    total_seats        INTEGER NOT NULL CHECK (total_seats > 0),
    total_amount       NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
    status             VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED'
                       CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED')),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at       TIMESTAMPTZ
);

-- 8. Booking Seats (join table linking a booking/ticket to its reserved seats)
CREATE TABLE booking_seats (
    id                SERIAL PRIMARY KEY,
    booking_id        INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    seat_id           INTEGER NOT NULL REFERENCES seats(id) ON DELETE RESTRICT,
    show_id           INTEGER NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
    seat_number       INTEGER NOT NULL CHECK (seat_number > 0),
    price_at_booking  NUMERIC(10, 2) NOT NULL CHECK (price_at_booking >= 0),
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_booking_seat UNIQUE (booking_id, seat_id)
);

-- 9. Payments
CREATE TABLE payments (
    id               SERIAL PRIMARY KEY,
    booking_id       INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    amount           NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    payment_method   VARCHAR(50) NOT NULL DEFAULT 'MOCK_CARD',
    transaction_ref  VARCHAR(64) NOT NULL UNIQUE,
    status           VARCHAR(20) NOT NULL DEFAULT 'SUCCESS'
                     CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED')),
    paid_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Indexes & Double-Booking Safeguards
-- ============================================================================

-- Prevents two active bookings from ever claiming the same seat in the same show
CREATE UNIQUE INDEX uq_active_booking_seat
    ON booking_seats (show_id, seat_number)
    WHERE is_active = TRUE;

CREATE INDEX idx_shows_movie_id ON shows (movie_id);
CREATE INDEX idx_shows_show_time ON shows (show_time);
CREATE INDEX idx_seats_show_status ON seats (show_id, status);
CREATE INDEX idx_seats_locked_until ON seats (locked_until) WHERE status = 'LOCKED';
CREATE INDEX idx_bookings_user_id ON bookings (user_id);
CREATE INDEX idx_bookings_show_id ON bookings (show_id);
CREATE INDEX idx_payments_booking_id ON payments (booking_id);
