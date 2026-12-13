import { bookingService } from '../services/bookingService.js';

export const bookingController = {
  async createBooking(req, res, next) {
    try {
      const ticket = await bookingService.createBooking({
        showId: req.body.showId,
        seatNumbers: req.body.seatNumbers,
        customerName: req.body.customerName,
        customerPhone: req.body.customerPhone,
        lockToken: req.body.lockToken || null,
        paymentMethod: req.body.paymentMethod || 'MOCK_CARD',
        userId: req.user?.id || null,
      });
      res.status(201).json({ success: true, data: ticket });
    } catch (error) {
      next(error);
    }
  },

  async getMyBookings(req, res, next) {
    try {
      const bookings = await bookingService.getMyBookings({
        userId: req.user?.id || null,
        phone: req.query.phone || null,
      });
      res.json({ success: true, data: bookings });
    } catch (error) {
      next(error);
    }
  },

  async getBookingById(req, res, next) {
    try {
      const booking = await bookingService.getBookingById(req.params.id, req.user || null);
      res.json({ success: true, data: booking });
    } catch (error) {
      next(error);
    }
  },

  async cancelBooking(req, res, next) {
    try {
      const booking = await bookingService.cancelBooking(req.params.id, req.user || null);
      res.json({ success: true, data: booking });
    } catch (error) {
      next(error);
    }
  },
};
