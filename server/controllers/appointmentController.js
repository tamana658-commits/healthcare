// server/controllers/appointmentController.js
const crypto = require('crypto');
const Razorpay = require('razorpay');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const DoctorAvailability = require('../models/DoctorAvailability');
const { sendAppointmentBookedEmails, sendAppointmentStatusEmails } = require('../services/emailService');
const { syncAppointmentBooked, syncAppointmentCancelled } = require('../services/googleCalendarService');
const { refundPayment } = require('../services/refundService');

const razorpay = new Razorpay({
    key_id: process.env.Test_API_Key,
    key_secret: process.env.Test_Key_Secret,
});

const REFUND_FAILED_MESSAGE =
    'We could not process the refund right now, so the appointment was NOT cancelled. Please try again in a few minutes.';

// If this appointment was paid, send the money back through Razorpay FIRST.
// Returns true when it's safe to go ahead and cancel (nothing to refund, or
// the refund worked). Returns false when the refund failed — the caller
// must stop and leave the appointment untouched.
async function refundIfPaid(appointment, reason) {
    if (appointment.payment_status !== 'paid') return true;
    try {
        await refundPayment({
            paymentId: appointment.razorpay_payment_id,
            amountInRupees: appointment.amount_paid,
            reason,
        });
        return true;
    } catch (err) {
        console.error(
            `Refund failed for appointment ${appointment.appointment_id}:`,
            err?.error?.description || err.message
        );
        return false;
    }
}

