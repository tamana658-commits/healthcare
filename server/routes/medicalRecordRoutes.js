// server/routes/medicalRecordRoutes.js
const express = require('express');
const router = express.Router();
const c = require('../controllers/medicalRecordController');
const verifyToken = require('../middlewares/authMiddleware');
const requireRole = require('../middlewares/roleMiddleware');

router.get('/my', verifyToken, requireRole('patient'), c.getMine);
router.post('/', verifyToken, requireRole('patient'), c.create);
router.put('/:id', verifyToken, requireRole('patient'), c.update);
router.delete('/:id', verifyToken, requireRole('patient'), c.remove);
router.get('/patient/:patientId', verifyToken, requireRole('doctor'), c.getForPatient);

module.exports = router;