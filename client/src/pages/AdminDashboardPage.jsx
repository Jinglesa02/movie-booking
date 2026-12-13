import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { moviesApi } from '../api/moviesApi.js';
import { adminApi } from '../api/adminApi.js';
import StatusAlert from '../components/StatusAlert.jsx';

const emptyMovie = {
  title: '',
  description: '',
  posterUrl: '',
  durationMinutes: 130,
  language: 'English',
  genre: 'Action',
  totalSeats: 30,
  price: 200,
};

export default function AdminDashboardPage() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState('movies');
  const [movies, setMovies] = useState([]);
  const [screens, setScreens] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [movieForm, setMovieForm] = useState(emptyMovie);
  const [editingMovieId, setEditingMovieId] = useState(null);
  const [showForm, setShowForm] = useState({
    movieId: '',
    screenId: '',
    showTime: '',
    price: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [movieList, screenList, bookingList] = await Promise.all([
        moviesApi.listMovies(),
        adminApi.listScreens(),
        adminApi.listAllBookings(),
      ]);
      setMovies(movieList);
      setScreens(screenList);
      setBookings(bookingList);
      setShowForm((prev) => ({
        ...prev,
        movieId: prev.movieId || (movieList[0]?.id ? String(movieList[0].id) : ''),
        screenId: prev.screenId || (screenList[0]?.id ? String(screenList[0].id) : ''),
      }));
    } catch (err) {
      setError(err.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <h1 className="text-xl font-bold text-white">Admin Access Required</h1>
        <p className="mt-2 text-sm text-slate-400">
          Sign in with an administrator account to manage movies, shows, and bookings.
        </p>
        <Link
          to="/login"
          state={{ from: '/admin' }}
          className="mt-4 inline-block rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  const handleSaveMovie = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const payload = {
        ...movieForm,
        durationMinutes: Number(movieForm.durationMinutes),
        totalSeats: Number(movieForm.totalSeats),
        price: Number(movieForm.price),
      };
      if (editingMovieId) {
        await adminApi.updateMovie(editingMovieId, payload);
        setNotice('Movie updated successfully.');
      } else {
        await adminApi.createMovie(payload);
        setNotice('Movie created successfully.');
      }
      setMovieForm(emptyMovie);
      setEditingMovieId(null);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Failed to save movie');
    }
  };

  const handleEditMovie = (movie) => {
    setEditingMovieId(movie.id);
    setMovieForm({
      title: movie.title,
      description: movie.description || '',
      posterUrl: movie.poster_url || '',
      durationMinutes: movie.duration_minutes,
      language: movie.language,
      genre: movie.genre,
      totalSeats: movie.total_seats,
      price: movie.price,
    });
    setTab('movies');
  };

  const handleDeleteMovie = async (movieId) => {
    setError('');
    setNotice('');
    try {
      await adminApi.deleteMovie(movieId);
      setNotice('Movie deleted.');
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Could not delete movie');
    }
  };

  const handleCreateShow = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await adminApi.createShow({
        movieId: Number(showForm.movieId),
        screenId: Number(showForm.screenId),
        showTime: new Date(showForm.showTime).toISOString(),
        ...(showForm.price ? { price: Number(showForm.price) } : {}),
      });
      setNotice('Show scheduled and seats generated!');
      setShowForm((prev) => ({ ...prev, showTime: '', price: '' }));
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Failed to create show');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
          <p className="text-sm text-slate-400">
            Manage movies, schedule shows, and inspect all customer bookings.
          </p>
        </div>

        <div className="flex gap-2 rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800">
          {[
            { id: 'movies', label: `Movies (${movies.length})` },
            { id: 'shows', label: 'Add Show' },
            { id: 'bookings', label: `All Bookings (${bookings.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === item.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <StatusAlert type="error" message={error} onClose={() => setError('')} />
      <StatusAlert type="success" message={notice} onClose={() => setNotice('')} />

      {loading ? (
        <div className="py-10 text-center text-slate-400">Loading admin dashboard...</div>
      ) : tab === 'movies' ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <form
            onSubmit={handleSaveMovie}
            className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingMovieId ? 'Edit Movie' : 'Add New Movie'}
              </h2>
              {editingMovieId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMovieId(null);
                    setMovieForm(emptyMovie);
                  }}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <input
              type="text"
              required
              placeholder="Movie Title"
              value={movieForm.title}
              onChange={(e) => setMovieForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
            <textarea
              rows={2}
              placeholder="Description"
              value={movieForm.description}
              onChange={(e) => setMovieForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
            <input
              type="url"
              placeholder="Poster URL (optional)"
              value={movieForm.posterUrl}
              onChange={(e) => setMovieForm((p) => ({ ...p, posterUrl: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Genre"
                value={movieForm.genre}
                onChange={(e) => setMovieForm((p) => ({ ...p, genre: e.target.value }))}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
              <input
                type="text"
                required
                placeholder="Language"
                value={movieForm.language}
                onChange={(e) => setMovieForm((p) => ({ ...p, language: e.target.value }))}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Minutes</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={movieForm.durationMinutes}
                  onChange={(e) => setMovieForm((p) => ({ ...p, durationMinutes: e.target.value }))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Total Seats</label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  required
                  value={movieForm.totalSeats}
                  onChange={(e) => setMovieForm((p) => ({ ...p, totalSeats: e.target.value }))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Price (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={movieForm.price}
                  onChange={(e) => setMovieForm((p) => ({ ...p, price: e.target.value }))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              {editingMovieId ? 'Update Movie' : 'Create Movie'}
            </button>
          </form>

          <div className="space-y-3">
            {movies.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4"
              >
                <div>
                  <h3 className="font-bold text-white">{m.title}</h3>
                  <p className="text-xs text-slate-400">
                    {m.total_seats} seats • ₹{Number(m.price).toFixed(2)} • {m.show_count} show(s)
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleEditMovie(m)}
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMovie(m.id)}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'shows' ? (
        <form
          onSubmit={handleCreateShow}
          className="max-w-xl space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6"
        >
          <h2 className="text-lg font-bold text-white">Schedule New Show</h2>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Movie</label>
            <select
              required
              value={showForm.movieId}
              onChange={(e) => setShowForm((p) => ({ ...p, movieId: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            >
              {movies.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} (₹{Number(m.price).toFixed(0)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Screen</label>
            <select
              required
              value={showForm.screenId}
              onChange={(e) => setShowForm((p) => ({ ...p, screenId: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            >
              {screens.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.theatre_name} — {sc.screen_name} ({sc.total_seats} seats)
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Show Date & Time</label>
              <input
                type="datetime-local"
                required
                value={showForm.showTime}
                onChange={(e) => setShowForm((p) => ({ ...p, showTime: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Override Price (optional)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="Uses movie price"
                value={showForm.price}
                onChange={(e) => setShowForm((p) => ({ ...p, price: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            Schedule Show & Generate Seats
          </button>
        </form>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Movie</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No bookings recorded yet.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono text-xs text-amber-400">
                      {b.booking_reference}
                    </td>
                    <td className="px-4 py-3 font-medium text-white">{b.movie_title}</td>
                    <td className="px-4 py-3 text-slate-300">
                      {b.customer_name} ({b.customer_phone})
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {(b.seats || []).map((s) => s.seatLabel || s.seatNumber).join(', ')}
                    </td>
                    <td className="px-4 py-3 font-semibold text-white">
                      ₹{Number(b.total_amount).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          b.status === 'CANCELLED'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
