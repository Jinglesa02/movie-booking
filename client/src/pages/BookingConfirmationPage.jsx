import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { bookingsApi } from '../api/bookingsApi.js';
import TicketCard from '../components/TicketCard.jsx';
import StatusAlert from '../components/StatusAlert.jsx';

export default function BookingConfirmationPage() {
  const { id } = useParams();
  const location = useLocation();
  const [ticket, setTicket] = useState(location.state?.ticket || null);
  const [loading, setLoading] = useState(!location.state?.ticket);
  const [error, setError] = useState('');

  useEffect(() => {
    if (ticket) return;
    let active = true;
    bookingsApi
      .getBookingById(id)
      .then((data) => {
        if (active) setTicket(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load booking ticket');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, ticket]);

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading confirmation ticket...</div>;
  }

  if (error || !ticket) {
    return (
      <div className="space-y-4">
        <StatusAlert type="error" message={error || 'Ticket not found'} />
        <Link to="/" className="text-sm text-amber-400 hover:underline">
          ← Back to Movies
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
          Booking Confirmed
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">Your Movie Ticket Is Ready!</h1>
      </div>

      <TicketCard booking={ticket} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          Book Another Movie
        </Link>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            Print Ticket
          </button>
          <Link
            to="/my-bookings"
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            View My Bookings
          </Link>
        </div>
      </div>
    </div>
  );
}
