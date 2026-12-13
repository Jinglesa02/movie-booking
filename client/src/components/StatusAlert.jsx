export default function StatusAlert({ type = 'error', message, onClose }) {
  if (!message) return null;

  const styles =
    type === 'success'
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
      : type === 'warning'
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
        : 'border-rose-500/40 bg-rose-500/10 text-rose-200';

  return (
    <div className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${styles}`}>
      <span>{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="rounded px-2 py-0.5 text-xs font-semibold opacity-80 hover:opacity-100"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
