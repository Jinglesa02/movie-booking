import { Link } from 'react-router-dom';

export default function MovieCard({ movie }) {
  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 shadow-lg transition hover:-translate-y-0.5 hover:border-amber-500/50">
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-800">
        <img
          src={movie.poster_url}
          alt={movie.title}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute right-3 top-3 rounded-full bg-slate-950/85 px-3 py-1 text-xs font-semibold text-amber-400 ring-1 ring-amber-500/40">
          ₹{Number(movie.price).toFixed(0)} / seat
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
          <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">{movie.genre}</span>
          <span>•</span>
          <span>{movie.duration_minutes} min</span>
          <span>•</span>
          <span>{movie.language}</span>
        </div>

        <h2 className="text-xl font-bold text-white">{movie.title}</h2>
        <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-400">
          {movie.description || 'Experience this feature film in theatres near you.'}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
          <span>{movie.total_seats} seats per screen</span>
          <span>{movie.show_count || 0} show(s)</span>
        </div>

        <Link
          to={`/movies/${movie.id}`}
          className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
        >
          View Showtimes & Book
        </Link>
      </div>
    </div>
  );
}
