export const paymentRepository = {
  async createPayment(
    { bookingId, amount, paymentMethod = 'MOCK_CARD', transactionRef, status = 'SUCCESS' },
    client
  ) {
    const { rows } = await client.query(
      `INSERT INTO payments (
         booking_id,
         amount,
         payment_method,
         transaction_ref,
         status
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING
         id,
         booking_id,
         amount::FLOAT8 AS amount,
         payment_method,
         transaction_ref,
         status,
         paid_at`,
      [bookingId, amount, paymentMethod, transactionRef, status]
    );
    return rows[0];
  },

  async markRefundedByBookingId(bookingId, client) {
    const { rows } = await client.query(
      `UPDATE payments
       SET status = 'REFUNDED'
       WHERE booking_id = $1 AND status = 'SUCCESS'
       RETURNING id, status`,
      [bookingId]
    );
    return rows[0] || null;
  },
};