// Patient-only — starts booking a new appointment. Two outcomes:
//   1. Doctor has no consultation_fee set -> books immediately, no payment
//      step at all. Response has booked: true and the finished appointment.
//   2. Doctor has a fee -> creates a real Razorpay order for that amount
//      and inserts the appointment with payment_status = 'created'. The
//      frontend then opens the Razorpay checkout popup with the returned
//      details; the appointment doesn't become 'paid' until verifyAppointmentPayment
//      confirms it below. Same two-step pattern orderController uses for
//      medicine checkout.
exports.createAppointmentPaymentOrder = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can book appointments.' });
        }

        const { doctor_id, scheduled_at, reason } = req.body;
        if (!doctor_id || !scheduled_at) {
            return res.status(400).json({ message: 'doctor_id and scheduled_at are required.' });
        }
        // 'in_person' (default) or 'online'.
        const consultation_mode = req.body.consultation_mode === undefined ? 'in_person' : req.body.consultation_mode;
        if (!['in_person', 'online'].includes(consultation_mode)) {
            return res.status(400).json({ message: 'consultation_mode must be "in_person" or "online".' });
        }
        if (reason && String(reason).length > 255) {
            return res.status(400).json({ message: 'Reason must be 255 characters or fewer.' });
        }

        // Strict local-time format: YYYY-MM-DDTHH:MM (optionally :SS). Anything
        // else (timezone suffixes, non-strings) is rejected so the date/time
        // we validate is exactly the one we store.
        const SCHEDULED_AT_RE = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
        const match = typeof scheduled_at === 'string' ? SCHEDULED_AT_RE.exec(scheduled_at) : null;
        if (!match) {
            return res.status(400).json({ message: 'scheduled_at must be in YYYY-MM-DDTHH:MM format.' });
        }
        const when = new Date(scheduled_at);
        if (isNaN(when.getTime()) || when <= new Date()) {
            return res.status(400).json({ message: 'scheduled_at must be a valid future date and time.' });
        }

        const doctor = await User.findById(doctor_id);
        if (!doctor || doctor.role !== 'doctor') {
            return res.status(404).json({ message: 'Doctor not found.' });
        }
        // Same rule the public doctor list uses — you can't book a doctor
        // patients can't even see yet.
        if (!doctor.specialty || !doctor.city) {
            return res.status(400).json({ message: 'This doctor has not completed their profile yet.' });
        }

        // Verify scheduled_at actually falls on one of the doctor's real
        // bookable slots (their weekly availability windows, minus
        // anything already taken). This is the enforcement half of
        // calendar-based scheduling; the slot picker on the frontend only
        // ever offers times this same check would allow, but we never
        // trust the client — the same rule as every other write path in
        // this app (ownership, payment signatures, etc.).
        //
        // NOTE: this checks-then-inserts, so it doesn't fully close a race
        // where two patients submit the exact same slot in the same
        // instant — a fully airtight fix needs a DB-level constraint,
        // which is a further improvement, not implemented here.
        const dateStr = match[1];
        const timeStr = `${match[2]}:${match[3]}:${match[4] || '00'}`; // "HH:MM:SS"
        if (when.getFullYear() !== Number(dateStr.slice(0, 4))
            || when.getMonth() + 1 !== Number(dateStr.slice(5, 7))
            || when.getDate() !== Number(dateStr.slice(8, 10))) {
            return res.status(400).json({ message: 'scheduled_at is not a real calendar date.' });
        }
        const bookableSlots = await DoctorAvailability.getBookableSlots(doctor_id, dateStr);
        if (!bookableSlots.includes(timeStr)) {
            return res.status(409).json({ message: 'That time is no longer available. Please pick another slot.' });
        }

        // No fee set -> skip payment entirely, book right away like before.
        // A fee of 0 counts as free too (Razorpay rejects a 0-rupee order).
        if (doctor.consultation_fee == null || Number(doctor.consultation_fee) <= 0) {
            const appointment = await Appointment.create({
                patient_id: req.user.user_id,
                doctor_id,
                scheduled_at,
                reason,
                amount_paid: null,
                consultation_mode,
            });

            // Booking is final the moment this row exists — fire the three
            // notification emails (patient/doctor/admin). Fire-and-forget:
            // emailService never throws, so a mail outage can't affect the
            // response below.
            sendAppointmentBookedEmails({
                appointment,
                patient: { name: appointment.patient_name, email: appointment.patient_email },
                doctor: { name: appointment.doctor_name, email: appointment.doctor_email, specialty: appointment.doctor_specialty },
            });

            // Also put it on Google Calendar (fire-and-forget, never throws).
            syncAppointmentBooked({
                appointment,
                patient: { name: appointment.patient_name, email: appointment.patient_email },
                doctor: { name: appointment.doctor_name, email: appointment.doctor_email, specialty: appointment.doctor_specialty },
            });

            return res.status(201).json({
                booked: true,
                message: 'Appointment booked.',
                appointment,
            });
        }

        // Fee set -> real Razorpay order first, same amount-in-paise rule
        // orderController uses for medicine checkout.
        const amountInPaise = Math.round(Number(doctor.consultation_fee) * 100);

        const razorpayOrder = await razorpay.orders.create({
            amount: amountInPaise,
            currency: 'INR',
            receipt: `appt_rcpt_${req.user.user_id}_${Date.now()}`,
        });

        const appointment = await Appointment.createWithPayment({
            patient_id: req.user.user_id,
            doctor_id,
            scheduled_at,
            reason,
            amount_paid: doctor.consultation_fee,
            razorpay_order_id: razorpayOrder.id,
            consultation_mode,
        });

        // NOTE: no email here on purpose — this appointment is only a
        // payment HOLD (payment_status = 'created') until the patient
        // actually finishes paying. Notifying now would email everyone
        // for bookings that might never complete. The real notification
        // fires from verifyAppointmentPayment below, once payment is
        // confirmed.

        res.status(200).json({
            booked: false,
            appointment_id: appointment.appointment_id,
            key_id: process.env.Test_API_Key,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            razorpay_order_id: razorpayOrder.id,
        });
    } catch (err) {
        // The database has a unique rule on (doctor, active time slot), so if
        // two patients grab the same slot at the same instant, the second
        // insert is refused here instead of creating a double booking.
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'That time was just taken by someone else. Please pick another slot.' });
        }
        console.error('Create appointment payment order error:', err);
        res.status(500).json({ message: 'Server error while starting payment.' });
    }
};

