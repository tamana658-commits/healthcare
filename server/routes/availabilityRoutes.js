// server/routes/availabilityRoutes.js
const express = require('express');
const router = express.Router();
const {
    getMyAvailability,
    addAvailability,
    deleteAvailability,
    getAvailableSlots,
    getAvailableDays,
} = require('../controllers/availabilityController');
const verifyToken = require('../middlewares/authMiddleware');

// IMPORTANT: '/my' must stay above '/:doctorId/slots' would only matter if
// their path shapes could collide — they can't here ('/my' vs
// '/:doctorId/slots' have different segment counts) but keeping doctor-only
// routes grouped together above the public one for readability.
router.get('/my', verifyToken, getMyAvailability);
router.post('/', verifyToken, addAvailability);
router.delete('/:id', verifyToken, deleteAvailability);

// Public — no auth required, these are what the booking page's date/slot
// picker calls.
router.get('/:doctorId/days', getAvailableDays);
router.get('/:doctorId/slots', getAvailableSlots);

module.exports = router;