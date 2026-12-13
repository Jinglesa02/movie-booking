export default function TicketCard({ booking, onCancel, cancelling = false }) {
  const isCancelled = booking.status === 'CANCELLED';
  const seats = Array.isArray(booking.seats) ? booking.seats : [];

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-slate-700 bg-slate-900/90 px-6 py-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">Booking Reference</p>
          <p className="font-mono text-lg font-bold text-amber-400">{booking.booking_reference}</p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            isCancelled
              ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
              : 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
          }`}
        >
          {booking.status}
        </span>
      </div>

      <div className="grid gap-6 p-6 md:grid-cols-2">
        <div className="space-y-2 text-sm">
          <h3 className="text-xl font-bold text-white">{booking.movie_title}</h3>
          <p className="text-slate-300">
            {booking.theatre_name} • {booking.screen_name}
          </p>
          <p className="text-slate-400">
            Showtime: {new Date(booking.show_time).toLocaleString()}
          </p>
          <div className="pt-2 text-slate-300">
            <span className="text-slate-400">Customer:</span> {booking.customer_name} (
            {booking.customer_phone})
          </div>
          {booking.transaction_ref && (
            <div className="text-xs text-slate-400">
              Payment Ref: <span className="font-mono text-slate-300">{booking.transaction_ref}</span> (
              {booking.payment_status})
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-xl bg-slate-950/60 p-4 ring-1 ring-slate-800">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Seats ({booking.total_seats})</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {seats.map((seat) => (
                <span
                  key={seat.seatNumber}
                  className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold text-amber-300"
                >
                  {seat.seatLabel || `#${seat.seatNumber}`}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between border-t border-slate-800 pt-3">
            <div>
              <p className="text-xs text-slate-400">
                {booking.total_seats} × ₹{Number(booking.price_per_seat).toFixed(2)}
              </p>
              <p className="text-2xl font-bold text-white">
                ₹{Number(booking.total_amount).toFixed(2)}
              </p>
            </div>

            {onCancel && !isCancelled && (
              <button
                type="button"
                disabled={cancelling}
                onClick={() => onCancel(booking.id)}
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                {cancelling ? 'Cancelling...' : 'Cancel Booking'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
