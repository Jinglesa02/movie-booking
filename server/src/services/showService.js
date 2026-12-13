import { withTransaction } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import { movieRepository } from '../repositories/movieRepository.js';
import { showRepository } from '../repositories/showRepository.js';
import { seatRepository } from '../repositories/seatRepository.js';

export const showService = {
  async getShowSeats(showId) {
    const show = await showRepository.findById(showId);
    if (!show) {
      throw new AppError(404, `Show with id ${showId} not found`, 'SHOW_NOT_FOUND');
    }

    // Release any expired locks before returning the live seat map
    await seatRepository.releaseExpiredLocksForShow(showId);
    const seats = await seatRepository.findByShowId(showId);

    const summary = seats.reduce(
      (acc, seat) => {
        if (seat.status === 'AVAILABLE') acc.available += 1;
        else if (seat.status === 'LOCKED') acc.locked += 1;
        else if (seat.status === 'BOOKED') acc.booked += 1;
        return acc;
      },
      { total: seats.length, available: 0, locked: 0, booked: 0 }
    );

    return {
      show,
      summary,
      seats,
    };
  },

  async listScreens() {
    return showRepository.findAllScreens();
  },

  async createShow({ movieId, screenId, showTime, price }) {
    return withTransaction(async (client) => {
      const movie = await movieRepository.findById(movieId, client);
      if (!movie) {
        throw new AppError(404, `Movie with id ${movieId} not found`, 'MOVIE_NOT_FOUND');
      }

      const screen = await showRepository.findScreenById(screenId, client);
      if (!screen) {
        throw new AppError(404, `Screen with id ${screenId} not found`, 'SCREEN_NOT_FOUND');
      }

      const effectivePrice = price !== undefined ? price : Number(movie.price);
      const show = await showRepository.createShow(
        { movieId, screenId, showTime, price: effectivePrice },
        client
      );

      // Generate seats 1..screen.total_seats for the newly created show
      await seatRepository.createSeatsForShow(show.id, screen.total_seats, client);

      return showRepository.findById(show.id, client);
    });
  },

  async deleteShow(showId) {
    try {
      const deleted = await showRepository.deleteById(showId);
      if (!deleted) {
        throw new AppError(404, `Show with id ${showId} not found`, 'SHOW_NOT_FOUND');
      }
      return { deleted: true, id: showId };
    } catch (error) {
      if (error?.code === '23503') {
        throw new AppError(
          409,
          'Cannot delete show because it already has customer bookings',
          'SHOW_HAS_BOOKINGS'
        );
      }
      throw error;
    }
  },
};
