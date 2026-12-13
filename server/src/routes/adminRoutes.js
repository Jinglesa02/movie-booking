import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { adminController } from '../controllers/adminController.js';

const router = Router();

router.use(requireAuth, requireAdmin);
router.get('/screens', adminController.listScreens);
router.get('/bookings', adminController.listAllBookings);

export default router;
