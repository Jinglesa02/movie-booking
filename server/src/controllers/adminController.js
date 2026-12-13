import { showService } from '../services/showService.js';
import { bookingService } from '../services/bookingService.js';

export const adminController = {
  async listScreens(_req, res, next) {
    try {
      const screens = await showService.listScreens();
      res.json({ success: true, data: screens });
    } catch (error) {
      next(error);
    }
  },

  async listAllBookings(_req, res, next) {
    try {
      const bookings = await bookingService.listAllBookings();
      res.json({ success: true, data: bookings });
    } catch (error) {
      next(error);
    }
  },
};
