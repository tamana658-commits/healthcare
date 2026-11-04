// server/routes/membershipRoutes.js
const express = require('express');
const router = express.Router();
const {
    createMembershipOrder,
    verifyMembershipPayment,
    cancelMembership,
    getMyMembership,
} = require('../controllers/membershipController');
const verifyToken = require('../middlewares/authMiddleware');

router.post('/create-payment-order', verifyToken, createMembershipOrder);
router.post('/verify-payment', verifyToken, verifyMembershipPayment);
router.patch('/cancel', verifyToken, cancelMembership);
router.get('/my', verifyToken, getMyMembership);

module.exports = router;