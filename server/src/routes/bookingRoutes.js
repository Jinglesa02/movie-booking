import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { optionalAuth } from '../middleware/auth.js';
import { bookingController } from '../controllers/bookingController.js';

const router = Router();

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Booking ID must be a positive integer'),
});

const createBookingBodySchema = z.object({
  showId: z.coerce.number().int().positive('Show ID must be a positive integer'),
  seatNumbers: z
    .array(z.number().int().positive('Seat number must be a positive integer'))
    .min(1, 'Select at least one seat')
    .max(20, 'Cannot book more than 20 seats at once')
    .refine((arr) => new Set(arr).size === arr.length, {
      message: 'Duplicate seat numbers are not allowed',
    }),
  customerName: z.string().trim().min(2, 'Customer name is required').max(120),
  customerPhone: z
    .string()
    .trim()
    .min(7, 'Phone number must be at least 7 characters')
    .max(20, 'Phone number is too long'),
  lockToken: z.string().trim().min(1).max(64).optional().nullable(),
  paymentMethod: z.enum(['MOCK_CARD', 'MOCK_UPI', 'MOCK_CASH']).optional(),
});

const myBookingsQuerySchema = z.object({
  phone: z.string().trim().min(7).max(20).optional(),
});

router.post(
  '/',
  optionalAuth,
  validate({ body: createBookingBodySchema }),
  bookingController.createBooking
);
router.get(
  '/me',
  optionalAuth,
  validate({ query: myBookingsQuerySchema }),
  bookingController.getMyBookings
);
router.get(
  '/:id',
  optionalAuth,
  validate({ params: idParamSchema }),
  bookingController.getBookingById
);
router.delete(
  '/:id',
  optionalAuth,
  validate({ params: idParamSchema }),
  bookingController.cancelBooking
);

export default router;
