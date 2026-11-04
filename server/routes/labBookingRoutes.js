// server/routes/labBookingRoutes.js
const express = require('express');
const router = express.Router();
const {
    assignTest,
    schedulePayment,
    verifyBookingPayment,
    getMyBookings,
    getBookingById,
    cancelBooking,
} = require('../controllers/labBookingController');
const verifyToken = require('../middlewares/authMiddleware');
const requireRole = require('../middlewares/roleMiddleware');

// NEW — doctor assigns a test to a specific patient.
router.post('/assign', verifyToken, requireRole('doctor'), assignTest);

// NEW — patient schedules pickup + starts payment for an assigned booking.
router.patch('/:id/schedule', verifyToken, schedulePayment);

router.post('/verify-payment', verifyToken, verifyBookingPayment);
router.get('/my', verifyToken, getMyBookings);
router.get('/:id', verifyToken, getBookingById);
router.patch('/:id/cancel', verifyToken, cancelBooking);

module.exports = router;