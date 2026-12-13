import { movieService } from '../services/movieService.js';

export const movieController = {
  async listMovies(_req, res, next) {
    try {
      const movies = await movieService.listMovies();
      res.json({ success: true, data: movies });
    } catch (error) {
      next(error);
    }
  },

  async getMovieById(req, res, next) {
    try {
      const movie = await movieService.getMovieById(req.params.id);
      res.json({ success: true, data: movie });
    } catch (error) {
      next(error);
    }
  },

  async getMovieShows(req, res, next) {
    try {
      const result = await movieService.getMovieShows(req.params.id);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },

  async createMovie(req, res, next) {
    try {
      const movie = await movieService.createMovie(req.body);
      res.status(201).json({ success: true, data: movie });
    } catch (error) {
      next(error);
    }
  },

  async updateMovie(req, res, next) {
    try {
      const movie = await movieService.updateMovie(req.params.id, req.body);
      res.json({ success: true, data: movie });
    } catch (error) {
      next(error);
    }
  },

  async deleteMovie(req, res, next) {
    try {
      const result = await movieService.deleteMovie(req.params.id);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
};
