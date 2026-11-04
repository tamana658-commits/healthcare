// server/routes/doctorRoutes.js
const express = require('express');
const router = express.Router();
const {
    getAllDoctors,
    getOwnProfile,
    updateOwnProfile,
    getDoctorById,
} = require('../controllers/doctorController');
const verifyToken = require('../middlewares/authMiddleware');

router.get('/', getAllDoctors);
router.get('/profile', verifyToken, getOwnProfile);
router.put('/profile', verifyToken, updateOwnProfile);
// IMPORTANT: this must stay below '/profile' — Express matches routes in
// the order they're registered, and ':id' would otherwise swallow the
// literal '/profile' path (treating "profile" as if it were an id).
router.get('/:id', getDoctorById);

module.exports = router;