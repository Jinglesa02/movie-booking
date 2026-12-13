import { query } from '../db/pool.js';

export const movieRepository = {
  /**
   * Fetch all movies along with the count of scheduled shows.
   */
  async findAll() {
    const { rows } = await query(
      `SELECT
         m.id,
         m.title,
         m.description,
         m.poster_url,
         m.duration_minutes,
         m.language,
         m.genre,
         m.total_seats,
         m.price::FLOAT8 AS price,
         m.created_at,
         m.updated_at,
         COUNT(sh.id)::INT AS show_count
       FROM movies m
       LEFT JOIN shows sh ON sh.movie_id = m.id
       GROUP BY m.id
       ORDER BY m.id ASC`
    );
    return rows;
  },

  /**
   * Fetch a single movie by ID.
   */
  async findById(movieId, client = null) {
    const exec = client ? client.query.bind(client) : query;
    const { rows } = await exec(
      `SELECT
         id,
         title,
         description,
         poster_url,
         duration_minutes,
         language,
         genre,
         total_seats,
         price::FLOAT8 AS price,
         created_at,
         updated_at
       FROM movies
       WHERE id = $1`,
      [movieId]
    );
    return rows[0] || null;
  },

  async create({ title, description, posterUrl, durationMinutes, language, genre, totalSeats, price }) {
    const { rows } = await query(
      `INSERT INTO movies (
         title,
         description,
         poster_url,
         duration_minutes,
         language,
         genre,
         total_seats,
         price
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING
         id,
         title,
         description,
         poster_url,
         duration_minutes,
         language,
         genre,
         total_seats,
         price::FLOAT8 AS price,
         created_at,
         updated_at`,
      [title, description || '', posterUrl || '', durationMinutes, language, genre, totalSeats, price]
    );
    return rows[0];
  },

  async update(movieId, fields) {
    const columnMap = {
      title: 'title',
      description: 'description',
      posterUrl: 'poster_url',
      durationMinutes: 'duration_minutes',
      language: 'language',
      genre: 'genre',
      totalSeats: 'total_seats',
      price: 'price',
    };

    const setClauses = [];
    const values = [];

    for (const [key, column] of Object.entries(columnMap)) {
      if (fields[key] !== undefined) {
        values.push(fields[key]);
        setClauses.push(`${column} = $${values.length}`);
      }
    }

    if (setClauses.length === 0) {
      return this.findById(movieId);
    }

    setClauses.push('updated_at = NOW()');
    values.push(movieId);

    const { rows } = await query(
      `UPDATE movies
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length}
       RETURNING
         id,
         title,
         description,
         poster_url,
         duration_minutes,
         language,
         genre,
         total_seats,
         price::FLOAT8 AS price,
         created_at,
         updated_at`,
      values
    );
    return rows[0] || null;
  },

  async deleteById(movieId) {
    const { rowCount } = await query('DELETE FROM movies WHERE id = $1', [movieId]);
    return rowCount > 0;
  },
};
