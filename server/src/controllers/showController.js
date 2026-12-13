import { showService } from '../services/showService.js';
import { bookingService } from '../services/bookingService.js';

export const showController = {
  async getShowSeats(req, res, next) {
    try {
      const data = await showService.getShowSeats(req.params.id);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async lockSeats(req, res, next) {
    try {
      const data = await bookingService.lockSeats({
        showId: req.params.id,
        seatNumbers: req.body.seatNumbers,
        lockToken: req.body.lockToken || null,
        userId: req.user?.id || null,
      });
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async createShow(req, res, next) {
    try {
      const show = await showService.createShow(req.body);
      res.status(201).json({ success: true, data: show });
    } catch (error) {
      next(error);
    }
  },

  async deleteShow(req, res, next) {
    try {
      const result = await showService.deleteShow(req.params.id);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
};
