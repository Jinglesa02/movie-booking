import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATABASE_DIR = path.resolve(__dirname, '../../../database');

async function initDatabase() {
  const force = process.argv.includes('--force');
  const pool = new Pool({
    connectionString: env.databaseUrl,
    ...(env.databaseSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });

  try {
    const { rows } = await pool.query("SELECT to_regclass('public.movies') AS movies_table");
    const alreadyInitialized = Boolean(rows[0]?.movies_table);

    if (alreadyInitialized && !force) {
      console.log('Database already initialized. Skipping schema/seed (pass --force to reset).');
      return;
    }

    const schemaSql = await fs.readFile(path.join(DATABASE_DIR, 'schema.sql'), 'utf8');
    const seedSql = await fs.readFile(path.join(DATABASE_DIR, 'seed.sql'), 'utf8');

    console.log('Applying database/schema.sql...');
    await pool.query(schemaSql);
    console.log('Applying database/seed.sql...');
    await pool.query(seedSql);
    console.log('Database initialization complete.');
  } finally {
    await pool.end();
  }
}

initDatabase().catch((error) => {
  console.error('Database initialization failed:', error.message);
  process.exit(1);
});
