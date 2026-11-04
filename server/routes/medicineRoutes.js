// server/routes/medicineRoutes.js
const express = require('express');
const router = express.Router();
const { getAllMedicines, deleteMedicine } = require('../controllers/medicineController');
const verifyToken = require('../middlewares/authMiddleware');
const requireRole = require('../middlewares/roleMiddleware');

router.get('/', getAllMedicines);

// NEW — admin-only, TRUE DELETE (see medicineController.deleteMedicine
// for what this cascades into).
router.delete('/:id', verifyToken, requireRole('admin'), deleteMedicine);

module.exports = router;