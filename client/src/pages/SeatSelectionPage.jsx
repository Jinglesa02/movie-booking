import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { showsApi } from '../api/showsApi.js';
import SeatMap from '../components/SeatMap.jsx';
import StatusAlert from '../components/StatusAlert.jsx';

export default function SeatSelectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locking, setLocking] = useState(false);
  const [error, setError] = useState('');

  const loadSeats = useCallback(async () => {
    try {
      const res = await showsApi.getShowSeats(id);
      setData(res);
      // Deselect any seat that is no longer available
      setSelectedSeats((prev) =>
        prev.filter((num) =>
          res.seats.some((s) => s.seat_number === num && s.status === 'AVAILABLE')
        )
      );
    } catch (err) {
      setError(err.message || 'Failed to load seats');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadSeats();
  }, [loadSeats]);

  const toggleSeat = (seatNumber) => {
    setError('');
    setSelectedSeats((prev) =>
      prev.includes(seatNumber)
        ? prev.filter((num) => num !== seatNumber)
        : [...prev, seatNumber].sort((a, b) => a - b)
    );
  };

  const handleLockAndProceed = async () => {
    if (selectedSeats.length === 0) return;
    setLocking(true);
    setError('');

    try {
      const lockResponse = await showsApi.lockSeats(id, { seatNumbers: selectedSeats });
      const checkoutState = {
        show: data.show,
        lock: lockResponse,
        seatNumbers: selectedSeats,
      };
      sessionStorage.setItem('pending_checkout', JSON.stringify(checkoutState));
      navigate('/checkout', { state: checkoutState });
    } catch (err) {
      setError(err.message || 'Could not lock selected seats');
      await loadSeats();
    } finally {
      setLocking(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading seat map...</div>;
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <StatusAlert type="error" message={error || 'Show not found'} />
        <Link to="/" className="text-sm text-amber-400 hover:underline">
          ← Back to Movies
        </Link>
      </div>
    );
  }

  const { show, summary, seats } = data;
  const pricePerSeat = Number(show.price);
  const estimatedTotal = selectedSeats.length * pricePerSeat;
  const selectedLabels = seats
    .filter((s) => selectedSeats.includes(s.seat_number))
    .map((s) => s.seat_label);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to={`/movies/${show.movie_id}`}
            className="text-xs text-slate-400 hover:text-amber-400"
          >
            ← Back to Showtimes
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-white">{show.movie_title}</h1>
          <p className="text-sm text-slate-400">
            {show.theatre_name} • {show.screen_name} • {new Date(show.show_time).toLocaleString()}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="rounded-lg bg-slate-900 px-3 py-1.5 text-emerald-400 ring-1 ring-slate-800">
            Available: {summary.available}
          </span>
          <span className="rounded-lg bg-slate-900 px-3 py-1.5 text-yellow-400 ring-1 ring-slate-800">
            Locked: {summary.locked}
          </span>
          <span className="rounded-lg bg-slate-900 px-3 py-1.5 text-rose-400 ring-1 ring-slate-800">
            Booked: {summary.booked}
          </span>
          <button
            type="button"
            onClick={loadSeats}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-slate-200 hover:bg-slate-700"
          >
            Refresh
          </button>
        </div>
      </div>

      <StatusAlert type="error" message={error} onClose={() => setError('')} />

      <SeatMap seats={seats} selectedSeatNumbers={selectedSeats} onToggleSeat={toggleSeat} />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">Selected Seats</p>
          <p className="mt-1 text-base font-semibold text-white">
            {selectedLabels.length > 0 ? selectedLabels.join(', ') : 'None selected'}
          </p>
          <p className="text-xs text-slate-400">
            {selectedSeats.length} seat(s) × ₹{pricePerSeat.toFixed(2)}
          </p>
        </div>

        <div className="flex items-center gap-5">
          <div className="text-right">
            <p className="text-xs text-slate-400">Total Amount</p>
            <p className="text-2xl font-bold text-amber-400">₹{estimatedTotal.toFixed(2)}</p>
          </div>

          <button
            type="button"
            disabled={selectedSeats.length === 0 || locking}
            onClick={handleLockAndProceed}
            className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {locking ? 'Locking Seats...' : 'Lock Seats & Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
}
