import dotenv from 'dotenv';

dotenv.config();

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  nodeEnv,
  port: parsePositiveInt(process.env.PORT, 5001),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://localhost:5432/movie_booking',
  databaseSsl: process.env.DATABASE_SSL === 'true' || nodeEnv === 'production',
  useEmbeddedPg: process.env.USE_EMBEDDED_PG === 'true',
  allowEmbeddedPgFallback:
    process.env.ALLOW_EMBEDDED_PG_FALLBACK !== 'false' && nodeEnv !== 'production',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  seatLockMinutes: parsePositiveInt(process.env.SEAT_LOCK_MINUTES, 5),
  jwtSecret: process.env.JWT_SECRET || 'dev_local_secret_replace_in_production',
};
