// server/routes/orderRoutes.js
const express = require('express');
const router = express.Router();
const {
    createPaymentOrder,
    verifyPayment,
    getMyOrders,
} = require('../controllers/orderController');
const verifyToken = require('../middlewares/authMiddleware');

router.post('/create-payment-order', verifyToken, createPaymentOrder);
router.post('/verify-payment', verifyToken, verifyPayment);
router.get('/my', verifyToken, getMyOrders);

module.exports = router;