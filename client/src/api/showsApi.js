import { apiRequest } from './client.js';

export const showsApi = {
  getShowSeats: (showId) => apiRequest(`/shows/${showId}/seats`),
  lockSeats: (showId, { seatNumbers, lockToken = null }) =>
    apiRequest(`/shows/${showId}/lock-seats`, {
      method: 'POST',
      body: JSON.stringify({ seatNumbers, lockToken }),
    }),
};