// Patient-only — called by the Razorpay checkout popup's success handler.
// This is the ONLY place an appointment's payment_status is allowed to
// become 'paid'. The signature proves the payment response genuinely came
// from Razorpay and wasn't forged by someone calling this endpoint
// directly with fake IDs — same recipe orderController.verifyPayment uses.
exports.verifyAppointmentPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ message: 'Missing payment details.' });
        }

        const appointment = await Appointment.findByRazorpayOrderId(razorpay_order_id);
        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found.' });
        }
        if (String(appointment.patient_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'This appointment does not belong to you.' });
        }
        if (appointment.payment_status === 'paid') {
            return res.status(200).json({ message: 'Appointment booked.', appointment });
        }
        if (appointment.payment_status === 'refunded') {
            return res.status(409).json({
                message: 'This booking expired and your payment was refunded. Please book again.',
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
        // appointment is still a live hold (not cancelled, inside the
        // 15-minute window). It returns null otherwise.
        const updated = await Appointment.markPaid(appointment.appointment_id, razorpay_payment_id);

        if (!updated) {
            // Too late — the slot is no longer ours to promise. Give the
            // money back instead of keeping it for a booking that can't happen.
            try {
                await refundPayment({
                    paymentId: razorpay_payment_id,
                    amountInRupees: appointment.amount_paid,
                    reason: 'Payment arrived after the appointment hold expired or was cancelled',
                });
            } catch (err) {
                console.error(
                    `LATE PAYMENT REFUND FAILED for appointment ${appointment.appointment_id}, payment ${razorpay_payment_id}:`,
                    err?.error?.description || err.message
                );
                return res.status(502).json({
                    message: `Your payment was received, but this appointment is no longer available and the automatic refund failed. Please contact support and quote payment ID ${razorpay_payment_id}.`,
                });
            }

            await Appointment.markLateRefunded(appointment.appointment_id, razorpay_payment_id);

            return res.status(409).json({
                message: 'Sorry, this appointment slot expired before your payment finished. Your payment has been refunded (5–7 working days). Please book again.',
            });
        }

        // Payment is verified and the booking is final. `updated` comes from
        // the shared fetchById join, so it already carries patient/doctor
        // names and emails; no extra lookups needed.
        sendAppointmentBookedEmails({
            appointment: updated,
            patient: { name: updated.patient_name, email: updated.patient_email },
            doctor: { name: updated.doctor_name, email: updated.doctor_email, specialty: updated.doctor_specialty },
        });

        // Also put it on Google Calendar (fire-and-forget, never throws).
        syncAppointmentBooked({
            appointment: updated,
            patient: { name: updated.patient_name, email: updated.patient_email },
            doctor: { name: updated.doctor_name, email: updated.doctor_email, specialty: updated.doctor_specialty },
        });

        res.status(200).json({
            message: `Appointment booked. ₹${updated.amount_paid} charged as advance payment.`,
            appointment: updated,
        });
    } catch (err) {
        console.error('Verify appointment payment error:', err);
        res.status(500).json({ message: 'Server error while verifying payment.' });
    }
};

// Patient-only — every appointment belonging to the logged-in patient.
exports.getMyAppointments = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can view this.' });
        }
        const appointments = await Appointment.findByPatientId(req.user.user_id);
        res.status(200).json({ appointments });
    } catch (err) {
        console.error('Get my appointments error:', err);
        res.status(500).json({ message: 'Server error while fetching appointments.' });
    }
};

// Doctor-only — every appointment belonging to the logged-in doctor.
exports.getDoctorAppointments = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can view this.' });
        }
        const appointments = await Appointment.findByDoctorId(req.user.user_id);
        res.status(200).json({ appointments });
    } catch (err) {
        console.error('Get doctor appointments error:', err);
        res.status(500).json({ message: 'Server error while fetching appointments.' });
    }
};

// Doctor-only. Every patient this doctor has ever had an
// appointment with, deduplicated. Used to populate the "assign a lab
// test" picker in DoctorLabTests.js — a doctor can only assign to
// someone who's actually been their patient.
exports.getMyPatients = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can view this.' });
        }
        const patients = await Appointment.findDistinctPatientsForDoctor(req.user.user_id);
        res.status(200).json({ patients });
    } catch (err) {
        console.error('Get my patients error:', err);
        res.status(500).json({ message: 'Server error while fetching patients.' });
    }
};

const DOCTOR_ALLOWED_STATUSES = ['confirmed', 'completed', 'cancelled'];

// Which current-status -> new-status moves are valid. Anything else is
// rejected so an appointment's history can't be corrupted (for example
// jumping from 'pending' straight to 'completed', or reviving a
// cancelled one).
const VALID_TRANSITIONS = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['completed', 'cancelled'],
    completed: [],
    cancelled: [],
};

// Patient-only — the doctors this patient has had appointments with,
// used to restrict who a patient is allowed to message.
exports.getMyDoctors = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can view this.' });
        }
        const doctors = await Appointment.findDistinctDoctorsForPatient(req.user.user_id);
        res.status(200).json({ doctors });
    } catch (err) {
        console.error('Get my doctors error:', err);
        res.status(500).json({ message: 'Server error while fetching doctors.' });
    }
};

