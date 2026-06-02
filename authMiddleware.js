const jwt  = require('jsonwebtoken');
const { pool } = require('../config/db');

module.exports = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) throw new Error('No token');

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [rows] = await pool.query(
      'SELECT user_id, name, email, role, phone, address, is_active FROM users WHERE user_id = ?',
      [decoded.id]
    );
    if (!rows.length) throw new Error('User not found');

    req.user = rows[0];   // { user_id, name, email, role, ... }
    next();
  } catch {
    res.status(401).json({ error: 'Please authenticate.' });
  }
};
