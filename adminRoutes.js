const express = require('express');
const router = express.Router();
const { getDashboard, getAnalytics } = require('../controllers/adminController');
const auth = require('../middleware/authMiddleware');
const { isAdmin } = require('../middleware/roleMiddleware');

router.get('/dashboard', auth, isAdmin, getDashboard);
router.get('/analytics', auth, isAdmin, getAnalytics);

module.exports = router;
