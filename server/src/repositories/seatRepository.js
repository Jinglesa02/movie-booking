import { query } from '../db/pool.js';

const getExecutor = (client) => (client ? client.query.bind(client) : query);

export const seatRepository = {
  /**
   * Release any expired seat locks for a specific show before reading or mutating seats.
   */
  async releaseExpiredLocksForShow(showId, client = null) {
    const exec = getExecutor(client);
    const { rowCount } = await exec(
      `UPDATE seats
       SET status = 'AVAILABLE',
           locked_by_user_id = NULL,
           lock_token = NULL,
           locked_until = NULL
       WHERE show_id = $1
         AND status = 'LOCKED'
         AND locked_until <= NOW()`,
      [showId]
    );
    return rowCount;
  },

  /**
   * Release all expired seat locks across all shows (used by scheduled cleanup job).
   */
  async releaseAllExpiredLocks() {
    const { rowCount } = await query(
      `UPDATE seats
       SET status = 'AVAILABLE',
           locked_by_user_id = NULL,
           lock_token = NULL,
           locked_until = NULL
       WHERE status = 'LOCKED'
         AND locked_until <= NOW()`
    );
    return rowCount;
  },

  /**
   * Return all seats for a show ordered by seat_number (1..total_seats).
   */
  async findByShowId(showId) {
    const { rows } = await query(
      `SELECT
         id,
         show_id,
         seat_number,
         seat_label,
         status,
         locked_until
       FROM seats
       WHERE show_id = $1
       ORDER BY seat_number ASC`,
      [showId]
    );
    return rows;
  },

  /**
   * Lock requested seat rows in deterministic seat_number order using SELECT ... FOR UPDATE
   * inside an active transaction to prevent race conditions and deadlocks.
   */
  async lockRowsForUpdate(showId, seatNumbers, client) {
    const { rows } = await client.query(
      `SELECT
         id,
         show_id,
         seat_number,
         seat_label,
         status,
         locked_by_user_id,
         lock_token,
         locked_until
       FROM seats
       WHERE show_id = $1
         AND seat_number = ANY($2::int[])
       ORDER BY seat_number ASC
       FOR UPDATE`,
      [showId, seatNumbers]
    );
    return rows;
  },

  /**
   * Mark seats as LOCKED for the configured hold duration.
   */
  async markSeatsLocked(showId, seatNumbers, { userId = null, lockToken, lockedUntil }, client) {
    const { rows } = await client.query(
      `UPDATE seats
       SET status = 'LOCKED',
           locked_by_user_id = $3,
           lock_token = $4,
           locked_until = $5
       WHERE show_id = $1
         AND seat_number = ANY($2::int[])
       RETURNING id, show_id, seat_number, seat_label, status, locked_until`,
      [showId, seatNumbers, userId, lockToken, lockedUntil]
    );
    return rows;
  },

  /**
   * Mark seats as BOOKED inside the confirmation transaction and clear lock metadata.
   */
  async markSeatsBooked(showId, seatNumbers, client) {
    const { rows } = await client.query(
      `UPDATE seats
       SET status = 'BOOKED',
           locked_by_user_id = NULL,
           lock_token = NULL,
           locked_until = NULL
       WHERE show_id = $1
         AND seat_number = ANY($2::int[])
       RETURNING id, show_id, seat_number, seat_label, status`,
      [showId, seatNumbers]
    );
    return rows;
  },

  /**
   * Release all seats belonging to a cancelled booking back to AVAILABLE.
   */
  async releaseSeatsByBookingId(bookingId, client) {
    const { rowCount } = await client.query(
      `UPDATE seats se
       SET status = 'AVAILABLE',
           locked_by_user_id = NULL,
           lock_token = NULL,
           locked_until = NULL
       FROM booking_seats bs
       WHERE bs.booking_id = $1
         AND bs.seat_id = se.id
         AND bs.is_active = TRUE`,
      [bookingId]
    );
    return rowCount;
  },

  /**
   * Generate 1..totalSeats rows in seats table for a newly created show.
   */
  async createSeatsForShow(showId, totalSeats, client) {
    const { rowCount } = await client.query(
      `INSERT INTO seats (show_id, seat_number, seat_label, status)
       SELECT
         $1 AS show_id,
         gs AS seat_number,
         CHR(65 + ((gs - 1) / 10)) || (((gs - 1) % 10) + 1) AS seat_label,
         'AVAILABLE' AS status
       FROM generate_series(1, $2) AS gs`,
      [showId, totalSeats]
    );
    return rowCount;
  },
};
