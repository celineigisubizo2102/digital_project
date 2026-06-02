const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { pool } = require('../config/db');

const sign = (user) =>
  jwt.sign({ id: user.user_id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

// POST /api/auth/register
exports.register = async (req, res) => {
  const { name, email, password, role, phone, address } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: 'Name, email and password are required.' });

  try {
    const [exists] = await pool.query('SELECT user_id FROM users WHERE email = ?', [email]);
    if (exists.length) return res.status(409).json({ error: 'Email already registered.' });

    const hashed = await bcrypt.hash(password, 10);
    const safeRole = ['customer', 'seller', 'admin'].includes(role) ? role : 'customer';

    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role, phone, address) VALUES (?, ?, ?, ?, ?, ?)',
      [name, email, hashed, safeRole, phone || '', address || '']
    );

    const user = { user_id: result.insertId, name, email, role: safeRole };
    res.status(201).json({ message: 'Registration successful.', token: sign(user), user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password are required.' });

  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials.' });

    const user = rows[0];
    if (!user.is_active) return res.status(403).json({ error: 'Account is deactivated.' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid credentials.' });

    const safe = { user_id: user.user_id, name: user.name, email: user.email, role: user.role, phone: user.phone };
    res.json({ message: 'Login successful.', token: sign(user), user: safe });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/auth/profile
exports.getProfile = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT user_id, name, email, role, phone, address, is_active, created_at FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found.' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/auth/profile
exports.updateProfile = async (req, res) => {
  const { name, phone, address } = req.body;
  try {
    await pool.query(
      'UPDATE users SET name = ?, phone = ?, address = ? WHERE user_id = ?',
      [name, phone || '', address || '', req.user.user_id]
    );
    const [rows] = await pool.query(
      'SELECT user_id, name, email, role, phone, address, is_active FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    res.json({ message: 'Profile updated.', user: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
