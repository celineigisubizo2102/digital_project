const { pool } = require('../config/db');

// GET /api/products  (public, paginated, filtered)
exports.getProducts = async (req, res) => {
  const { search, category, minPrice, maxPrice, sort, page = 1, limit = 12 } = req.query;

  let where = 'WHERE p.stock > 0';
  const params = [];

  if (search) {
    where += ' AND (p.name LIKE ? OR p.description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category) { where += ' AND p.category = ?'; params.push(category); }
  if (minPrice)  { where += ' AND p.price >= ?';  params.push(Number(minPrice)); }
  if (maxPrice)  { where += ' AND p.price <= ?';  params.push(Number(maxPrice)); }

  const sortMap = {
    price_asc:  'p.price ASC',
    price_desc: 'p.price DESC',
    newest:     'p.created_at DESC',
    popular:    'p.sold_count DESC',
  };
  const orderBy = sortMap[sort] || 'p.created_at DESC';

  const offset = (Number(page) - 1) * Number(limit);

  try {
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM products p ${where}`, params
    );

    const [products] = await pool.query(
      `SELECT p.*, u.name AS seller_name
       FROM products p
       LEFT JOIN users u ON p.seller_id = u.user_id
       ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [...params, Number(limit), offset]
    );

    // Parse JSON arrays stored as text
    const parsed = products.map(parseProduct);
    res.json({ products: parsed, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/products/all  (admin — includes out-of-stock)
exports.getAllProducts = async (req, res) => {
  try {
    const [products] = await pool.query(
      `SELECT p.*, u.name AS seller_name, u.email AS seller_email
       FROM products p
       LEFT JOIN users u ON p.seller_id = u.user_id
       ORDER BY p.created_at DESC`
    );
    res.json(products.map(parseProduct));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/products/categories
exports.getCategories = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT DISTINCT category FROM products ORDER BY category');
    res.json(rows.map((r) => r.category));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/products/:id
exports.getProductById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, u.name AS seller_name, u.email AS seller_email, u.phone AS seller_phone
       FROM products p
       LEFT JOIN users u ON p.seller_id = u.user_id
       WHERE p.product_id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Product not found.' });
    res.json(parseProduct(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/products
exports.createProduct = async (req, res) => {
  const { name, price, category, description, stock, tags, images } = req.body;
  if (!name || !price || !category || !description)
    return res.status(400).json({ error: 'Name, price, category and description are required.' });

  try {
    const [result] = await pool.query(
      `INSERT INTO products (name, price, category, description, stock, seller_id, tags, images)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name, price, category, description,
        stock || 0, req.user.user_id,
        JSON.stringify(tags || []),
        JSON.stringify(images || []),
      ]
    );
    res.status(201).json({ message: 'Product created.', product_id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/products/:id
exports.updateProduct = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM products WHERE product_id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Product not found.' });

    if (req.user.role !== 'admin' && rows[0].seller_id !== req.user.user_id)
      return res.status(403).json({ error: 'Not authorized.' });

    const { name, price, category, description, stock, tags, images } = req.body;
    const p = rows[0];

    await pool.query(
      `UPDATE products SET name=?, price=?, category=?, description=?, stock=?, tags=?, images=?
       WHERE product_id=?`,
      [
        name ?? p.name, price ?? p.price, category ?? p.category,
        description ?? p.description, stock ?? p.stock,
        JSON.stringify(tags ?? JSON.parse(p.tags || '[]')),
        JSON.stringify(images ?? JSON.parse(p.images || '[]')),
        req.params.id,
      ]
    );
    res.json({ message: 'Product updated.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/products/:id
exports.deleteProduct = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT seller_id FROM products WHERE product_id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Product not found.' });

    if (req.user.role !== 'admin' && rows[0].seller_id !== req.user.user_id)
      return res.status(403).json({ error: 'Not authorized.' });

    await pool.query('DELETE FROM products WHERE product_id = ?', [req.params.id]);
    res.json({ message: 'Product deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Helper — parse JSON text columns
function parseProduct(p) {
  return {
    ...p,
    _id: p.product_id,          // keep _id alias for frontend compatibility
    tags:   safeJSON(p.tags,   []),
    images: safeJSON(p.images, []),
  };
}
function safeJSON(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}
