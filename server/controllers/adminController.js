// server/controllers/adminController.js
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Medicine = require('../models/Medicine');
const Analytics = require('../models/Analytics');
const Order = require('../models/Order');
const Appointment = require('../models/Appointment');
const LabBooking = require('../models/LabBooking');
const ContactMessage = require('../models/ContactMessage');
const { sendOrderStatusEmail, sendLabStatusEmail } = require('../services/emailService');

const PHONE_REGEX = /^\d{10}$/;
const MIN_PASSWORD_LENGTH = 6;

// FIXED — every OTHER controller in this app (doctorController,
// appointmentController, prescriptionController, availabilityController,
// cartController) independently checks req.user.role before doing
// anything, even though route-level requireRole('admin') middleware
// presumably already enforces it. This controller — arguably the most
// sensitive one, since it can permanently delete doctor accounts and
// mint new logins — had no such second check anywhere. Added the same
// inline `if (req.user.role !== 'admin')` guard to every function here,
// so a route-wiring mistake in routes.js (missing/misordered middleware)
// isn't the ONLY thing standing between a non-admin and these actions.

// Admin fills this in to create a login for a doctor. The doctor then logs
// in normally through /api/login with these credentials.
exports.registerDoctor = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can create doctor accounts.' });
        }

        const { name, email, phone, password, specialty, city } = req.body;

        if (!name || !email || !phone || !password) {
            return res.status(400).json({ message: 'All fields are required.' });
        }

        if (!PHONE_REGEX.test(phone)) {
            return res.status(400).json({ message: 'Phone number must be exactly 10 digits.' });
        }

        if (password.length < MIN_PASSWORD_LENGTH) {
            return res.status(400).json({
                message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
            });
        }

        const existingEmail = await User.findByEmail(email);
        if (existingEmail) {
            return res.status(409).json({ message: 'Email already registered.' });
        }

        const existingPhone = await User.findByPhone(phone);
        if (existingPhone) {
            return res.status(409).json({ message: 'Phone number already registered.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const doctor = await User.create({
            name,
            email,
            phone,
            password: hashedPassword,
            role: 'doctor',
            specialty: specialty || null,
            city: city || null,
        });

        res.status(201).json({ message: 'Doctor account created.', doctor });
    } catch (err) {
        console.error('Register doctor error:', err);
        res.status(500).json({ message: 'Server error while creating doctor account.' });
    }
};

// Admin adds a medicine so it shows up on the patient-facing Buy Medicines page.
exports.addMedicine = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can add medicines.' });
        }

        const { name, category, pack, price } = req.body;

        if (!name || !category || !pack || !price) {
            return res.status(400).json({ message: 'All fields are required.' });
        }

        if (isNaN(price) || Number(price) <= 0) {
            return res.status(400).json({ message: 'Price must be a positive number.' });
        }

        const medicine = await Medicine.create({ name, category, pack, price });

        res.status(201).json({ message: 'Medicine added.', medicine });
    } catch (err) {
        console.error('Add medicine error:', err);
        res.status(500).json({ message: 'Server error while adding medicine.' });
    }
};

// Admin-only — every doctor account that's ever been created.
exports.getAllDoctors = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can view this.' });
        }

        const doctors = await User.findAllDoctors();
        res.status(200).json({ doctors });
    } catch (err) {
        console.error('Get all doctors error:', err);
        res.status(500).json({ message: 'Server error while fetching doctors.' });
    }
};

// Admin-only. Deletes a doctor account ONLY if it has no appointments or
// prescriptions on record. A doctor with history can't be deleted, because
// that would erase patients' paid bookings and medical records (the
// database also refuses it). Guards against deleting a non-doctor.
exports.deleteDoctor = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can delete doctor accounts.' });
        }

        const doctor = await User.findById(req.params.id);
        if (!doctor || doctor.role !== 'doctor') {
            return res.status(404).json({ message: 'Doctor not found.' });
        }

        const appointmentCount = await User.countAppointmentsFor(req.params.id);
        const prescriptionCount = await User.countPrescriptionsFor(req.params.id);

        if (appointmentCount > 0 || prescriptionCount > 0) {
            return res.status(409).json({
                message: `Dr. ${doctor.name} has ${appointmentCount} appointment(s) and ${prescriptionCount} prescription(s) on record, so the account can't be deleted: that would erase patients' bookings, payments and medical records.`,
            });
        }

        await User.deleteById(req.params.id);

        res.status(200).json({ message: `Dr. ${doctor.name} deleted.` });
    } catch (err) {
        console.error('Delete doctor error:', err);
        res.status(500).json({ message: 'Server error while deleting doctor.' });
    }
};

