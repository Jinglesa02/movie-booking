import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json());

app.get('/', (_req, res) => {
  res.json({
    success: true,
    name: 'Movie Ticket Booking API',
    phase: 5,
    endpoints: [
      'GET /api/health',
      'POST /api/auth/register',
      'POST /api/auth/login',
      'GET /api/auth/me',
      'GET /api/movies',
      'GET /api/movies/:id',
      'GET /api/movies/:id/shows',
      'POST /api/movies (admin)',
      'PUT /api/movies/:id (admin)',
      'DELETE /api/movies/:id (admin)',
      'GET /api/shows/:id/seats',
      'POST /api/shows/:id/lock-seats',
      'POST /api/shows (admin)',
      'DELETE /api/shows/:id (admin)',
      'POST /api/bookings',
      'GET /api/bookings/me',
      'GET /api/bookings/:id',
      'DELETE /api/bookings/:id',
      'GET /api/admin/screens (admin)',
      'GET /api/admin/bookings (admin)',
    ],
  });
});

app.use('/api', apiRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
