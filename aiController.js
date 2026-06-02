const aiService = require('../services/aiService');
const { pool } = require('../config/db');

// POST /api/ai/query
exports.processAIQuery = async (req, res) => {
  try {
    const { message } = req.body;
    const userId = req.user?.user_id;

    if (!message) return res.status(400).json({ error: 'Message is required.' });

    const response = await aiService.processQuery(message, userId);
    res.json({ success: true, ...response });
  } catch (error) {
    console.error('AI Query Error:', error);
    res.status(500).json({ error: 'AI service error.' });
  }
};

// GET /api/ai/suggestions?query=...
exports.getAISuggestions = async (req, res) => {
  try {
    const { query } = req.query;
    if (!query) return res.json({ suggestions: [] });

    const [products] = await pool.query(
      `SELECT product_id AS _id, name, price, category, images
       FROM products
       WHERE (name LIKE ? OR category LIKE ?) AND stock > 0
       LIMIT 6`,
      [`%${query}%`, `%${query}%`]
    );

    // Parse images JSON string
    const formatted = products.map(p => ({
      ...p,
      images: p.images ? JSON.parse(p.images) : [],
    }));

    res.json({ suggestions: formatted });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
