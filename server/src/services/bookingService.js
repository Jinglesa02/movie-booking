import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { withTransaction as defaultWithTransaction } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import { showRepository as defaultShowRepository } from '../repositories/showRepository.js';
import { seatRepository as defaultSeatRepository } from '../repositories/seatRepository.js';
import { bookingRepository as defaultBookingRepository } from '../repositories/bookingRepository.js';
import { paymentRepository as defaultPaymentRepository } from '../repositories/paymentRepository.js';

const generateReference = (prefix) =>
  `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

const normalizeSeatNumbers = (seatNumbers) => {
  if (!Array.isArray(seatNumbers) || seatNumbers.length === 0) {
    throw new AppError(400, 'At least one seat number is required', 'INVALID_SEAT_NUMBER');
  }
  const unique = [...new Set(seatNumbers)];
  if (unique.length !== seatNumbers.length) {
    throw new AppError(400, 'Duplicate seat numbers are not allowed', 'DUPLICATE_SEATS');
  }
  for (const num of unique) {
    if (!Number.isInteger(num) || num <= 0) {
      throw new AppError(400, 'Invalid seat number!', 'INVALID_SEAT_NUMBER', {
        invalidSeatNumbers: [num],
      });
    }
  }
  return unique.sort((a, b) => a - b);
};

const validateLockedSeatRows = (requestedSeatNumbers, seatRows) => {
  const foundNumbers = new Set(seatRows.map((row) => row.seat_number));
  const missingSeatNumbers = requestedSeatNumbers.filter((num) => !foundNumbers.has(num));

  if (missingSeatNumbers.length > 0) {
    throw new AppError(400, 'Invalid seat number!', 'INVALID_SEAT_NUMBER', {
      invalidSeatNumbers: missingSeatNumbers,
    });
  }
};

const isOwnedLock = (seat, { lockToken, userId }) => {
  if (seat.status !== 'LOCKED') return false;
  if (seat.locked_until && new Date(seat.locked_until).getTime() <= Date.now()) {
    return false;
  }
  if (lockToken && seat.lock_token && seat.lock_token === lockToken) {
    return true;
  }
  if (userId && seat.locked_by_user_id && seat.locked_by_user_id === userId) {
    return true;
  }
  return false;
};

/**
 * Factory for bookingService so unit tests can inject mock repositories and transactions
 * while production uses real PostgreSQL pools and transactions.
 */
export const createBookingService = ({
  showRepository = defaultShowRepository,
  seatRepository = defaultSeatRepository,
  bookingRepository = defaultBookingRepository,
  paymentRepository = defaultPaymentRepository,
  withTransaction = defaultWithTransaction,
  seatLockMinutes = env.seatLockMinutes,
} = {}) => ({
  /**
   * Hold selected seats for SEAT_LOCK_MINUTES (default 5 minutes) inside a transaction.
   */
  async lockSeats({ showId, seatNumbers, userId = null, lockToken = null }) {
    const requestedSeats = normalizeSeatNumbers(seatNumbers);

    return withTransaction(async (client) => {
      const show = await showRepository.findById(showId, client);
      if (!show) {
        throw new AppError(404, `Show with id ${showId} not found`, 'SHOW_NOT_FOUND');
      }

      // Release expired locks first so newly freed seats can be claimed
      await seatRepository.releaseExpiredLocksForShow(showId, client);

      const seatRows = await seatRepository.lockRowsForUpdate(showId, requestedSeats, client);
      validateLockedSeatRows(requestedSeats, seatRows);

      const bookedSeats = [];
      const lockedByOthers = [];

      for (const seat of seatRows) {
        if (seat.status === 'BOOKED') {
          bookedSeats.push(seat.seat_number);
        } else if (seat.status === 'LOCKED' && !isOwnedLock(seat, { lockToken, userId })) {
          lockedByOthers.push(seat.seat_number);
        }
      }

      if (bookedSeats.length > 0) {
        throw new AppError(409, 'Seat is already booked!', 'SEAT_ALREADY_BOOKED', {
          seatNumbers: bookedSeats,
        });
      }

      if (lockedByOthers.length > 0) {
        throw new AppError(
          409,
          'One or more selected seats are currently locked by another customer',
          'SEAT_LOCKED',
          { seatNumbers: lockedByOthers }
        );
      }

      const activeToken = lockToken || crypto.randomUUID();
      const expiresInSeconds = seatLockMinutes * 60;
      const lockedUntil = new Date(Date.now() + expiresInSeconds * 1000);

      const lockedRows = await seatRepository.markSeatsLocked(
        showId,
        requestedSeats,
        { userId, lockToken: activeToken, lockedUntil },
        client
      );

      const pricePerSeat = Number(show.price);
      const estimatedTotal = Number((requestedSeats.length * pricePerSeat).toFixed(2));

      return {
        showId,
        lockToken: activeToken,
        lockedUntil: lockedUntil.toISOString(),
        expiresInSeconds,
        pricePerSeat,
        estimatedTotal,
        seats: lockedRows,
      };
    });
  },

  /**
   * Confirm booking inside a single database transaction:
   * re-check seat availability, calculate total on server, mark BOOKED,
   * create booking, booking_seats, and mock payment record, then return the ticket.
   */
  async createBooking({
    showId,
    seatNumbers,
    customerName,
    customerPhone,
    lockToken = null,
    paymentMethod = 'MOCK_CARD',
    userId = null,
  }) {
    const requestedSeats = normalizeSeatNumbers(seatNumbers);

    return withTransaction(async (client) => {
      const show = await showRepository.findById(showId, client);
      if (!show) {
        throw new AppError(404, `Show with id ${showId} not found`, 'SHOW_NOT_FOUND');
      }

      await seatRepository.releaseExpiredLocksForShow(showId, client);

      const seatRows = await seatRepository.lockRowsForUpdate(showId, requestedSeats, client);
      validateLockedSeatRows(requestedSeats, seatRows);

      const bookedSeats = [];
      const lockedByOthers = [];

      for (const seat of seatRows) {
        if (seat.status === 'BOOKED') {
          bookedSeats.push(seat.seat_number);
        } else if (seat.status === 'LOCKED' && !isOwnedLock(seat, { lockToken, userId })) {
          lockedByOthers.push(seat.seat_number);
        }
      }

      if (bookedSeats.length > 0) {
        throw new AppError(409, 'Seat is already booked!', 'SEAT_ALREADY_BOOKED', {
          seatNumbers: bookedSeats,
        });
      }

      if (lockedByOthers.length > 0) {
        throw new AppError(
          409,
          'Seat hold expired or belongs to another customer. Please select seats again.',
          'SEAT_LOCKED',
          { seatNumbers: lockedByOthers }
        );
      }

      // Server-side total calculation (never trust client totals)
      const pricePerSeat = Number(show.price);
      const totalSeats = seatRows.length;
      const totalAmount = Number((totalSeats * pricePerSeat).toFixed(2));

      await seatRepository.markSeatsBooked(showId, requestedSeats, client);

      const booking = await bookingRepository.createBooking(
        {
          bookingReference: generateReference('TKT'),
          userId,
          showId,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          totalSeats,
          totalAmount,
        },
        client
      );

      await bookingRepository.addBookingSeats(booking.id, showId, seatRows, pricePerSeat, client);

      await paymentRepository.createPayment(
        {
          bookingId: booking.id,
          amount: totalAmount,
          paymentMethod,
          transactionRef: generateReference('PAY'),
          status: 'SUCCESS',
        },
        client
      );

      return bookingRepository.findByIdWithDetails(booking.id, client);
    });
  },

  async getBookingById(bookingId, requester = null) {
    const booking = await bookingRepository.findByIdWithDetails(bookingId);
    if (!booking) {
      throw new AppError(404, `Booking with id ${bookingId} not found`, 'BOOKING_NOT_FOUND');
    }
    if (
      requester &&
      requester.role !== 'admin' &&
      booking.user_id &&
      booking.user_id !== requester.id
    ) {
      throw new AppError(403, 'You are not allowed to view this booking', 'FORBIDDEN');
    }
    return booking;
  },

  async getMyBookings({ userId = null, phone = null }) {
    if (!userId && !phone) {
      throw new AppError(
        400,
        'Provide an authenticated user or phone query parameter to view bookings',
        'BOOKING_FILTER_REQUIRED'
      );
    }
    return bookingRepository.findByUserOrPhone({ userId, phone });
  },

  async listAllBookings() {
    return bookingRepository.findAllWithDetails();
  },

  async cancelBooking(bookingId, requester = null) {
    return withTransaction(async (client) => {
      const booking = await bookingRepository.findForUpdate(bookingId, client);
      if (!booking) {
        throw new AppError(404, `Booking with id ${bookingId} not found`, 'BOOKING_NOT_FOUND');
      }

      if (
        requester &&
        requester.role !== 'admin' &&
        booking.user_id &&
        booking.user_id !== requester.id
      ) {
        throw new AppError(403, 'You are not allowed to cancel this booking', 'FORBIDDEN');
      }

      if (booking.status === 'CANCELLED') {
        throw new AppError(409, 'Booking is already cancelled', 'BOOKING_ALREADY_CANCELLED');
      }

      await seatRepository.releaseSeatsByBookingId(bookingId, client);
      await bookingRepository.deactivateBookingSeats(bookingId, client);
      await bookingRepository.markCancelled(bookingId, client);
      await paymentRepository.markRefundedByBookingId(bookingId, client);

      return bookingRepository.findByIdWithDetails(bookingId, client);
    });
  },
});

export const bookingService = createBookingService();
