-- ============================================================================
-- Movie Ticket Booking System - Seed Data (Phase 1)
-- Seeds the 3 sample movies from the C++ console program:
--   1. "F1: The Movie"      -> 26 seats at 150
--   2. "Avengers: DoomsDay" -> 38 seats at 250
--   3. "The Odyssey"        -> 30 seats at 200
-- Plus a sample theatre, screens, upcoming shows, and per-show seat rows.
-- ============================================================================

BEGIN;

-- Clear existing rows and reset serial IDs so seed.sql can be re-run cleanly
TRUNCATE TABLE
    payments,
    booking_seats,
    bookings,
    seats,
    shows,
    screens,
    theatres,
    movies,
    users
RESTART IDENTITY CASCADE;

-- 1. Seed Demo Users (Admin + Customer)
--    Admin:    admin@cinebook.com / Admin@123
--    Customer: user@cinebook.com  / User@123
INSERT INTO users (name, phone, email, password_hash, role)
VALUES
    (
        'CineBook Admin',
        '9999900001',
        'admin@cinebook.com',
        '$2b$10$i7sIsFvV6ZnD/B8kGLFqxOsNsvXiMZmPyl/VOebfNz1Tkr0M9dux6',
        'admin'
    ),
    (
        'Demo Customer',
        '9876543210',
        'user@cinebook.com',
        '$2b$10$Nw6kJuvGT3r6gdYo6/VI3.hNnD9kfA2TW2360fnawBWjhJGXTjIKy',
        'customer'
    );

-- 2. Seed Movies
INSERT INTO movies (title, description, poster_url, duration_minutes, language, genre, total_seats, price)
VALUES
    (
        'F1: The Movie',
        'A veteran Formula One driver comes out of retirement to mentor a rising rookie and compete against the world''s fastest grid.',
        'https://placehold.co/400x600/111827/f97316?text=F1%3A+The+Movie',
        145,
        'English',
        'Action / Sports',
        26,
        150.00
    ),
    (
        'Avengers: DoomsDay',
        'Earth''s Mightiest Heroes reunite across realities to confront Doctor Doom before the multiverse collapses.',
        'https://placehold.co/400x600/0f172a/22c55e?text=Avengers%3A+DoomsDay',
        168,
        'English',
        'Action / Sci-Fi',
        38,
        250.00
    ),
    (
        'The Odyssey',
        'Christopher Nolan''s epic adaptation of Homer''s timeless voyage of Odysseus battling gods, monsters, and fate on his way home.',
        'https://placehold.co/400x600/1e1b4b/eab308?text=The+Odyssey',
        175,
        'English',
        'Adventure / Drama',
        30,
        200.00
    );

-- 2. Seed Theatre
INSERT INTO theatres (name, city, address)
VALUES
    ('Grand Cineplex IMAX', 'Mumbai', '101 Marine Drive, Nariman Point, Mumbai');

-- 3. Seed Screens matching each movie's seat count (26, 38, 30)
INSERT INTO screens (theatre_id, name, total_seats)
SELECT t.id, s.name, s.total_seats
FROM theatres t
CROSS JOIN (
    VALUES
        ('Screen 1 - Classic', 26),
        ('Screen 2 - IMAX', 38),
        ('Screen 3 - Dolby Atmos', 30)
) AS s(name, total_seats)
WHERE t.name = 'Grand Cineplex IMAX';

-- 4. Seed Upcoming Shows (2 showtimes per movie starting tomorrow)
INSERT INTO shows (movie_id, screen_id, show_time, price)
SELECT
    m.id,
    sc.id,
    slot.show_time,
    m.price
FROM movies m
JOIN screens sc ON sc.total_seats = m.total_seats
CROSS JOIN LATERAL (
    VALUES
        (DATE_TRUNC('day', NOW()) + INTERVAL '1 day 14 hours'),
        (DATE_TRUNC('day', NOW()) + INTERVAL '1 day 19 hours')
) AS slot(show_time);

-- 5. Generate Seat Rows (1..total_seats) for Every Seeded Show
--    Labels use 10 seats per row: A1..A10, B1..B10, C1..C10, D1..D8
INSERT INTO seats (show_id, seat_number, seat_label, status)
SELECT
    sh.id AS show_id,
    gs AS seat_number,
    CHR(65 + ((gs - 1) / 10)) || (((gs - 1) % 10) + 1) AS seat_label,
    'AVAILABLE' AS status
FROM shows sh
JOIN screens sc ON sc.id = sh.screen_id
CROSS JOIN LATERAL generate_series(1, sc.total_seats) AS gs
ORDER BY sh.id, gs;

COMMIT;