// Admin-only dashboard stats. Analytics.getOverviewStats() already returns
// exactly the shape the frontend expects: { revenue: {...}, counts: {...} }.
exports.getDashboardStats = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can view this.' });
        }

        const stats = await Analytics.getOverviewStats();
        res.status(200).json(stats);
    } catch (err) {
        console.error('Get dashboard stats error:', err);
        res.status(500).json({ message: 'Server error while fetching dashboard stats.' });
    }
};

// Admin-only. Every order across every customer, for the admin
// dashboard's Orders tab. Unlike orderController.getMyOrders (scoped to
// req.user.user_id), this deliberately has no user filter — an admin
// needs to see everyone's orders, not just their own.
exports.getAllOrders = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can view this.' });
        }

        const orders = await Order.findAllWithCustomer();
        res.status(200).json({ orders });
    } catch (err) {
        console.error('Get all orders error:', err);
        res.status(500).json({ message: 'Server error while fetching orders.' });
    }
};

// Admin-only. Every appointment across every doctor and patient,
// for the admin dashboard's Appointments tab. Same reasoning as
// getAllOrders above — no owner filter, admin sees everything.
exports.getAllAppointments = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can view this.' });
        }

        const appointments = await Appointment.findAllForAdmin();
        res.status(200).json({ appointments });
    } catch (err) {
        console.error('Get all appointments error:', err);
        res.status(500).json({ message: 'Server error while fetching appointments.' });
    }
};

// NEW — Admin-only. Every lab test booking across every patient, for the
// admin dashboard's Lab Bookings tab. Same no-owner-filter reasoning as
// getAllOrders and getAllAppointments above.
exports.getAllLabBookings = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can view this.' });
        }

        const bookings = await LabBooking.findAllForAdmin();
        res.status(200).json({ bookings });
    } catch (err) {
        console.error('Get all lab bookings error:', err);
        res.status(500).json({ message: 'Server error while fetching lab bookings.' });
    }
};

// NEW — Admin-only. Every message submitted through the public Contact
// page. Same no-owner-filter reasoning as getAllOrders/getAllAppointments/
// getAllLabBookings above — a contact message has no "owner" concept at
// all (the sender may not even have an account), so this just returns
// everything, most recent first.
exports.getAllContactMessages = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can view this.' });
        }

        const messages = await ContactMessage.findAll();
        res.status(200).json({ messages });
    } catch (err) {
        console.error('Get all contact messages error:', err);
        res.status(500).json({ message: 'Server error while fetching contact messages.' });
    }
};

// Admin-only. Moves a PAID medicine order forward through delivery:
// processing -> shipped -> out_for_delivery -> delivered. It can only go
// forward (never back), and unpaid orders can't be shipped. The customer is
// emailed on every step.
const FULFILLMENT_STEPS = ['processing', 'shipped', 'out_for_delivery', 'delivered'];
const FULFILLMENT_LABELS = {
    processing: 'Processing',
    shipped: 'Shipped',
    out_for_delivery: 'Out for delivery',
    delivered: 'Delivered',
};

function cleanText(value, max) {
    return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null;
}

exports.updateOrderFulfillment = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can update orders.' });
        }

        const { status } = req.body;
        if (!FULFILLMENT_STEPS.includes(status)) {
            return res.status(400).json({
                message: `status must be one of: ${FULFILLMENT_STEPS.join(', ')}.`,
            });
        }

        const order = await Order.findById(req.params.id);
        if (!order) {
            return res.status(404).json({ message: 'Order not found.' });
        }
        if (order.status !== 'paid') {
            return res.status(409).json({ message: 'Only paid orders can be shipped.' });
        }

        const current = order.fulfillment_status || 'processing';
        if (FULFILLMENT_STEPS.indexOf(status) <= FULFILLMENT_STEPS.indexOf(current)) {
            return res.status(400).json({
                message: `This order is already "${FULFILLMENT_LABELS[current]}". It can only move forward.`,
            });
        }

        const updated = await Order.updateFulfillment(order.order_id, {
            status,
            courier: cleanText(req.body.courier, 60),
            tracking_number: cleanText(req.body.tracking_number, 100),
        });

        // Fire-and-forget: an email problem must never fail the update.
        const customer = await User.findById(order.user_id);
        if (customer) sendOrderStatusEmail({ customer, order: updated, status });

        res.status(200).json({
            message: `Order #${order.order_id} marked as ${FULFILLMENT_LABELS[status]}.`,
            order: updated,
        });
    } catch (err) {
        console.error('Update order fulfillment error:', err);
        res.status(500).json({ message: 'Server error while updating the order.' });
    }
};


