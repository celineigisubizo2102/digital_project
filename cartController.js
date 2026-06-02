const { pool } = require('../config/db');

const getOrCreateCart = async (userId) => {
  const [rows] = await pool.query('SELECT cart_id FROM cart WHERE user_id = ?', [userId]);
  if (rows.length) return rows[0].cart_id;
  const [result] = await pool.query('INSERT INTO cart (user_id) VALUES (?)', [userId]);
  return result.insertId;
};

const calcTotals = (items) => {
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const vat      = Math.round(subtotal * 0.18);
  const shipping = subtotal > 500000 ? 0 : 5000;
  return { subtotal, vat, shipping, total: subtotal + vat + shipping };
};

// GET /api/cart
exports.getCart = async (req, res) => {
  try {
    const [items] = await pool.query(
      `SELECT ci.cart_item_id, ci.quantity,
              p.product_id, p.name, p.price, p.images, p.stock, p.category
       FROM cart c
       JOIN cart_items ci ON ci.cart_id = c.cart_id
       JOIN products  p  ON p.product_id = ci.product_id
       WHERE c.user_id = ?`,
      [req.user.user_id]
    );

    const mapped = items.map((i) => ({
      _id: i.cart_item_id,
      quantity: i.quantity,
      product_id: {
        _id: i.product_id,
        product_id: i.product_id,
        name: i.name,
        price: parseFloat(i.price),
        images: safeJSON(i.images, []),
        stock: i.stock,
        category: i.category,
      },
    }));

    res.json({ items: mapped, ...calcTotals(mapped.map((i) => ({ price: i.product_id.price, quantity: i.quantity }))) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/cart/add
exports.addToCart = async (req, res) => {
  const { productId, quantity = 1 } = req.body;
  try {
    const [pRows] = await pool.query('SELECT product_id, stock FROM products WHERE product_id = ?', [productId]);
    if (!pRows.length) return res.status(404).json({ error: 'Product not found.' });
    if (pRows[0].stock < quantity) return res.status(400).json({ error: 'Insufficient stock.' });

    const cartId = await getOrCreateCart(req.user.user_id);

    // Upsert: if already in cart, increment quantity
    await pool.query(
      `INSERT INTO cart_items (cart_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [cartId, productId, quantity]
    );

    const [[{ cnt }]] = await pool.query('SELECT COUNT(*) AS cnt FROM cart_items WHERE cart_id = ?', [cartId]);
    res.json({ message: 'Added to cart.', itemCount: cnt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/cart/update
exports.updateCart = async (req, res) => {
  const { productId, quantity } = req.body;
  try {
    const cartId = await getOrCreateCart(req.user.user_id);
    if (quantity <= 0) {
      await pool.query('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?', [cartId, productId]);
    } else {
      await pool.query('UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?', [quantity, cartId, productId]);
    }
    res.json({ message: 'Cart updated.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/cart/remove/:productId
exports.removeFromCart = async (req, res) => {
  try {
    const cartId = await getOrCreateCart(req.user.user_id);
    await pool.query('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?', [cartId, req.params.productId]);
    res.json({ message: 'Item removed.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/cart/clear
exports.clearCart = async (req, res) => {
  try {
    const cartId = await getOrCreateCart(req.user.user_id);
    await pool.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
    res.json({ message: 'Cart cleared.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

function safeJSON(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}
