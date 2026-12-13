import test from 'node:test';
import assert from 'node:assert/strict';
import { createBookingService } from '../src/services/bookingService.js';

/**
 * In-memory transactional store simulating PostgreSQL row locks for unit testing.
 */
function createInMemoryDeps({ totalSeats = 26, price = 150 } = {}) {
  const show = {
    id: 1,
    movie_id: 1,
    movie_title: 'F1: The Movie',
    price,
    total_seats: totalSeats,
    show_time: new Date(Date.now() + 86_400_000).toISOString(),
    screen_name: 'Screen 1 - Classic',
    theatre_name: 'Grand Cineplex IMAX',
    theatre_city: 'Mumbai',
  };

  const seats = Array.from({ length: totalSeats }, (_, idx) => ({
    id: idx + 1,
    show_id: 1,
    seat_number: idx + 1,
    seat_label: `${String.fromCharCode(65 + Math.floor(idx / 10))}${(idx % 10) + 1}`,
    status: 'AVAILABLE',
    locked_by_user_id: null,
    lock_token: null,
    locked_until: null,
  }));

  const bookings = [];
  const bookingSeats = [];
  const payments = [];

  const cloneSeats = () => seats.map((s) => ({ ...s }));

  const showRepository = {
    async findById(showId) {
      return showId === show.id ? { ...show } : null;
    },
  };

  const seatRepository = {
    async releaseExpiredLocksForShow(showId) {
      let released = 0;
      const now = Date.now();
      for (const s of seats) {
        if (s.show_id === showId && s.status === 'LOCKED' && s.locked_until && new Date(s.locked_until).getTime() <= now) {
          s.status = 'AVAILABLE';
          s.lock_token = null;
          s.locked_by_user_id = null;
          s.locked_until = null;
          released += 1;
        }
      }
      return released;
    },
    async lockRowsForUpdate(showId, seatNumbers) {
      return seats
        .filter((s) => s.show_id === showId && seatNumbers.includes(s.seat_number))
        .sort((a, b) => a.seat_number - b.seat_number);
    },
    async markSeatsLocked(showId, seatNumbers, { userId, lockToken, lockedUntil }) {
      const updated = [];
      for (const s of seats) {
        if (s.show_id === showId && seatNumbers.includes(s.seat_number)) {
          s.status = 'LOCKED';
          s.locked_by_user_id = userId;
          s.lock_token = lockToken;
          s.locked_until = lockedUntil;
          updated.push({ ...s });
        }
      }
      return updated;
    },
    async markSeatsBooked(showId, seatNumbers) {
      const updated = [];
      for (const s of seats) {
        if (s.show_id === showId && seatNumbers.includes(s.seat_number)) {
          s.status = 'BOOKED';
          s.locked_by_user_id = null;
          s.lock_token = null;
          s.locked_until = null;
          updated.push({ ...s });
        }
      }
      return updated;
    },
    async releaseSeatsByBookingId(bookingId) {
      const activeRows = bookingSeats.filter((bs) => bs.booking_id === bookingId && bs.is_active);
      let count = 0;
      for (const bs of activeRows) {
        const seat = seats.find((s) => s.id === bs.seat_id);
        if (seat) {
          seat.status = 'AVAILABLE';
          seat.lock_token = null;
          seat.locked_by_user_id = null;
          seat.locked_until = null;
          count += 1;
        }
      }
      return count;
    },
  };

  const bookingRepository = {
    async createBooking(data) {
      const booking = {
        id: bookings.length + 1,
        booking_reference: data.bookingReference,
        user_id: data.userId,
        show_id: data.showId,
        customer_name: data.customerName,
        customer_phone: data.customerPhone,
        total_seats: data.totalSeats,
        total_amount: data.totalAmount,
        status: 'CONFIRMED',
        created_at: new Date().toISOString(),
        cancelled_at: null,
      };
      bookings.push(booking);
      return booking;
    },
    async addBookingSeats(bookingId, showId, seatRows, pricePerSeat) {
      for (const seat of seatRows) {
        bookingSeats.push({
          id: bookingSeats.length + 1,
          booking_id: bookingId,
          seat_id: seat.id,
          show_id: showId,
          seat_number: seat.seat_number,
          price_at_booking: pricePerSeat,
          is_active: true,
        });
      }
    },
    async findByIdWithDetails(bookingId) {
      const b = bookings.find((row) => row.id === bookingId);
      if (!b) return null;
      const payment = payments.find((p) => p.booking_id === bookingId);
      const seatItems = bookingSeats
        .filter((bs) => bs.booking_id === bookingId)
        .map((bs) => {
          const seat = seats.find((s) => s.id === bs.seat_id);
          return {
            seatId: bs.seat_id,
            seatNumber: bs.seat_number,
            seatLabel: seat?.seat_label,
            price: bs.price_at_booking,
          };
        });
      return {
        ...b,
        movie_title: show.movie_title,
        show_time: show.show_time,
        price_per_seat: show.price,
        screen_name: show.screen_name,
        theatre_name: show.theatre_name,
        transaction_ref: payment?.transaction_ref || null,
        payment_status: payment?.status || null,
        seats: seatItems,
      };
    },
    async findForUpdate(bookingId) {
      return bookings.find((row) => row.id === bookingId) || null;
    },
    async deactivateBookingSeats(bookingId) {
      for (const bs of bookingSeats) {
        if (bs.booking_id === bookingId) bs.is_active = false;
      }
    },
    async markCancelled(bookingId) {
      const b = bookings.find((row) => row.id === bookingId);
      if (b) {
        b.status = 'CANCELLED';
        b.cancelled_at = new Date().toISOString();
      }
      return b;
    },
  };

  const paymentRepository = {
    async createPayment(data) {
      const payment = {
        id: payments.length + 1,
        booking_id: data.bookingId,
        amount: data.amount,
        payment_method: data.paymentMethod,
        transaction_ref: data.transactionRef,
        status: data.status,
        paid_at: new Date().toISOString(),
      };
      payments.push(payment);
      return payment;
    },
    async markRefundedByBookingId(bookingId) {
      const p = payments.find((row) => row.booking_id === bookingId && row.status === 'SUCCESS');
      if (p) p.status = 'REFUNDED';
      return p || null;
    },
  };

  // Simple mutex queue simulating DB row lock serialization in a single-process test
  let txChain = Promise.resolve();
  const withTransaction = (fn) => {
    const run = txChain.then(() => fn({}));
    txChain = run.catch(() => {});
    return run;
  };

  const service = createBookingService({
    showRepository,
    seatRepository,
    bookingRepository,
    paymentRepository,
    withTransaction,
    seatLockMinutes: 5,
  });

  return { service, seats, cloneSeats };
}

