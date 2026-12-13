import { query } from '../db/pool.js';

export const userRepository = {
  async findByEmail(email) {
    const { rows } = await query(
      `SELECT id, name, phone, email, password_hash, role, created_at
       FROM users
       WHERE LOWER(email) = LOWER($1)`,
      [email]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const { rows } = await query(
      `SELECT id, name, phone, email, role, created_at
       FROM users
       WHERE id = $1`,
      [id]
    );
    return rows[0] || null;
  },

  async createUser({ name, phone, email, passwordHash, role = 'customer' }) {
    const { rows } = await query(
      `INSERT INTO users (name, phone, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, phone, email, role, created_at`,
      [name, phone, email.toLowerCase(), passwordHash, role]
    );
    return rows[0];
  },
};