// Doctor-only — confirm / complete / cancel (decline) an appointment that
// is theirs. If a doctor declines a PAID appointment, the money is sent
// back through Razorpay first; if that fails, the appointment is left as
// it was so the patient is never marked "refunded" without getting money.
exports.updateAppointmentStatus = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can update appointment status.' });
        }

        const { status } = req.body;
        if (!DOCTOR_ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ message: 'status must be confirmed, completed, or cancelled.' });
        }

        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found.' });
        }
        if (String(appointment.doctor_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'You can only manage your own appointments.' });
        }

        // An unpaid hold isn't a real booking yet — the patient may still be
        // at the payment screen. Doctors can't act on it.
        if (appointment.payment_status === 'created') {
            return res.status(409).json({ message: 'This appointment is awaiting payment and cannot be changed yet.' });
        }

        const allowedNext = VALID_TRANSITIONS[appointment.status] || [];
        if (!allowedNext.includes(status)) {
            return res.status(409).json({
                message: `Cannot change an appointment from "${appointment.status}" to "${status}".`,
            });
        }

        if (status === 'cancelled') {
            const refundOk = await refundIfPaid(appointment, 'Declined by doctor');
            if (!refundOk) {
                return res.status(502).json({ message: REFUND_FAILED_MESSAGE });
            }
        }

        const updated = await Appointment.updateStatus(req.params.id, status);

        // A cancelled appointment is removed from Google Calendar too.
        if (status === 'cancelled') syncAppointmentCancelled(appointment);

        sendAppointmentStatusEmails({ appointment: updated, status, cancelledBy: 'doctor' });

        const message = updated.payment_status === 'refunded'
            ? `Appointment cancelled. ₹${updated.amount_paid} has been refunded to the patient.`
            : 'Appointment updated.';

        res.status(200).json({ message, appointment: updated });
    } catch (err) {
        console.error('Update appointment status error:', err);
        res.status(500).json({ message: 'Server error while updating appointment.' });
    }
};

// Patient-only — cancel an appointment that is theirs. If it was paid,
// the refund goes through Razorpay first; only when that succeeds does the
// appointment become cancelled/refunded in our database.
exports.cancelAppointment = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can cancel their own appointments.' });
        }

        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found.' });
        }
        if (String(appointment.patient_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'You can only cancel your own appointments.' });
        }
        if (appointment.status === 'cancelled' || appointment.status === 'completed') {
            return res.status(400).json({ message: `Appointment is already ${appointment.status}.` });
        }

        const refundOk = await refundIfPaid(appointment, 'Cancelled by patient');
        if (!refundOk) {
            return res.status(502).json({ message: REFUND_FAILED_MESSAGE });
        }

        const updated = await Appointment.updateStatus(req.params.id, 'cancelled');

        // Remove it from Google Calendar too.
        syncAppointmentCancelled(appointment);

        // An unpaid hold was never announced as a booking, so stay quiet about it.
        if (appointment.payment_status !== 'created') {
            sendAppointmentStatusEmails({ appointment: updated, status: 'cancelled', cancelledBy: 'patient' });
        }

        const message = updated.payment_status === 'refunded'
            ? `Appointment cancelled. Your ₹${updated.amount_paid} refund has been started and should reach your original payment method in about 5–7 working days.`
            : 'Appointment cancelled.';

        res.status(200).json({ message, appointment: updated });
    } catch (err) {
        console.error('Cancel appointment error:', err);
        res.status(500).json({ message: 'Server error while cancelling appointment.' });
    }
};

// ---- Video consultation -------------------------------------------------
// Online appointments get a video room. Patient and doctor can both join from
// VIDEO_OPENS_MINUTES_BEFORE minutes before the start time until 3 hours after,
// once the doctor has confirmed. The call itself runs directly between the two
// browsers (see services/videoSignaling.js); this endpoint only tells the page
// who is in the consultation and whether the room is upcoming, open or ended.
// Change VIDEO_OPENS_MINUTES_BEFORE here, or in .env, and also OPENS_BEFORE_MIN in
// client/src/components/Video/JoinVideoButton.js so the button color agrees.
const VIDEO_OPENS_MINUTES_BEFORE = Number(process.env.VIDEO_OPENS_MINUTES_BEFORE) || 1;
const VIDEO_CLOSES_MINUTES_AFTER = 180;

