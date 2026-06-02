const { pool } = require('../config/db');
const { calcOrderTotals, generateOrderNumber } = require('../utils/helpers');

// POST /api/orders
exports.createOrder = async (req, res) => {
  const { shipping_address, payment_method } = req.body;
  if (!shipping_address || !payment_method)
    return res.status(400).json({ error: 'Shipping address and payment method are required.' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Fetch cart items
    const [cartRows] = await conn.query(
      `SELECT ci.quantity, p.product_id, p.name, p.price, p.stock
       FROM cart c
       JOIN cart_items ci ON ci.cart_id = c.cart_id
       JOIN products  p  ON p.product_id = ci.product_id
       WHERE c.user_id = ?`,
      [req.user.user_id]
    );
    if (!cartRows.length) { await conn.rollback(); return res.status(400).json({ error: 'Cart is empty.' }); }

    // Validate stock
    for (const item of cartRows) {
      if (item.stock < item.quantity) {
        await conn.rollback();
        return res.status(400).json({ error: `Insufficient stock for ${item.name}.` });
      }
    }

    const orderItems = cartRows.map((i) => ({ product_id: i.product_id, quantity: i.quantity, price: parseFloat(i.price) }));
    const { subtotal, vat, shipping, total } = calcOrderTotals(orderItems);
    const orderNumber = generateOrderNumber();

    // Insert order
    const [orderResult] = await conn.query(
      `INSERT INTO orders (order_number, user_id, subtotal, vat, shipping_fee, total_amount, shipping_address, payment_method)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderNumber, req.user.user_id, subtotal, vat, shipping, total, shipping_address, payment_method]
    );
    const orderId = orderResult.insertId;

    // Insert order items & deduct stock
    for (const item of orderItems) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderId, item.product_id, item.quantity, item.price]
      );
      await conn.query(
        'UPDATE products SET stock = stock - ?, sold_count = sold_count + ? WHERE product_id = ?',
        [item.quantity, item.quantity, item.product_id]
      );
    }

    // Payment record
    const payStatus  = payment_method === 'Cash' ? 'pending' : 'completed';
    const paidAt     = payment_method !== 'Cash' ? new Date() : null;
    const orderStatus = payment_method !== 'Cash' ? 'paid' : 'pending';

    await conn.query(
      `INSERT INTO payments (order_id, user_id, amount, method, status, paid_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [orderId, req.user.user_id, total, payment_method, payStatus, paidAt]
    );

    if (orderStatus === 'paid') {
      await conn.query('UPDATE orders SET status = ? WHERE order_id = ?', ['paid', orderId]);
    }

    // Clear cart
    await conn.query(
      `DELETE ci FROM cart_items ci JOIN cart c ON c.cart_id = ci.cart_id WHERE c.user_id = ?`,
      [req.user.user_id]
    );

    await conn.commit();
    res.status(201).json({
      message: 'Order placed successfully.',
      order: { order_id: orderId, order_number: orderNumber, total_amount: total, status: orderStatus, payment_method },
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
};

// GET /api/orders
exports.getOrders = async (req, res) => {
  try {
    let sql = `
      SELECT o.*, u.name AS user_name, u.email AS user_email
      FROM orders o
      JOIN users u ON u.user_id = o.user_id
    `;
    const params = [];
    if (req.user.role !== 'admin') { sql += ' WHERE o.user_id = ?'; params.push(req.user.user_id); }
    sql += ' ORDER BY o.created_at DESC';

    const [orders] = await pool.query(sql, params);

    // Attach items to each order
    for (const order of orders) {
      const [items] = await pool.query(
        `SELECT oi.*, p.name AS product_name, p.images
         FROM order_items oi
         JOIN products p ON p.product_id = oi.product_id
         WHERE oi.order_id = ?`,
        [order.order_id]
      );
      order.items = items.map((i) => ({
        ...i,
        product_id: { _id: i.product_id, name: i.product_name, images: safeJSON(i.images, []) },
      }));
    }

    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/orders/:id
exports.getOrderById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT o.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
       FROM orders o JOIN users u ON u.user_id = o.user_id
       WHERE o.order_id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Order not found.' });

    const order = rows[0];
    if (req.user.role !== 'admin' && order.user_id !== req.user.user_id)
      return res.status(403).json({ error: 'Not authorized.' });

    const [items] = await pool.query(
      `SELECT oi.*, p.name AS product_name, p.images, p.category
       FROM order_items oi JOIN products p ON p.product_id = oi.product_id
       WHERE oi.order_id = ?`,
      [order.order_id]
    );
    order.items = items.map((i) => ({
      ...i,
      product_id: { _id: i.product_id, name: i.product_name, images: safeJSON(i.images, []), category: i.category },
    }));

    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/orders/:id/status  (admin)
exports.updateOrderStatus = async (req, res) => {
  const { status, tracking_number } = req.body;
  const valid = ['pending','paid','processing','shipped','delivered','cancelled'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status.' });

  try {
    const sets = ['status = ?'];
    const params = [status];
    if (tracking_number) { sets.push('tracking_number = ?'); params.push(tracking_number); }
    params.push(req.params.id);

    const [result] = await pool.query(`UPDATE orders SET ${sets.join(', ')} WHERE order_id = ?`, params);
    if (!result.affectedRows) return res.status(404).json({ error: 'Order not found.' });
    res.json({ message: 'Order status updated.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

function safeJSON(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}
