import { query } from '../db/pool.js';

const getExecutor = (client) => (client ? client.query.bind(client) : query);

export const bookingRepository = {
  async createBooking(
    { bookingReference, userId = null, showId, customerName, customerPhone, totalSeats, totalAmount },
    client
  ) {
    const { rows } = await client.query(
      `INSERT INTO bookings (
         booking_reference,
         user_id,
         show_id,
         customer_name,
         customer_phone,
         total_seats,
         total_amount,
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'CONFIRMED')
       RETURNING
         id,
         booking_reference,
         user_id,
         show_id,
         customer_name,
         customer_phone,
         total_seats,
         total_amount::FLOAT8 AS total_amount,
         status,
         created_at`,
      [bookingReference, userId, showId, customerName, customerPhone, totalSeats, totalAmount]
    );
    return rows[0];
  },

  async addBookingSeats(bookingId, showId, seatRows, pricePerSeat, client) {
    const inserted = [];
    for (const seat of seatRows) {
      const { rows } = await client.query(
        `INSERT INTO booking_seats (
           booking_id,
           seat_id,
           show_id,
           seat_number,
           price_at_booking,
           is_active
         )
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING id, booking_id, seat_id, show_id, seat_number, price_at_booking::FLOAT8 AS price_at_booking`,
        [bookingId, seat.id, showId, seat.seat_number, pricePerSeat]
      );
      inserted.push(rows[0]);
    }
    return inserted;
  },

  async findByIdWithDetails(bookingId, client = null) {
    const exec = getExecutor(client);
    const { rows } = await exec(
      `SELECT
         b.id,
         b.booking_reference,
         b.user_id,
         b.show_id,
         b.customer_name,
         b.customer_phone,
         b.total_seats,
         b.total_amount::FLOAT8 AS total_amount,
         b.status,
         b.created_at,
         b.cancelled_at,
         sh.show_time,
         sh.price::FLOAT8 AS price_per_seat,
         m.id AS movie_id,
         m.title AS movie_title,
         m.poster_url AS movie_poster_url,
         sc.name AS screen_name,
         t.name AS theatre_name,
         t.city AS theatre_city,
         p.transaction_ref,
         p.payment_method,
         p.status AS payment_status,
         p.paid_at,
         COALESCE(
           JSON_AGG(
             JSON_BUILD_OBJECT(
               'seatId', se.id,
               'seatNumber', bs.seat_number,
               'seatLabel', se.seat_label,
               'price', bs.price_at_booking::FLOAT8
             )
             ORDER BY bs.seat_number ASC
           ) FILTER (WHERE bs.id IS NOT NULL),
           '[]'::json
         ) AS seats
       FROM bookings b
       JOIN shows sh ON sh.id = b.show_id
       JOIN movies m ON m.id = sh.movie_id
       JOIN screens sc ON sc.id = sh.screen_id
       JOIN theatres t ON t.id = sc.theatre_id
       LEFT JOIN booking_seats bs ON bs.booking_id = b.id
       LEFT JOIN seats se ON se.id = bs.seat_id
       LEFT JOIN payments p ON p.booking_id = b.id
       WHERE b.id = $1
       GROUP BY b.id, sh.id, m.id, sc.id, t.id, p.id`,
      [bookingId]
    );
    return rows[0] || null;
  },

  async findByUserOrPhone({ userId = null, phone = null }) {
    const conditions = [];
    const params = [];

    if (userId) {
      params.push(userId);
      conditions.push(`b.user_id = $${params.length}`);
    }
    if (phone) {
      params.push(phone);
      conditions.push(`b.customer_phone = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' OR ')}` : '';

    const { rows } = await query(
      `SELECT
         b.id,
         b.booking_reference,
         b.user_id,
         b.show_id,
         b.customer_name,
         b.customer_phone,
         b.total_seats,
         b.total_amount::FLOAT8 AS total_amount,
         b.status,
         b.created_at,
         b.cancelled_at,
         sh.show_time,
         sh.price::FLOAT8 AS price_per_seat,
         m.id AS movie_id,
         m.title AS movie_title,
         m.poster_url AS movie_poster_url,
         sc.name AS screen_name,
         t.name AS theatre_name,
         t.city AS theatre_city,
         p.transaction_ref,
         p.payment_method,
         p.status AS payment_status,
         COALESCE(
           JSON_AGG(
             JSON_BUILD_OBJECT(
               'seatId', se.id,
               'seatNumber', bs.seat_number,
               'seatLabel', se.seat_label,
               'price', bs.price_at_booking::FLOAT8
             )
             ORDER BY bs.seat_number ASC
           ) FILTER (WHERE bs.id IS NOT NULL),
           '[]'::json
         ) AS seats
       FROM bookings b
       JOIN shows sh ON sh.id = b.show_id
       JOIN movies m ON m.id = sh.movie_id
       JOIN screens sc ON sc.id = sh.screen_id
       JOIN theatres t ON t.id = sc.theatre_id
       LEFT JOIN booking_seats bs ON bs.booking_id = b.id
       LEFT JOIN seats se ON se.id = bs.seat_id
       LEFT JOIN payments p ON p.booking_id = b.id
       ${whereClause}
       GROUP BY b.id, sh.id, m.id, sc.id, t.id, p.id
       ORDER BY b.created_at DESC`,
      params
    );
    return rows;
  },

  async findForUpdate(bookingId, client) {
    const { rows } = await client.query(
      `SELECT id, user_id, show_id, status
       FROM bookings
       WHERE id = $1
       FOR UPDATE`,
      [bookingId]
    );
    return rows[0] || null;
  },

  async markCancelled(bookingId, client) {
    const { rows } = await client.query(
      `UPDATE bookings
       SET status = 'CANCELLED',
           cancelled_at = NOW()
       WHERE id = $1
       RETURNING id, status, cancelled_at`,
      [bookingId]
    );
    return rows[0];
  },

  async deactivateBookingSeats(bookingId, client) {
    const { rowCount } = await client.query(
      `UPDATE booking_seats
       SET is_active = FALSE
       WHERE booking_id = $1 AND is_active = TRUE`,
      [bookingId]
    );
    return rowCount;
  },

  async findAllWithDetails() {
    const { rows } = await query(
      `SELECT
         b.id,
         b.booking_reference,
         b.user_id,
         b.show_id,
         b.customer_name,
         b.customer_phone,
         b.total_seats,
         b.total_amount::FLOAT8 AS total_amount,
         b.status,
         b.created_at,
         b.cancelled_at,
         sh.show_time,
         sh.price::FLOAT8 AS price_per_seat,
         m.id AS movie_id,
         m.title AS movie_title,
         sc.name AS screen_name,
         t.name AS theatre_name,
         p.transaction_ref,
         p.payment_method,
         p.status AS payment_status,
         COALESCE(
           JSON_AGG(
             JSON_BUILD_OBJECT(
               'seatId', se.id,
               'seatNumber', bs.seat_number,
               'seatLabel', se.seat_label,
               'price', bs.price_at_booking::FLOAT8
             )
             ORDER BY bs.seat_number ASC
           ) FILTER (WHERE bs.id IS NOT NULL),
           '[]'::json
         ) AS seats
       FROM bookings b
       JOIN shows sh ON sh.id = b.show_id
       JOIN movies m ON m.id = sh.movie_id
       JOIN screens sc ON sc.id = sh.screen_id
       JOIN theatres t ON t.id = sc.theatre_id
       LEFT JOIN booking_seats bs ON bs.booking_id = b.id
       LEFT JOIN seats se ON se.id = bs.seat_id
       LEFT JOIN payments p ON p.booking_id = b.id
       GROUP BY b.id, sh.id, m.id, sc.id, t.id, p.id
       ORDER BY b.created_at DESC`
    );
    return rows;
  },
};