// Patient or doctor of THIS appointment only. Returns who is in the
// consultation and whether the room is 'upcoming', 'open' or 'ended'.
exports.getVideoLink = async (req, res) => {
    try {
        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found.' });
        }
        const uid = String(req.user.user_id);
        const isPatient = String(appointment.patient_id) === uid;
        const isDoctor = String(appointment.doctor_id) === uid;
        if (!isPatient && !isDoctor) {
            return res.status(403).json({ message: 'This is not your appointment.' });
        }
        if (appointment.consultation_mode !== 'online') {
            return res.status(400).json({ message: 'This is an in-clinic appointment, not an online one.' });
        }
        if (appointment.payment_status === 'created' || appointment.status === 'cancelled') {
            return res.status(409).json({ message: 'This appointment is not active, so there is no video room.' });
        }
        if (appointment.status === 'pending') {
            return res.status(409).json({ message: 'The video room becomes available once the doctor confirms the appointment.' });
        }

        const start = new Date(appointment.scheduled_at).getTime();
        const now = Date.now();
        const opensAt = start - VIDEO_OPENS_MINUTES_BEFORE * 60 * 1000;
        const closesAt = start + VIDEO_CLOSES_MINUTES_AFTER * 60 * 1000;

        let state = 'open';
        if (appointment.status === 'completed' || now > closesAt) state = 'ended';
        else if (now < opensAt) state = 'upcoming';

        const me = await User.findById(req.user.user_id);
        const display = `${isDoctor ? 'Dr. ' : ''}${(me && me.name) || (isDoctor ? 'Doctor' : 'Patient')}`;

        const payload = {
            state,
            role: isDoctor ? 'doctor' : 'patient',
            server_time: new Date(now).toISOString(),
            opens_before_min: VIDEO_OPENS_MINUTES_BEFORE,
            opens_at: new Date(opensAt).toISOString(),
            closes_at: new Date(closesAt).toISOString(),
            display_name: display,
            my_user_id: req.user.user_id,
            // The other person in the consultation — the in-page chat needs this.
            other_user_id: isDoctor ? appointment.patient_id : appointment.doctor_id,
            appointment: {
                appointment_id: appointment.appointment_id,
                scheduled_at: appointment.scheduled_at,
                reason: appointment.reason,
                status: appointment.status,
                amount_paid: appointment.amount_paid,
                payment_status: appointment.payment_status,
                doctor_name: appointment.doctor_name,
                doctor_specialty: appointment.doctor_specialty,
                doctor_city: appointment.doctor_city,
                patient_name: appointment.patient_name,
                // A patient's phone number is only for their own doctor.
                patient_phone: isDoctor ? appointment.patient_phone : undefined,
            },
        };


        res.status(200).json(payload);
    } catch (err) {
        console.error('Get video link error:', err);
        res.status(500).json({ message: 'Server error while preparing the video call.' });
    }
};

// Admin-only — cancel any appointment that isn't finished, for example when a
// doctor has left. Same rules as a patient or doctor cancelling: a paid
// booking is refunded through Razorpay FIRST, and if that fails nothing changes.
exports.adminCancelAppointment = async (req, res) => {
    try {
        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found.' });
        }
        if (appointment.status === 'cancelled' || appointment.status === 'completed') {
            return res.status(400).json({ message: `Appointment is already ${appointment.status}.` });
        }

        const refundOk = await refundIfPaid(appointment, 'Cancelled by clinic admin');
        if (!refundOk) {
            return res.status(502).json({ message: REFUND_FAILED_MESSAGE });
        }

        const updated = await Appointment.updateStatus(req.params.id, 'cancelled');
        syncAppointmentCancelled(appointment);

        // An unpaid hold was never announced as a booking, so stay quiet about it.
        if (appointment.payment_status !== 'created') {
            sendAppointmentStatusEmails({ appointment: updated, status: 'cancelled', cancelledBy: 'admin' });
        }

        const message = updated.payment_status === 'refunded'
            ? `Appointment cancelled and ₹${updated.amount_paid} refunded. The patient and doctor were emailed.`
            : 'Appointment cancelled. The patient and doctor were emailed.';
        res.status(200).json({ message, appointment: updated });
    } catch (err) {
        console.error('Admin cancel appointment error:', err);
        res.status(500).json({ message: 'Server error while cancelling appointment.' });
    }
};