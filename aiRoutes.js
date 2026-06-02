const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/query', authMiddleware, aiController.processAIQuery);
router.get('/suggestions', aiController.getAISuggestions);

module.exports = router;