import { seatRepository } from '../repositories/seatRepository.js';

let cleanupTimer = null;

/**
 * Periodically release expired 5-minute seat locks so abandoned checkouts
 * never permanently block seats.
 */
export const startSeatLockCleanupJob = (intervalMs = 30_000) => {
  if (cleanupTimer) return cleanupTimer;

  const runCleanup = async () => {
    try {
      const released = await seatRepository.releaseAllExpiredLocks();
      if (released > 0) {
        console.log(`[SeatLockCleanup] Released ${released} expired seat lock(s)`);
      }
    } catch (error) {
      // Avoid crashing the process if DB is temporarily unreachable
      if (process.env.NODE_ENV !== 'test') {
        console.warn('[SeatLockCleanup] Cleanup skipped:', error.message);
      }
    }
  };

  cleanupTimer = setInterval(runCleanup, intervalMs);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }
  return cleanupTimer;
};

export const stopSeatLockCleanupJob = () => {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
};
