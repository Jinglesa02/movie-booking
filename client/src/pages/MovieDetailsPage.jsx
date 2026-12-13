import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { moviesApi } from '../api/moviesApi.js';
import StatusAlert from '../components/StatusAlert.jsx';

export default function MovieDetailsPage() {
  const { id } = useParams();
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    moviesApi
      .getMovieById(id)
      .then((data) => {
        if (active) setMovie(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load movie details');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading movie details...</div>;
  }

  if (error || !movie) {
    return (
      <div className="space-y-4">
        <StatusAlert type="error" message={error || 'Movie not found'} />
        <Link to="/" className="inline-block text-sm text-amber-400 hover:underline">
          ← Back to Movies
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Link to="/" className="inline-flex items-center text-sm text-slate-400 hover:text-amber-400">
        ← Back to Movies
      </Link>

      <div className="grid gap-8 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 md:grid-cols-[260px_1fr]">
        <img
          src={movie.poster_url}
          alt={movie.title}
          className="aspect-[2/3] w-full rounded-xl object-cover shadow-lg"
        />

        <div className="flex flex-col justify-between space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="rounded-full bg-amber-500/20 px-3 py-1 text-amber-300">
                {movie.genre}
              </span>
              <span className="rounded-full bg-slate-800 px-3 py-1">{movie.language}</span>
              <span className="rounded-full bg-slate-800 px-3 py-1">
                {movie.duration_minutes} mins
              </span>
            </div>

            <h1 className="mt-4 text-3xl font-bold text-white">{movie.title}</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{movie.description}</p>
          </div>

          <div className="flex flex-wrap gap-6 border-t border-slate-800 pt-4 text-sm">
            <div>
              <span className="text-slate-400">Ticket Price:</span>{' '}
              <span className="font-bold text-amber-400">₹{Number(movie.price).toFixed(2)}</span>
            </div>
            <div>
              <span className="text-slate-400">Screen Capacity:</span>{' '}
              <span className="font-semibold text-white">{movie.total_seats} seats</span>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold text-white">Available Showtimes</h2>

        {!movie.shows || movie.shows.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-400">
            No shows scheduled for this movie yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {movie.shows.map((show) => (
              <div
                key={show.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/80 p-5"
              >
                <div className="space-y-1">
                  <p className="text-base font-bold text-white">
                    {new Date(show.show_time).toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-400">
                    {show.theatre_name} • {show.screen_name} ({show.theatre_city})
                  </p>
                  <div className="flex items-center gap-3 pt-1 text-xs">
                    <span className="text-emerald-400">{show.available_seats} available</span>
                    <span className="text-slate-500">/ {show.total_seats} total</span>
                    <span className="font-semibold text-amber-400">
                      ₹{Number(show.price).toFixed(0)}
                    </span>
                  </div>
                </div>

                <Link
                  to={`/shows/${show.id}/seats`}
                  className="shrink-0 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
                >
                  Select Seats
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
