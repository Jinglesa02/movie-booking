import { Router } from 'express';
import { checkConnection } from '../db/pool.js';
import authRoutes from './authRoutes.js';
import movieRoutes from './movieRoutes.js';
import showRoutes from './showRoutes.js';
import bookingRoutes from './bookingRoutes.js';
import adminRoutes from './adminRoutes.js';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    const dbStatus = await checkConnection();
    res.json({
      success: true,
      status: 'ok',
      database: 'connected',
      mode: dbStatus.mode,
      timestamp: dbStatus.now,
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      status: 'degraded',
      database: 'disconnected',
      message: error.message,
    });
  }
});

router.use('/auth', authRoutes);
router.use('/movies', movieRoutes);
router.use('/shows', showRoutes);
router.use('/bookings', bookingRoutes);
router.use('/admin', adminRoutes);

export default router;
