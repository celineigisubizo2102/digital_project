const { pool } = require('../config/db');

// POST /api/payments  (confirm cash payment)
exports.createPayment = async (req, res) => {
  const { order_id, method, transaction_ref } = req.body;
  try {
    const [orders] = await pool.query('SELECT order_id FROM orders WHERE order_id = ?', [order_id]);
    if (!orders.length) return res.status(404).json({ error: 'Order not found.' });

    await pool.query(
      `INSERT INTO payments (order_id, user_id, amount, method, status, transaction_ref, paid_at)
       SELECT ?, user_id, total_amount, ?, 'completed', ?, NOW()
       FROM orders WHERE order_id = ?
       ON DUPLICATE KEY UPDATE status='completed', transaction_ref=VALUES(transaction_ref), paid_at=NOW()`,
      [order_id, method, transaction_ref || '', order_id]
    );

    await pool.query("UPDATE orders SET status = 'paid' WHERE order_id = ?", [order_id]);
    res.json({ message: 'Payment confirmed.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/payments/:orderId
exports.getPaymentByOrder = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM payments WHERE order_id = ?', [req.params.orderId]);
    if (!rows.length) return res.status(404).json({ error: 'Payment not found.' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
