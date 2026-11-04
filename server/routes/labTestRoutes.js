// server/routes/labTestRoutes.js
const express = require('express');
const router = express.Router();
const { getAllTests, addTest, deleteTest } = require('../controllers/labTestController');
const verifyToken = require('../middlewares/authMiddleware');
const requireRole = require('../middlewares/roleMiddleware');

router.get('/', getAllTests);

// CHANGED — adding a test is now doctor-only (was admin-only). Deleting
// stays open to either role, since a doctor may need to remove their own
// mistaken entry and an admin may need to moderate.
router.post('/', verifyToken, requireRole('doctor'), addTest);
router.delete('/:id', verifyToken, requireRole('doctor', 'admin'), deleteTest);

module.exports = router;