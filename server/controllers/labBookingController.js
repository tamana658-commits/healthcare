// server/controllers/labBookingController.js
const crypto = require('crypto');
const Razorpay = require('razorpay');
const LabTest = require('../models/LabTest');
const LabBooking = require('../models/LabBooking');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const { refundPayment } = require('../services/refundService');
const { sendLabBookedEmails } = require('../services/emailService');

const razorpay = new Razorpay({
    key_id: process.env.Test_API_Key,
    key_secret: process.env.Test_Key_Secret,
});

const PHONE_REGEX = /^\d{10}$/;

// Doctor-only. Assigns one catalog test to one specific patient.
// No payment happens here — this just creates the "assigned" record.
// The patient later fills in a date/address and pays (schedulePayment
// below).
exports.assignTest = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can assign lab tests.' });
        }

        const { patient_id, test_id } = req.body;
        if (!patient_id || !test_id) {
            return res.status(400).json({ message: 'patient_id and test_id are required.' });
        }

        const patient = await User.findById(patient_id);
        if (!patient || patient.role !== 'patient') {
            return res.status(404).json({ message: 'Patient not found.' });
        }

        // A doctor may only assign tests to patients they actually have a
        // confirmed or completed appointment with, not to any account.
        const myPatients = await Appointment.findDistinctPatientsForDoctor(req.user.user_id);
        if (!myPatients.some((p) => String(p.patient_id) === String(patient_id))) {
            return res.status(403).json({ message: 'You can only assign tests to your own patients.' });
        }

        const test = await LabTest.findById(test_id);
        if (!test) {
            return res.status(404).json({ message: 'Lab test not found.' });
        }

        const booking = await LabBooking.createAssigned({
            patient_id,
            doctor_id: req.user.user_id,
            test_id: test.test_id,
            test_name: test.name,
            price: test.price,
        });

        res.status(201).json({ message: `${test.name} assigned to ${patient.name}.`, booking });
    } catch (err) {
        console.error('Assign lab test error:', err);
        res.status(500).json({ message: 'Server error while assigning lab test.' });
    }
};

// Patient-only. Fills in when/where they want the sample
// collected for a test their doctor already assigned, and starts a real
// Razorpay order for it. Only works on a booking that's still 'assigned'.
exports.schedulePayment = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can schedule their own bookings.' });
        }

        const { preferred_date, address, phone } = req.body;
        if (!preferred_date || !address || !phone) {
            return res.status(400).json({ message: 'preferred_date, address, and phone are required.' });
        }
        if (!PHONE_REGEX.test(phone)) {
            return res.status(400).json({ message: 'Phone number must be exactly 10 digits.' });
        }
        if (String(address).length > 255) {
            return res.status(400).json({ message: 'Address must be 255 characters or fewer.' });
        }

        const when = new Date(`${preferred_date}T00:00:00`);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (isNaN(when.getTime()) || when < today) {
            return res.status(400).json({ message: 'preferred_date must be a valid date, today or later.' });
        }

        const booking = await LabBooking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }
        if (String(booking.patient_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'This booking does not belong to you.' });
        }
        if (booking.status !== 'assigned') {
            return res.status(409).json({ message: `This booking is already ${booking.status} and can't be rescheduled here.` });
        }

        const amountInPaise = Math.round(Number(booking.price) * 100);

        const razorpayOrder = await razorpay.orders.create({
            amount: amountInPaise,
            currency: 'INR',
            receipt: `labtest_rcpt_${req.user.user_id}_${Date.now()}`,
        });

        await LabBooking.attachSchedule(booking.booking_id, {
            preferred_date,
            address,
            phone,
            razorpay_order_id: razorpayOrder.id,
        });

        res.status(200).json({
            key_id: process.env.Test_API_Key,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            razorpay_order_id: razorpayOrder.id,
        });
    } catch (err) {
        console.error('Schedule lab booking payment error:', err);
        res.status(500).json({ message: 'Server error while starting payment.' });
    }
};

