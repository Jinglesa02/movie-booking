import { AppError } from '../middleware/errorHandler.js';
import { movieRepository } from '../repositories/movieRepository.js';
import { showRepository } from '../repositories/showRepository.js';

export const movieService = {
  async listMovies() {
    return movieRepository.findAll();
  },

  async getMovieById(movieId) {
    const movie = await movieRepository.findById(movieId);
    if (!movie) {
      throw new AppError(404, `Movie with id ${movieId} not found`, 'MOVIE_NOT_FOUND');
    }
    const shows = await showRepository.findByMovieId(movieId);
    return { ...movie, shows };
  },

  async getMovieShows(movieId) {
    const movie = await movieRepository.findById(movieId);
    if (!movie) {
      throw new AppError(404, `Movie with id ${movieId} not found`, 'MOVIE_NOT_FOUND');
    }
    const shows = await showRepository.findByMovieId(movieId);
    return { movie, shows };
  },

  async createMovie(payload) {
    return movieRepository.create(payload);
  },

  async updateMovie(movieId, payload) {
    const updated = await movieRepository.update(movieId, payload);
    if (!updated) {
      throw new AppError(404, `Movie with id ${movieId} not found`, 'MOVIE_NOT_FOUND');
    }
    return updated;
  },

  async deleteMovie(movieId) {
    try {
      const deleted = await movieRepository.deleteById(movieId);
      if (!deleted) {
        throw new AppError(404, `Movie with id ${movieId} not found`, 'MOVIE_NOT_FOUND');
      }
      return { deleted: true, id: movieId };
    } catch (error) {
      if (error?.code === '23503') {
        throw new AppError(
          409,
          'Cannot delete movie because it has active bookings tied to its shows',
          'MOVIE_HAS_BOOKINGS'
        );
      }
      throw error;
    }
  },
};
