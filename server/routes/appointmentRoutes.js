// server/routes/appointmentRoutes.js
const express = require('express');
const router = express.Router();
const {
    createAppointmentPaymentOrder,
    verifyAppointmentPayment,
    getMyAppointments,
    getDoctorAppointments,
    getMyPatients,
    getMyDoctors,
    updateAppointmentStatus,
    cancelAppointment,

} = require('../controllers/appointmentController');
const verifyToken = require('../middlewares/authMiddleware');

router.post('/create-payment-order', verifyToken, createAppointmentPaymentOrder);
router.post('/verify-payment', verifyToken, verifyAppointmentPayment);
router.get('/my', verifyToken, getMyAppointments);
router.get('/doctor', verifyToken, getDoctorAppointments);
router.get('/my-patients', verifyToken, getMyPatients);
router.patch('/:id/status', verifyToken, updateAppointmentStatus);
router.patch('/:id/cancel', verifyToken, cancelAppointment);
router.get('/my-doctors', verifyToken, getMyDoctors);

module.exports = router;