import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATABASE_DIR = path.resolve(__dirname, '../../../database');

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ...(env.databaseSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  connectionTimeoutMillis: 2500,
});

let embeddedDb = null;
let embeddedInitPromise = null;
let activeMode = 'postgres';

const normalizePgliteResult = (res) => ({
  rows: res.rows || [],
  rowCount: res.affectedRows ?? (res.rows ? res.rows.length : 0),
});

async function initEmbeddedPg(dataDir) {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite(dataDir);

  const check = await db.query("SELECT to_regclass('public.movies') AS movies_table");
  if (!check.rows[0]?.movies_table) {
    const schemaSql = await fs.readFile(path.join(DATABASE_DIR, 'schema.sql'), 'utf8');
    const seedSql = await fs.readFile(path.join(DATABASE_DIR, 'seed.sql'), 'utf8');
    await db.exec(schemaSql);
    await db.exec(seedSql);
  }
  return db;
}

export async function enableEmbeddedPg(dataDir = path.resolve(__dirname, '../../.pglite-data')) {
  if (embeddedDb) return embeddedDb;
  if (!embeddedInitPromise) {
    embeddedInitPromise = initEmbeddedPg(dataDir).then((db) => {
      embeddedDb = db;
      activeMode = 'embedded-pglite';
      return db;
    });
  }
  return embeddedInitPromise;
}

export function getDatabaseMode() {
  return activeMode;
}

/**
 * Execute a parameterized SQL query against PostgreSQL (or embedded PGlite in dev fallback).
 */
export const query = async (text, params = []) => {
  if (embeddedDb) {
    return normalizePgliteResult(await embeddedDb.query(text, params));
  }
  return pool.query(text, params);
};

/**
 * Run a callback inside a single PostgreSQL transaction (BEGIN / COMMIT / ROLLBACK).
 */
export const withTransaction = async (callback) => {
  if (embeddedDb) {
    return embeddedDb.transaction(async (tx) => {
      const client = {
        query: async (text, params = []) => normalizePgliteResult(await tx.query(text, params)),
      };
      return callback(client);
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Verify database connectivity; falls back to embedded PostgreSQL in local dev if configured.
 */
export const checkConnection = async () => {
  if (env.useEmbeddedPg) {
    await enableEmbeddedPg();
  }

  if (embeddedDb) {
    const res = await query('SELECT NOW() AS now');
    return { ...res.rows[0], mode: activeMode };
  }

  try {
    const { rows } = await pool.query('SELECT NOW() AS now');
    activeMode = 'postgres';
    return { ...rows[0], mode: activeMode };
  } catch (error) {
    if (env.allowEmbeddedPgFallback) {
      await enableEmbeddedPg();
      const res = await query('SELECT NOW() AS now');
      return { ...res.rows[0], mode: activeMode };
    }
    throw error;
  }
};
