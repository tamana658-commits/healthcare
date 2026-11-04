// server/routes/prescriptionRoutes.js
const express = require('express');
const router = express.Router();
const {
    savePrescription,
    getPrescriptionForAppointment,
    getMyPrescriptions,
} = require('../controllers/prescriptionController');
const verifyToken = require('../middlewares/authMiddleware');

router.post('/', verifyToken, savePrescription);
router.get('/my', verifyToken, getMyPrescriptions);
router.get('/appointment/:appointmentId', verifyToken, getPrescriptionForAppointment);

module.exports = router;