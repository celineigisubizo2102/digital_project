const { pool } = require('../config/db');

// POST /api/chat/send
exports.sendMessage = async (req, res) => {
  const { receiver_id, message } = req.body;
  if (!receiver_id || !message)
    return res.status(400).json({ error: 'receiver_id and message are required.' });
  try {
    const [result] = await pool.query(
      'INSERT INTO messages (sender_id, receiver_id, message) VALUES (?, ?, ?)',
      [req.user.user_id, receiver_id, message]
    );
    res.status(201).json({ message: 'Message sent.', message_id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/chat/:userId  (conversation)
exports.getConversation = async (req, res) => {
  const { userId } = req.params;
  try {
    const [messages] = await pool.query(
      `SELECT m.*,
              s.name AS sender_name,
              r.name AS receiver_name
       FROM messages m
       JOIN users s ON s.user_id = m.sender_id
       JOIN users r ON r.user_id = m.receiver_id
       WHERE (m.sender_id = ? AND m.receiver_id = ?)
          OR (m.sender_id = ? AND m.receiver_id = ?)
       ORDER BY m.timestamp ASC`,
      [req.user.user_id, userId, userId, req.user.user_id]
    );

    // Mark as read
    await pool.query(
      'UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ? AND is_read = 0',
      [userId, req.user.user_id]
    );

    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/chat/contacts
exports.getContacts = async (req, res) => {
  try {
    // Latest message per conversation partner
    const [rows] = await pool.query(
      `SELECT m.message, m.timestamp,
              IF(m.sender_id = ?, m.receiver_id, m.sender_id) AS other_id,
              u.name AS other_name, u.role AS other_role
       FROM messages m
       JOIN users u ON u.user_id = IF(m.sender_id = ?, m.receiver_id, m.sender_id)
       WHERE m.sender_id = ? OR m.receiver_id = ?
       ORDER BY m.timestamp DESC`,
      [req.user.user_id, req.user.user_id, req.user.user_id, req.user.user_id]
    );

    // Deduplicate by other_id
    const seen = new Set();
    const contacts = [];
    for (const r of rows) {
      if (!seen.has(r.other_id)) {
        seen.add(r.other_id);
        contacts.push({
          user: { _id: r.other_id, user_id: r.other_id, name: r.other_name, role: r.other_role },
          lastMessage: r.message,
          timestamp: r.timestamp,
        });
      }
    }
    res.json(contacts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