// Admin-only. Moves a PAID lab booking forward: confirmed -> sample_collected
// -> completed. One step at a time, never backwards. (Cancelling stays with
// the patient, because it triggers the refund.)
const LAB_NEXT = { confirmed: 'sample_collected', sample_collected: 'completed' };
const LAB_LABELS = { sample_collected: 'Sample collected', completed: 'Completed' };

exports.updateLabBookingStatus = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can update lab bookings.' });
        }

        const { status } = req.body;
        const booking = await LabBooking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Lab booking not found.' });
        }

        const expected = LAB_NEXT[booking.status];
        if (!expected) {
            return res.status(409).json({
                message: `This booking is "${booking.status}" and cannot be moved forward.`,
            });
        }
        if (status !== expected) {
            return res.status(400).json({
                message: `The next step for this booking is "${LAB_LABELS[expected]}".`,
            });
        }
        if (booking.payment_status !== 'paid') {
            return res.status(409).json({ message: 'This booking has not been paid yet.' });
        }

        const updated = await LabBooking.updateStatus(booking.booking_id, status);
        sendLabStatusEmail({ booking: updated, status });

        res.status(200).json({
            message: `Lab booking #${booking.booking_id} marked as ${LAB_LABELS[status]}.`,
            booking: updated,
        });
    } catch (err) {
        console.error('Update lab booking status error:', err);
        res.status(500).json({ message: 'Server error while updating the lab booking.' });
    }
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clean = (v) => String(v ?? '').trim();

// Admin edits a doctor's details.
exports.updateDoctor = async (req, res) => {
    const doctor = await User.findById(req.params.id);
    if (!doctor || doctor.role !== 'doctor') return res.status(404).json({ message: 'Doctor not found.' });

    const name = clean(req.body.name);
    const email = clean(req.body.email);
    const phone = clean(req.body.phone);
    const specialty = clean(req.body.specialty) || null;
    const city = clean(req.body.city) || null;
    const fee = clean(req.body.consultation_fee);

    if (!name || !email || !phone) return res.status(400).json({ message: 'Name, email and phone are required.' });
    if (name.length > 100 || email.length > 150) return res.status(400).json({ message: 'Name or email is too long.' });
    if (!EMAIL_REGEX.test(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });
    if (!PHONE_REGEX.test(phone)) return res.status(400).json({ message: 'Phone number must be exactly 10 digits.' });
    if (fee !== '' && !(Number(fee) >= 0 && Number(fee) <= 100000)) {
        return res.status(400).json({ message: 'Fee must be between 0 and 100000.' });
    }

    const sameEmail = await User.findByEmail(email);
    if (sameEmail && sameEmail.user_id !== doctor.user_id) return res.status(409).json({ message: 'Email already registered.' });
    const samePhone = await User.findByPhone(phone);
    if (samePhone && samePhone.user_id !== doctor.user_id) return res.status(409).json({ message: 'Phone number already registered.' });

    await User.updateDoctorByAdmin(doctor.user_id, {
        name, email, phone, specialty, city,
        consultation_fee: fee === '' ? null : Number(fee),
    });
    res.json({ message: `Dr. ${name} updated.` });
};

// Disable (or re-enable) a doctor. A disabled doctor can't log in and can't be
// booked. Their history and existing appointments are kept.
exports.setDoctorStatus = async (req, res) => {
    const { active } = req.body;
    if (typeof active !== 'boolean') return res.status(400).json({ message: 'active must be true or false.' });

    const doctor = await User.findById(req.params.id);
    if (!doctor || doctor.role !== 'doctor') return res.status(404).json({ message: 'Doctor not found.' });

    await User.setActive(doctor.user_id, active);
    // Drop any live chat or video connection straight away.
    if (!active) req.app.get('io')?.in(`user_${doctor.user_id}`).disconnectSockets(true);

    res.json({ message: `Dr. ${doctor.name} ${active ? 'enabled' : 'disabled'}.` });
};

exports.updateMedicine = async (req, res) => {
    if (!(await Medicine.findById(req.params.id))) return res.status(404).json({ message: 'Medicine not found.' });

    const name = clean(req.body.name);
    const category = clean(req.body.category);
    const pack = clean(req.body.pack);
    const price = Number(req.body.price);
    if (!name || !category || !pack) return res.status(400).json({ message: 'All fields are required.' });
    if (!(price > 0 && price <= 1000000)) return res.status(400).json({ message: 'Price must be a positive number.' });

    const medicine = await Medicine.update(req.params.id, { name, category, pack, price });
    res.json({ message: `${name} updated.`, medicine });
};