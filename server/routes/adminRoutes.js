// server/routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const {
    registerDoctor,
    updateDoctor,
    setDoctorStatus,
    updateMedicine,
    addMedicine,
    getAllDoctors,
    deleteDoctor,
    getDashboardStats,
    getAllOrders,
    getAllAppointments,
    getAllLabBookings,
    getAllContactMessages,
    updateOrderFulfillment,
    updateLabBookingStatus,
} = require('../controllers/adminController');
const { adminCancelAppointment } = require('../controllers/appointmentController');
const verifyToken = require('../middlewares/authMiddleware');
const requireRole = require('../middlewares/roleMiddleware');

router.post('/doctors', verifyToken, requireRole('admin'), registerDoctor);
router.get('/doctors', verifyToken, requireRole('admin'), getAllDoctors);
router.delete('/doctors/:id', verifyToken, requireRole('admin'), deleteDoctor);
router.put('/doctors/:id', verifyToken, requireRole('admin'), updateDoctor);
router.patch('/doctors/:id/status', verifyToken, requireRole('admin'), setDoctorStatus);
router.put('/medicines/:id', verifyToken, requireRole('admin'), updateMedicine);
router.post('/medicines', verifyToken, requireRole('admin'), addMedicine);

router.get('/analytics', verifyToken, requireRole('admin'), getDashboardStats);

// Admin-wide drill-down views, backing the tabs in AdminDashboard.js.
router.get('/orders', verifyToken, requireRole('admin'), getAllOrders);
router.patch('/orders/:id/fulfillment', verifyToken, requireRole('admin'), updateOrderFulfillment);
router.get('/appointments', verifyToken, requireRole('admin'), getAllAppointments);
router.patch('/appointments/:id/cancel', verifyToken, requireRole('admin'), adminCancelAppointment);

// NEW — admin-wide view of every lab test booking, backing the Lab
// Bookings tab in AdminDashboard.js.
router.get('/lab-bookings', verifyToken, requireRole('admin'), getAllLabBookings);
router.patch('/lab-bookings/:id/status', verifyToken, requireRole('admin'), updateLabBookingStatus);

// NEW — admin-wide view of every message submitted through the public
// Contact page, backing the Contact Messages tab in AdminDashboard.js.
router.get('/contact-messages', verifyToken, requireRole('admin'), getAllContactMessages);

module.exports = router;