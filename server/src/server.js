import app from './app.js';
import { env } from './config/env.js';
import { checkConnection } from './db/pool.js';
import { startSeatLockCleanupJob, stopSeatLockCleanupJob } from './jobs/seatLockCleanup.js';

const startServer = async () => {
  try {
    const conn = await checkConnection();
    console.log(
      conn.mode === 'embedded-pglite'
        ? 'Connected to embedded PostgreSQL (PGlite) with schema.sql & seed.sql'
        : 'Connected to PostgreSQL database'
    );
  } catch (error) {
    console.warn('Warning: PostgreSQL connection failed on startup:', error.message);
    console.warn('API will still start, but DB-backed endpoints will return 503/500 until PostgreSQL is running.');
  }

  startSeatLockCleanupJob(30_000);

  const server = app.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port}`);
  });

  const shutdown = () => {
    stopSeatLockCleanupJob();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

startServer();
