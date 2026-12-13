export default function SeatMap({ seats, selectedSeatNumbers, onToggleSeat }) {
  // Group seats by row letter (e.g., A1 -> row A) while keeping seat_number order
  const rows = seats.reduce((acc, seat) => {
    const rowKey = seat.seat_label?.replace(/\d+$/, '') || 'R';
    if (!acc[rowKey]) acc[rowKey] = [];
    acc[rowKey].push(seat);
    return acc;
  }, {});

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      {/* Screen indicator */}
      <div className="mb-8 flex flex-col items-center">
        <div className="h-2 w-3/4 max-w-md rounded-t-full bg-gradient-to-r from-amber-500/20 via-amber-400 to-amber-500/20 shadow-[0_0_20px_rgba(245,158,11,0.35)]" />
        <span className="mt-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">
          Screen This Way
        </span>
      </div>

      {/* Seat Legend */}
      <div className="mb-6 flex flex-wrap items-center justify-center gap-5 text-xs text-slate-300">
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-emerald-500/60 bg-emerald-500/20" />
          <span>Available</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-amber-400 bg-amber-500" />
          <span>Selected</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-yellow-500/50 bg-yellow-500/30" />
          <span>Locked (5-min hold)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-rose-500/50 bg-rose-500/30" />
          <span>Booked</span>
        </div>
      </div>

      {/* Rows */}
      <div className="flex flex-col items-center gap-3 overflow-x-auto pb-2">
        {Object.entries(rows).map(([rowLabel, rowSeats]) => (
          <div key={rowLabel} className="flex items-center gap-2">
            <span className="w-6 text-center text-xs font-bold text-slate-400">{rowLabel}</span>
            <div className="flex gap-2">
              {rowSeats.map((seat) => {
                const isSelected = selectedSeatNumbers.includes(seat.seat_number);
                const isBooked = seat.status === 'BOOKED';
                const isLocked = seat.status === 'LOCKED';
                const disabled = isBooked || isLocked;

                let style =
                  'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer';
                if (isSelected) {
                  style =
                    'border-amber-300 bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/25 cursor-pointer';
                } else if (isLocked) {
                  style =
                    'border-yellow-500/40 bg-yellow-500/20 text-yellow-200/70 cursor-not-allowed';
                } else if (isBooked) {
                  style =
                    'border-rose-500/40 bg-rose-500/20 text-rose-300/60 cursor-not-allowed line-through';
                }

                return (
                  <button
                    key={seat.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onToggleSeat(seat.seat_number)}
                    title={`Seat ${seat.seat_label} (#${seat.seat_number}) — ${seat.status}`}
                    className={`flex h-9 w-10 items-center justify-center rounded-lg border text-xs transition ${style}`}
                  >
                    {seat.seat_label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
