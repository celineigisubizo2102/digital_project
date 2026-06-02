const express = require('express');
const router = express.Router();
const { sendMessage, getConversation, getContacts } = require('../controllers/chatController');
const auth = require('../middleware/authMiddleware');

router.post('/send', auth, sendMessage);
router.get('/contacts', auth, getContacts);
router.get('/:userId', auth, getConversation);

module.exports = router;