// Patient-only — called by the Razorpay checkout popup's success handler.
// Same HMAC-SHA256 signature verification every other payment path in
// this app uses.
exports.verifyBookingPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ message: 'Missing payment details.' });
        }

        const booking = await LabBooking.findByRazorpayOrderId(razorpay_order_id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }
        if (String(booking.patient_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'This booking does not belong to you.' });
        }
        if (booking.payment_status === 'paid') {
            return res.status(200).json({ message: 'Booking confirmed.', booking });
        }
        if (booking.payment_status === 'refunded') {
            return res.status(409).json({
                message: 'This booking was cancelled and your payment was refunded.',
            });
        }

        const expectedSignature = crypto
            .createHmac('sha256', process.env.Test_Key_Secret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (expectedSignature !== razorpay_signature) {
            return res.status(400).json({ message: 'Payment verification failed.' });
        }

        // CHANGED — late-payment protection. markPaid only succeeds if the
        // booking is still 'assigned' and waiting for THIS payment. It
        // returns null if the patient cancelled while the popup was open.
        const updated = await LabBooking.markPaid(booking.booking_id, razorpay_payment_id, razorpay_order_id);

        if (!updated) {
            try {
                await refundPayment({
                    paymentId: razorpay_payment_id,
                    amountInRupees: booking.price,
                    reason: 'Payment arrived after the lab booking was cancelled',
                });
            } catch (err) {
                console.error(
                    `LATE PAYMENT REFUND FAILED for lab booking ${booking.booking_id}, payment ${razorpay_payment_id}:`,
                    err?.error?.description || err.message
                );
                return res.status(502).json({
                    message: `Your payment was received, but this booking is no longer active and the automatic refund failed. Please contact support and quote payment ID ${razorpay_payment_id}.`,
                });
            }

            await LabBooking.markLateRefunded(booking.booking_id, razorpay_payment_id);

            return res.status(409).json({
                message: 'This booking was cancelled before your payment finished. Your payment has been refunded (5–7 working days).',
            });
        }

        sendLabBookedEmails({ booking: updated });

        res.status(200).json({
            message: `Booking confirmed. ₹${updated.price} paid — our team will contact you to confirm sample pickup.`,
            booking: updated,
        });
    } catch (err) {
        console.error('Verify lab booking payment error:', err);
        res.status(500).json({ message: 'Server error while verifying payment.' });
    }
};

// Patient-only — their own booking history (assigned, scheduled, and
// past), for the My Lab Bookings page.
exports.getMyBookings = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can view this.' });
        }
        const bookings = await LabBooking.findByPatientId(req.user.user_id);
        res.status(200).json({ bookings });
    } catch (err) {
        console.error('Get my lab bookings error:', err);
        res.status(500).json({ message: 'Server error while fetching bookings.' });
    }
};

// Patient-only — a single booking of theirs, used by the scheduling page
// to show what test they're scheduling pickup for.
exports.getBookingById = async (req, res) => {
    try {
        const booking = await LabBooking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }
        if (String(booking.patient_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'This booking does not belong to you.' });
        }
        res.status(200).json({ booking });
    } catch (err) {
        console.error('Get lab booking error:', err);
        res.status(500).json({ message: 'Server error while fetching booking.' });
    }
};

// Patient-only — cancel a booking that's theirs, as long as it hasn't
// already had its sample collected or been completed. If it was paid, the
// refund goes through Razorpay FIRST; only when that succeeds is the
// booking marked cancelled/refunded in our database. If Razorpay rejects
// the refund, the booking is left exactly as it was.
exports.cancelBooking = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can cancel their own bookings.' });
        }

        const booking = await LabBooking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }
        if (String(booking.patient_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'You can only cancel your own bookings.' });
        }
        if (['completed', 'cancelled', 'sample_collected'].includes(booking.status)) {
            return res.status(400).json({ message: `Booking is already ${booking.status} and can no longer be cancelled.` });
        }

        if (booking.payment_status === 'paid') {
            try {
                await refundPayment({
                    paymentId: booking.razorpay_payment_id,
                    amountInRupees: booking.price,
                    reason: 'Lab booking cancelled by patient',
                });
            } catch (err) {
                console.error(
                    `Refund failed for lab booking ${booking.booking_id}:`,
                    err?.error?.description || err.message
                );
                return res.status(502).json({
                    message: 'We could not process the refund right now, so the booking was NOT cancelled. Please try again in a few minutes.',
                });
            }
        }

        const updated = await LabBooking.updateStatus(req.params.id, 'cancelled');

        const message = updated.payment_status === 'refunded'
            ? `Booking cancelled. Your ₹${updated.price} refund has been started and should reach your original payment method in about 5–7 working days.`
            : 'Booking cancelled.';

        res.status(200).json({ message, booking: updated });
    } catch (err) {
        console.error('Cancel lab booking error:', err);
        res.status(500).json({ message: 'Server error while cancelling booking.' });
    }
};