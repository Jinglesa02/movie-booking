import { apiRequest } from './client.js';

export const adminApi = {
  createMovie: (payload) =>
    apiRequest('/movies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMovie: (id, payload) =>
    apiRequest(`/movies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteMovie: (id) =>
    apiRequest(`/movies/${id}`, {
      method: 'DELETE',
    }),
  listScreens: () => apiRequest('/admin/screens'),
  createShow: (payload) =>
    apiRequest('/shows', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listAllBookings: () => apiRequest('/admin/bookings'),
};