test('locks available seats for 5 minutes and computes estimatedTotal on server', async () => {
  const { service } = createInMemoryDeps({ totalSeats: 26, price: 150 });
  const result = await service.lockSeats({ showId: 1, seatNumbers: [3, 1, 2] });

  assert.ok(result.lockToken);
  assert.equal(result.expiresInSeconds, 300);
  assert.equal(result.pricePerSeat, 150);
  assert.equal(result.estimatedTotal, 450);
  assert.deepEqual(
    result.seats.map((s) => s.seat_number),
    [1, 2, 3]
  );
  assert.ok(result.seats.every((s) => s.status === 'LOCKED'));
});

test('returns 400 Invalid seat number! when locking a seat outside show range', async () => {
  const { service } = createInMemoryDeps({ totalSeats: 26, price: 150 });

  await assert.rejects(
    () => service.lockSeats({ showId: 1, seatNumbers: [27] }),
    (err) => err.statusCode === 400 && err.message === 'Invalid seat number!'
  );

  await assert.rejects(
    () => service.createBooking({
      showId: 1,
      seatNumbers: [0],
      customerName: 'Alex',
      customerPhone: '9876543210',
    }),
    (err) => err.statusCode === 400 && err.message === 'Invalid seat number!'
  );
});

test('confirms booking inside transaction, calculates server total, and prevents double booking with 409', async () => {
  const { service } = createInMemoryDeps({ totalSeats: 26, price: 150 });

  const lock = await service.lockSeats({ showId: 1, seatNumbers: [5, 6] });

  // Another customer tries to lock seat 5 while locked -> 409
  await assert.rejects(
    () => service.lockSeats({ showId: 1, seatNumbers: [5] }),
    (err) => err.statusCode === 409 && err.code === 'SEAT_LOCKED'
  );

  // Original customer confirms booking
  const ticket = await service.createBooking({
    showId: 1,
    seatNumbers: [5, 6],
    customerName: 'Jane Doe',
    customerPhone: '9998887776',
    lockToken: lock.lockToken,
  });

  assert.equal(ticket.status, 'CONFIRMED');
  assert.equal(ticket.total_seats, 2);
  assert.equal(ticket.total_amount, 300);
  assert.equal(ticket.payment_status, 'SUCCESS');

  // Trying to book seat 5 again throws 409 Seat is already booked!
  await assert.rejects(
    () =>
      service.createBooking({
        showId: 1,
        seatNumbers: [5],
        customerName: 'Second Buyer',
        customerPhone: '1112223334',
      }),
    (err) => err.statusCode === 409 && err.message === 'Seat is already booked!'
  );
});

test('concurrent booking race allows only one winner and rejects the other with 409', async () => {
  const { service } = createInMemoryDeps({ totalSeats: 26, price: 200 });

  const results = await Promise.allSettled([
    service.createBooking({
      showId: 1,
      seatNumbers: [10],
      customerName: 'Buyer A',
      customerPhone: '9000000001',
    }),
    service.createBooking({
      showId: 1,
      seatNumbers: [10],
      customerName: 'Buyer B',
      customerPhone: '9000000002',
    }),
  ]);

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');

  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason.statusCode, 409);
  assert.equal(rejected[0].reason.message, 'Seat is already booked!');
});

test('cancelling a booking releases seats back to AVAILABLE and refunds payment', async () => {
  const { service, seats } = createInMemoryDeps({ totalSeats: 26, price: 150 });

  const ticket = await service.createBooking({
    showId: 1,
    seatNumbers: [12, 13],
    customerName: 'Alex',
    customerPhone: '9876543210',
  });

  assert.equal(seats[11].status, 'BOOKED');
  assert.equal(seats[12].status, 'BOOKED');

  const cancelled = await service.cancelBooking(ticket.id);
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal(cancelled.payment_status, 'REFUNDED');
  assert.equal(seats[11].status, 'AVAILABLE');
  assert.equal(seats[12].status, 'AVAILABLE');
});
