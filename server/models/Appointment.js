// server/models/Appointment.js
const pool = require('../config/db');

async function fetchById(appointmentId) {
    const [rows] = await pool.query(
        `SELECT a.*,
                doc.name AS doctor_name, doc.specialty AS doctor_specialty, doc.city AS doctor_city, doc.email AS doctor_email,
                pat.name AS patient_name, pat.phone AS patient_phone, pat.email AS patient_email
         FROM appointments a
         JOIN users doc ON doc.user_id = a.doctor_id
         JOIN users pat ON pat.user_id = a.patient_id
         WHERE a.appointment_id = ?
         LIMIT 1`,
        [appointmentId]
    );
    return rows[0];
}

const HOLD_MINUTES = 15;

async function expireStaleHolds() {
    await pool.query(
        `UPDATE appointments
         SET status = 'cancelled'
         WHERE payment_status = 'created'
           AND status != 'cancelled'
           AND created_at < (NOW() - INTERVAL ? MINUTE)`,
        [HOLD_MINUTES]
    );
}

const Appointment = {
    async create({ patient_id, doctor_id, scheduled_at, reason, amount_paid = null, consultation_mode = 'in_person' }) {
        const payment_status = amount_paid != null ? 'paid' : 'pending';
        const [result] = await pool.query(
            `INSERT INTO appointments (patient_id, doctor_id, scheduled_at, reason, amount_paid, payment_status, consultation_mode)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [patient_id, doctor_id, scheduled_at, reason || null, amount_paid, payment_status, consultation_mode]
        );
        return fetchById(result.insertId);
    },

    async createWithPayment({ patient_id, doctor_id, scheduled_at, reason, amount_paid, razorpay_order_id, consultation_mode = 'in_person' }) {
        const [result] = await pool.query(
            `INSERT INTO appointments
                (patient_id, doctor_id, scheduled_at, reason, amount_paid, payment_status, razorpay_order_id, consultation_mode)
             VALUES (?, ?, ?, ?, ?, 'created', ?, ?)`,
            [patient_id, doctor_id, scheduled_at, reason || null, amount_paid, razorpay_order_id, consultation_mode]
        );
        return fetchById(result.insertId);
    },

    async findByRazorpayOrderId(razorpayOrderId) {
        const [rows] = await pool.query(
            `SELECT a.*,
                    doc.name AS doctor_name, doc.specialty AS doctor_specialty, doc.city AS doctor_city
             FROM appointments a
             JOIN users doc ON doc.user_id = a.doctor_id
             WHERE a.razorpay_order_id = ?
             LIMIT 1`,
            [razorpayOrderId]
        );
        return rows[0];
    },

    // CHANGED — marks the appointment paid ONLY if it is still a live
    // payment hold: not cancelled, still waiting for payment, and inside
    // the 15-minute hold window. The check and the update happen in ONE
    // SQL statement, so nothing can sneak in between them.
    //
    // Returns the updated appointment, or null when the hold is no longer
    // valid (cancelled, expired, or already handled). A null means the
    // caller must refund the payment instead of confirming the booking.
    async markPaid(appointmentId, razorpayPaymentId) {
        const [result] = await pool.query(
            `UPDATE appointments
             SET payment_status = 'paid', razorpay_payment_id = ?
             WHERE appointment_id = ?
               AND payment_status = 'created'
               AND status != 'cancelled'
               AND created_at >= (NOW() - INTERVAL ? MINUTE)`,
            [razorpayPaymentId, appointmentId, HOLD_MINUTES]
        );
        if (result.affectedRows === 0) return null;
        return fetchById(appointmentId);
    },

    // NEW — used after a LATE payment was refunded automatically. Records
    // the payment id for your records and closes the appointment as
    // cancelled + refunded.
    async markLateRefunded(appointmentId, razorpayPaymentId) {
        await pool.query(
            `UPDATE appointments
             SET status = 'cancelled', payment_status = 'refunded', razorpay_payment_id = ?
             WHERE appointment_id = ? AND payment_status = 'created'`,
            [razorpayPaymentId, appointmentId]
        );
        return fetchById(appointmentId);
    },

    // Remembers (or clears, with null) the Google Calendar event that was
    // created for this appointment.
    async setGoogleEventId(appointmentId, eventId) {
        await pool.query(
            'UPDATE appointments SET google_event_id = ? WHERE appointment_id = ?',
            [eventId, appointmentId]
        );
    },

    async findById(appointmentId) {
        return fetchById(appointmentId);
    },

    async findByPatientId(patientId) {
        await expireStaleHolds();
        const [rows] = await pool.query(
            `SELECT a.*, doc.name AS doctor_name, doc.specialty AS doctor_specialty, doc.city AS doctor_city
             FROM appointments a
             JOIN users doc ON doc.user_id = a.doctor_id
             WHERE a.patient_id = ?
             ORDER BY a.scheduled_at DESC`,
            [patientId]
        );
        return rows;
    },

    async findByDoctorId(doctorId) {
        await expireStaleHolds();
        const [rows] = await pool.query(
            `SELECT a.*, pat.name AS patient_name, pat.phone AS patient_phone
             FROM appointments a
             JOIN users pat ON pat.user_id = a.patient_id
             WHERE a.doctor_id = ? AND a.payment_status != 'created'
             ORDER BY a.scheduled_at DESC`,
            [doctorId]
        );
        return rows;
    },

    async findBookedTimesForDoctorOnDate(doctorId, dateStr) {
        await expireStaleHolds();
        const [rows] = await pool.query(
            `SELECT TIME(scheduled_at) AS slot_time
             FROM appointments
             WHERE doctor_id = ? AND DATE(scheduled_at) = ? AND status != 'cancelled'`,
            [doctorId, dateStr]
        );
        return rows.map((r) => String(r.slot_time));
    },

    async updateStatus(appointmentId, status) {
        const current = await fetchById(appointmentId);
        if (!current) return null;

        const shouldRefund = status === 'cancelled' && current.payment_status === 'paid';

        if (shouldRefund) {
            await pool.query(
                'UPDATE appointments SET status = ?, payment_status = ? WHERE appointment_id = ?',
                [status, 'refunded', appointmentId]
            );
        } else {
            await pool.query(
                'UPDATE appointments SET status = ? WHERE appointment_id = ?',
                [status, appointmentId]
            );
        }

        return fetchById(appointmentId);
    },

    // The distinct set of patients a doctor has ever had an appointment
    // with, for the "assign a lab test" picker. A doctor should only be
    // able to assign a test to someone who's actually been their patient.
    async findDistinctPatientsForDoctor(doctorId) {
        const [rows] = await pool.query(
            `SELECT DISTINCT pat.user_id AS patient_id, pat.name AS patient_name, pat.phone AS patient_phone
             FROM appointments a
             JOIN users pat ON pat.user_id = a.patient_id
             WHERE a.doctor_id = ? AND a.status IN ('confirmed', 'completed')
             ORDER BY pat.name`,
            [doctorId]
        );
        return rows;
    },

    // The patient-side mirror: which doctors has THIS patient ever had an
    // appointment with — used to restrict who a patient is allowed to message.
    async findDistinctDoctorsForPatient(patientId) {
        const [rows] = await pool.query(
            `SELECT DISTINCT doc.user_id AS doctor_id, doc.name AS doctor_name, doc.specialty AS doctor_specialty
             FROM appointments a
             JOIN users doc ON doc.user_id = a.doctor_id
             WHERE a.patient_id = ? AND a.status IN ('confirmed', 'completed')
             ORDER BY doc.name`,
            [patientId]
        );
        return rows;
    },

    // Admin-wide: every appointment, across every doctor and patient, with
    // both sides' info joined in. Also runs the same stale-hold cleanup
    // every other appointment read does, so an admin never sees a phantom
    // 'created' hold that should have already expired.
    async findAllForAdmin() {
        await expireStaleHolds();
        const [rows] = await pool.query(
            `SELECT a.*,
                    doc.name AS doctor_name, doc.specialty AS doctor_specialty, doc.city AS doctor_city,
                    pat.name AS patient_name, pat.phone AS patient_phone, pat.email AS patient_email
             FROM appointments a
             JOIN users doc ON doc.user_id = a.doctor_id
             JOIN users pat ON pat.user_id = a.patient_id
             ORDER BY a.scheduled_at DESC`
        );
        return rows;
    },
};

module.exports = Appointment;