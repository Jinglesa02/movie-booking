import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { movieController } from '../controllers/movieController.js';

const router = Router();

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Movie ID must be a positive integer'),
});

const createMovieSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  description: z.string().trim().max(2000).optional().default(''),
  posterUrl: z.string().trim().url('Poster URL must be a valid URL').optional().or(z.literal('')).default(''),
  durationMinutes: z.coerce.number().int().positive().max(600).default(120),
  language: z.string().trim().min(1).max(50).default('English'),
  genre: z.string().trim().min(1).max(100).default('Drama'),
  totalSeats: z.coerce.number().int().positive().max(300),
  price: z.coerce.number().nonnegative().max(10000),
});

const updateMovieSchema = createMovieSchema.partial();

router.get('/', movieController.listMovies);
router.get('/:id', validate({ params: idParamSchema }), movieController.getMovieById);
router.get('/:id/shows', validate({ params: idParamSchema }), movieController.getMovieShows);

// Admin CRUD endpoints
router.post(
  '/',
  requireAuth,
  requireAdmin,
  validate({ body: createMovieSchema }),
  movieController.createMovie
);
router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  validate({ params: idParamSchema, body: updateMovieSchema }),
  movieController.updateMovie
);
router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  validate({ params: idParamSchema }),
  movieController.deleteMovie
);

export default router;
