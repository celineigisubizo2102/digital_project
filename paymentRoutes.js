const express = require('express');
const router = express.Router();
const { createPayment, getPaymentByOrder } = require('../controllers/paymentController');
const auth = require('../middleware/authMiddleware');

router.post('/', auth, createPayment);
router.get('/:orderId', auth, getPaymentByOrder);

module.exports = router;
