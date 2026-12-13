import { apiRequest } from './client.js';

export const moviesApi = {
  listMovies: () => apiRequest('/movies'),
  getMovieById: (movieId) => apiRequest(`/movies/${movieId}`),
  getMovieShows: (movieId) => apiRequest(`/movies/${movieId}/shows`),
};
