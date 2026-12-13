import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { enableEmbeddedPg } from '../src/db/pool.js';
import app from '../src/app.js';

function invoke(method, url, body = null, headers = {}) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = { 'content-type': 'application/json', ...headers };
    req.body = body;
    req._body = body !== null;
    req.socket = { remoteAddress: '127.0.0.1' };

    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    res.setHeader = (k, v) => {
      res.headers[k.toLowerCase()] = v;
    };
    res.getHeader = (k) => res.headers[k.toLowerCase()];
    res.removeHeader = (k) => {
      delete res.headers[k.toLowerCase()];
    };
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (data) => {
      resolve({ status: res.statusCode, body: data });
      return res;
    };
    res.send = (data) => {
      resolve({ status: res.statusCode, body: data });
      return res;
    };
    res.end = (data) => {
      resolve({ status: res.statusCode, body: data });
      return res;
    };

    app(req, res);
  });
}

test('full SQL integration: seeded movies, locking, transactional booking, 400/409 errors, cancel, and admin CRUD', async () => {
  // Boot in-memory PostgreSQL with schema.sql + seed.sql
  await enableEmbeddedPg('memory://integration-test');

  // 1. Seeded movies
  const moviesRes = await invoke('GET', '/api/movies');
  assert.equal(moviesRes.status, 200);
  assert.equal(moviesRes.body.data.length, 3);
  assert.deepEqual(
    moviesRes.body.data.map((m) => [m.title, m.total_seats, m.price]),
    [
      ['F1: The Movie', 26, 150],
      ['Avengers: DoomsDay', 38, 250],
      ['The Odyssey', 30, 200],
    ]
  );

  // 2. Show seats for F1: The Movie (show 1 -> 26 seats)
  const seatsRes = await invoke('GET', '/api/shows/1/seats');
  assert.equal(seatsRes.status, 200);
  assert.equal(seatsRes.body.data.seats.length, 26);
  assert.equal(seatsRes.body.data.summary.available, 26);

  // 3. Invalid seat number -> 400
  const badSeatRes = await invoke('POST', '/api/shows/1/lock-seats', { seatNumbers: [99] });
  assert.equal(badSeatRes.status, 400);
  assert.equal(badSeatRes.body.error.message, 'Invalid seat number!');

  // 4. Lock seats 1 and 2
  const lockRes = await invoke('POST', '/api/shows/1/lock-seats', { seatNumbers: [1, 2] });
  assert.equal(lockRes.status, 200);
  assert.equal(lockRes.body.data.estimatedTotal, 300);
  const { lockToken } = lockRes.body.data;

  // 5. Another customer tries locking seat 1 -> 409
  const conflictLock = await invoke('POST', '/api/shows/1/lock-seats', { seatNumbers: [1] });
  assert.equal(conflictLock.status, 409);

  // 6. Confirm booking with lockToken
  const bookRes = await invoke('POST', '/api/bookings', {
    showId: 1,
    seatNumbers: [1, 2],
    customerName: 'Aarav',
    customerPhone: '9876543210',
    lockToken,
  });
  assert.equal(bookRes.status, 201);
  assert.equal(bookRes.body.data.total_amount, 300);
  assert.equal(bookRes.body.data.status, 'CONFIRMED');
  const bookingId = bookRes.body.data.id;

  // 7. Double booking seat 1 -> 409 Seat is already booked!
  const doubleBookRes = await invoke('POST', '/api/bookings', {
    showId: 1,
    seatNumbers: [1],
    customerName: 'Other',
    customerPhone: '9000000000',
  });
  assert.equal(doubleBookRes.status, 409);
  assert.equal(doubleBookRes.body.error.message, 'Seat is already booked!');

  // 8. Cancel booking -> seats return to AVAILABLE
  const cancelRes = await invoke('DELETE', `/api/bookings/${bookingId}`);
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.data.status, 'CANCELLED');

  const afterCancelSeats = await invoke('GET', '/api/shows/1/seats');
  assert.equal(afterCancelSeats.body.data.summary.available, 26);

  // 9. Admin login + create movie + create show
  const adminLogin = await invoke('POST', '/api/auth/login', {
    email: 'admin@cinebook.com',
    password: 'Admin@123',
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data.token;

  const newMovie = await invoke(
    'POST',
    '/api/movies',
    {
      title: 'Interstellar IMAX',
      durationMinutes: 169,
      language: 'English',
      genre: 'Sci-Fi',
      totalSeats: 26,
      price: 220,
    },
    { authorization: `Bearer ${adminToken}` }
  );
  assert.equal(newMovie.status, 201);
  assert.equal(newMovie.body.data.title, 'Interstellar IMAX');

  const newShow = await invoke(
    'POST',
    '/api/shows',
    {
      movieId: newMovie.body.data.id,
      screenId: 1,
      showTime: new Date(Date.now() + 172_800_000).toISOString(),
    },
    { authorization: `Bearer ${adminToken}` }
  );
  assert.equal(newShow.status, 201);

  const newShowSeats = await invoke('GET', `/api/shows/${newShow.body.data.id}/seats`);
  assert.equal(newShowSeats.status, 200);
  assert.equal(newShowSeats.body.data.seats.length, 26);
});
