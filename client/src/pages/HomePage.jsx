import { useEffect, useState } from 'react';
import { moviesApi } from '../api/moviesApi.js';
import MovieCard from '../components/MovieCard.jsx';
import StatusAlert from '../components/StatusAlert.jsx';

export default function HomePage() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    moviesApi
      .listMovies()
      .then((data) => {
        if (active) setMovies(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load movies');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="space-y-8">
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          Now Showing
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Book Your Seats in Real Time
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Pick a movie, choose a showtime, lock your seats for 5 minutes, and get your confirmed
          ticket immediately.
        </p>
      </div>

      <StatusAlert type="error" message={error} />

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : movies.length === 0 && !error ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-slate-400">
          No movies available right now.
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {movies.map((movie) => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </div>
      )}
    </section>
  );
}
