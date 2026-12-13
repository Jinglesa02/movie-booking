import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { bookingsApi } from '../api/bookingsApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCountdown } from '../hooks/useCountdown.js';
import StatusAlert from '../components/StatusAlert.jsx';

export default function CheckoutPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const savedRaw = sessionStorage.getItem('pending_checkout');
  const checkoutData = location.state || (savedRaw ? JSON.parse(savedRaw) : null);

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [paymentMethod, setPaymentMethod] = useState('MOCK_CARD');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { formatted, isExpired } = useCountdown(checkoutData?.lock?.lockedUntil);

  if (!checkoutData) {
    return (
      <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <h1 className="text-xl font-bold text-white">No Active Seat Selection</h1>
        <p className="text-sm text-slate-400">
          Select a movie, showtime, and seats before proceeding to checkout.
        </p>
        <Link
          to="/"
          className="inline-block rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950"
        >
          Browse Movies
        </Link>
      </div>
    );
  }

  const { show, lock, seatNumbers } = checkoutData;
  const seatLabels = (lock.seats || []).map((s) => s.seat_label || `#${s.seat_number}`);

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (isExpired) {
      setError('Your 5-minute seat hold has expired. Please select your seats again.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const ticket = await bookingsApi.createBooking({
        showId: show.id,
        seatNumbers,
        customerName,
        customerPhone,
        lockToken: lock.lockToken,
        paymentMethod,
      });

      sessionStorage.removeItem('pending_checkout');
      sessionStorage.setItem('last_customer_phone', customerPhone.trim());
      navigate(`/confirmation/${ticket.id}`, { state: { ticket } });
    } catch (err) {
      setError(err.message || 'Booking confirmation failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Seats Held For You
          </p>
          <p className="text-sm text-slate-200">
            Complete your booking before the timer expires.
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs text-slate-400">Hold Expires In</p>
          <p className={`font-mono text-2xl font-bold ${isExpired ? 'text-rose-400' : 'text-amber-400'}`}>
            {formatted}
          </p>
        </div>
      </div>

      <StatusAlert type="error" message={error} onClose={() => setError('')} />

      {isExpired && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          Your seat hold has expired.{' '}
          <Link to={`/shows/${show.id}/seats`} className="font-semibold underline">
            Return to seat selection
          </Link>
          .
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
        <form
          onSubmit={handleConfirmBooking}
          className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-6"
        >
          <h1 className="text-xl font-bold text-white">Customer & Mock Payment</h1>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Phone Number</label>
            <input
              type="tel"
              required
              minLength={7}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Payment Method (Mock)
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="MOCK_CARD">Mock Credit / Debit Card</option>
              <option value="MOCK_UPI">Mock UPI</option>
              <option value="MOCK_CASH">Mock Counter Cash</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-400">
              Demo payment succeeds immediately inside the server booking transaction.
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting || isExpired}
            className="w-full rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? 'Confirming Booking...'
              : `Pay ₹${Number(lock.estimatedTotal).toFixed(2)} & Confirm`}
          </button>
        </form>

        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-lg font-bold text-white">Order Summary</h2>
          <div className="space-y-2 text-sm text-slate-300">
            <p className="font-semibold text-white">{show.movie_title}</p>
            <p className="text-xs text-slate-400">
              {show.theatre_name} • {show.screen_name}
            </p>
            <p className="text-xs text-slate-400">{new Date(show.show_time).toLocaleString()}</p>
          </div>

          <div className="border-t border-slate-800 pt-4 text-sm">
            <div className="flex justify-between text-slate-300">
              <span>Seats ({seatLabels.length})</span>
              <span className="font-semibold text-amber-300">{seatLabels.join(', ')}</span>
            </div>
            <div className="mt-2 flex justify-between text-slate-400">
              <span>Price per seat</span>
              <span>₹{Number(lock.pricePerSeat).toFixed(2)}</span>
            </div>
            <div className="mt-4 flex justify-between border-t border-slate-800 pt-3 text-lg font-bold text-white">
              <span>Total</span>
              <span className="text-amber-400">₹{Number(lock.estimatedTotal).toFixed(2)}</span>
            </div>
          </div>

          <Link
            to={`/shows/${show.id}/seats`}
            className="block text-center text-xs text-slate-400 hover:text-amber-400"
          >
            Change Seats
          </Link>
        </div>
      </div>
    </div>
  );
}
