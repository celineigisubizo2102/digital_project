const { pool } = require('../config/db');

// GET /api/users  (admin)
exports.getAllUsers = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT user_id, name, email, role, phone, address, is_active, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/users/:id
exports.getUserById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT user_id, name, email, role, phone, address, is_active, created_at FROM users WHERE user_id = ?',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found.' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/users/:id  (admin)
exports.updateUser = async (req, res) => {
  const { name, email, role, phone, address, isActive } = req.body;
  try {
    const [result] = await pool.query(
      'UPDATE users SET name=?, email=?, role=?, phone=?, address=?, is_active=? WHERE user_id=?',
      [name, email, role, phone || '', address || '', isActive ? 1 : 0, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'User not found.' });
    res.json({ message: 'User updated.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/users/:id  (admin)
exports.deleteUser = async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM users WHERE user_id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'User not found.' });
    res.json({ message: 'User deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
