import { apiRequest } from './client.js';

export const bookingsApi = {
  createBooking: (payload) =>
    apiRequest('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getBookingById: (bookingId) => apiRequest(`/bookings/${bookingId}`),
  getMyBookings: (phone = '') => {
    const qs = phone ? `?phone=${encodeURIComponent(phone)}` : '';
    return apiRequest(`/bookings/me${qs}`);
  },
  cancelBooking: (bookingId) =>
    apiRequest(`/bookings/${bookingId}`, {
      method: 'DELETE',
    }),
};
