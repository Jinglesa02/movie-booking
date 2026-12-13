import { query } from '../db/pool.js';

export const showRepository = {
  /**
   * Fetch all shows for a movie, including screen, theatre, and live seat counts.
   */
  async findByMovieId(movieId) {
    const { rows } = await query(
      `SELECT
         sh.id,
         sh.movie_id,
         sh.screen_id,
         sh.show_time,
         sh.price::FLOAT8 AS price,
         sc.name AS screen_name,
         sc.total_seats,
         t.id AS theatre_id,
         t.name AS theatre_name,
         t.city AS theatre_city,
         t.address AS theatre_address,
         COUNT(se.id) FILTER (
           WHERE se.status = 'AVAILABLE'
              OR (se.status = 'LOCKED' AND se.locked_until <= NOW())
         )::INT AS available_seats,
         COUNT(se.id) FILTER (
           WHERE se.status = 'LOCKED' AND se.locked_until > NOW()
         )::INT AS locked_seats,
         COUNT(se.id) FILTER (WHERE se.status = 'BOOKED')::INT AS booked_seats
       FROM shows sh
       JOIN screens sc ON sc.id = sh.screen_id
       JOIN theatres t ON t.id = sc.theatre_id
       LEFT JOIN seats se ON se.show_id = sh.id
       WHERE sh.movie_id = $1
       GROUP BY sh.id, sc.id, t.id
       ORDER BY sh.show_time ASC`,
      [movieId]
    );
    return rows;
  },

  /**
   * Fetch single show metadata joined with movie, screen, and theatre info.
   */
  async findById(showId, client = null) {
    const executor = client ? client.query.bind(client) : query;
    const { rows } = await executor(
      `SELECT
         sh.id,
         sh.movie_id,
         sh.screen_id,
         sh.show_time,
         sh.price::FLOAT8 AS price,
         m.title AS movie_title,
         m.poster_url AS movie_poster_url,
         m.duration_minutes,
         m.language,
         m.genre,
         sc.name AS screen_name,
         sc.total_seats,
         t.id AS theatre_id,
         t.name AS theatre_name,
         t.city AS theatre_city,
         t.address AS theatre_address
       FROM shows sh
       JOIN movies m ON m.id = sh.movie_id
       JOIN screens sc ON sc.id = sh.screen_id
       JOIN theatres t ON t.id = sc.theatre_id
       WHERE sh.id = $1`,
      [showId]
    );
    return rows[0] || null;
  },

  async findAllScreens() {
    const { rows } = await query(
      `SELECT
         sc.id,
         sc.name AS screen_name,
         sc.total_seats,
         t.id AS theatre_id,
         t.name AS theatre_name,
         t.city AS theatre_city
       FROM screens sc
       JOIN theatres t ON t.id = sc.theatre_id
       ORDER BY t.id ASC, sc.id ASC`
    );
    return rows;
  },

  async findScreenById(screenId, client = null) {
    const exec = client ? client.query.bind(client) : query;
    const { rows } = await exec(
      `SELECT id, theatre_id, name, total_seats
       FROM screens
       WHERE id = $1`,
      [screenId]
    );
    return rows[0] || null;
  },

  async createShow({ movieId, screenId, showTime, price }, client) {
    const { rows } = await client.query(
      `INSERT INTO shows (movie_id, screen_id, show_time, price)
       VALUES ($1, $2, $3, $4)
       RETURNING id, movie_id, screen_id, show_time, price::FLOAT8 AS price, created_at`,
      [movieId, screenId, showTime, price]
    );
    return rows[0];
  },

  async deleteById(showId) {
    const { rowCount } = await query('DELETE FROM shows WHERE id = $1', [showId]);
    return rowCount > 0;
  },
};
