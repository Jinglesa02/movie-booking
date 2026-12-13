import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { optionalAuth, requireAuth, requireAdmin } from '../middleware/auth.js';
import { showController } from '../controllers/showController.js';

const router = Router();

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Show ID must be a positive integer'),
});

const lockSeatsBodySchema = z.object({
  seatNumbers: z
    .array(z.number().int().positive('Seat number must be a positive integer'))
    .min(1, 'Select at least one seat')
    .max(20, 'Cannot lock more than 20 seats at once')
    .refine((arr) => new Set(arr).size === arr.length, {
      message: 'Duplicate seat numbers are not allowed',
    }),
  lockToken: z.string().trim().min(1).max(64).optional().nullable(),
});

const createShowSchema = z.object({
  movieId: z.coerce.number().int().positive('Movie ID must be a positive integer'),
  screenId: z.coerce.number().int().positive('Screen ID must be a positive integer'),
  showTime: z.string().datetime({ offset: true }).or(z.string().min(1)),
  price: z.coerce.number().nonnegative().max(10000).optional(),
});

router.get('/:id/seats', validate({ params: idParamSchema }), showController.getShowSeats);
router.post(
  '/:id/lock-seats',
  optionalAuth,
  validate({ params: idParamSchema, body: lockSeatsBodySchema }),
  showController.lockSeats
);

// Admin show management
router.post(
  '/',
  requireAuth,
  requireAdmin,
  validate({ body: createShowSchema }),
  showController.createShow
);
router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  validate({ params: idParamSchema }),
  showController.deleteShow
);

export default router;
