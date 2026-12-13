import { useCallback, useEffect, useState } from 'react';
import { bookingsApi } from '../api/bookingsApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import TicketCard from '../components/TicketCard.jsx';
import StatusAlert from '../components/StatusAlert.jsx';

export default function MyBookingsPage() {
  const { isAuthenticated, user } = useAuth();
  const [phone, setPhone] = useState(
    () => user?.phone || sessionStorage.getItem('last_customer_phone') || ''
  );
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchBookings = useCallback(async (lookupPhone) => {
    setLoading(true);
    setError('');
    try {
      const data = await bookingsApi.getMyBookings(lookupPhone?.trim() || '');
      setBookings(data);
    } catch (err) {
      setError(err.message || 'Failed to fetch bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchBookings('');
    } else if (phone) {
      fetchBookings(phone);
    }
  }, [isAuthenticated, fetchBookings]); // reload when auth state changes

  const handleLookup = (e) => {
    e.preventDefault();
    setNotice('');
    sessionStorage.setItem('last_customer_phone', phone.trim());
    fetchBookings(phone);
  };

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    setError('');
    setNotice('');
    try {
      const updated = await bookingsApi.cancelBooking(bookingId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setNotice(`Booking ${updated.booking_reference} cancelled and seats released.`);
    } catch (err) {
      setError(err.message || 'Failed to cancel booking');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">My Bookings</h1>
        <p className="text-sm text-slate-400">
          {isAuthenticated
            ? `Showing tickets for ${user.name} (${user.email}).`
            : 'Enter your booking phone number or sign in to view and cancel your tickets.'}
        </p>
      </div>

      {!isAuthenticated && (
        <form onSubmit={handleLookup} className="flex flex-wrap gap-3">
          <input
            type="tel"
            required
            minLength={7}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Enter customer phone number..."
            className="min-w-[240px] flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? 'Searching...' : 'Find Bookings'}
          </button>
        </form>
      )}

      <StatusAlert type="error" message={error} onClose={() => setError('')} />
      <StatusAlert type="success" message={notice} onClose={() => setNotice('')} />

      {bookings.length === 0 && !loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
          No bookings found yet.
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((booking) => (
            <TicketCard
              key={booking.id}
              booking={booking}
              onCancel={handleCancel}
              cancelling={cancellingId === booking.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
