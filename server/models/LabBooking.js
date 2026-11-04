// server/models/LabBooking.js
const pool = require('../config/db');

async function fetchById(bookingId) {
    const [rows] = await pool.query(
        `SELECT b.*,
                pat.name AS patient_name, pat.email AS patient_email, pat.phone AS patient_phone,
                doc.name AS doctor_name
         FROM lab_bookings b
         JOIN users pat ON pat.user_id = b.patient_id
         LEFT JOIN users doc ON doc.user_id = b.doctor_id
         WHERE b.booking_id = ?
         LIMIT 1`,
        [bookingId]
    );
    return rows[0];
}

const LabBooking = {
    // A doctor assigns a specific test to a specific patient. Nothing is
    // scheduled or paid yet: preferred_date/address/phone stay NULL until
    // the patient fills them in via attachSchedule below. Snapshots
    // test_name/price at assignment time, same reasoning as every other
    // snapshot in this app (order_items, appointment amount_paid).
    async createAssigned({ patient_id, doctor_id, test_id, test_name, price }) {
        const [result] = await pool.query(
            `INSERT INTO lab_bookings (patient_id, doctor_id, test_id, test_name, price, status, payment_status)
             VALUES (?, ?, ?, ?, ?, 'assigned', 'pending')`,
            [patient_id, doctor_id, test_id, test_name, price]
        );
        return fetchById(result.insertId);
    },

    // The patient fills in when/where they want the sample collected,
    // which is the moment a real Razorpay order is created for this
    // (already-assigned) booking. payment_status moves from 'pending' to
    // 'created' here — 'paid' only happens once the payment signature is
    // verified, same as every other payment flow in this app.
    async attachSchedule(bookingId, { preferred_date, address, phone, razorpay_order_id }) {
        await pool.query(
            `UPDATE lab_bookings
             SET preferred_date = ?, address = ?, phone = ?, razorpay_order_id = ?, payment_status = 'created'
             WHERE booking_id = ?`,
            [preferred_date, address, phone, razorpay_order_id, bookingId]
        );
        return fetchById(bookingId);
    },

    async findByRazorpayOrderId(razorpayOrderId) {
        const [rows] = await pool.query(
            'SELECT * FROM lab_bookings WHERE razorpay_order_id = ? LIMIT 1',
            [razorpayOrderId]
        );
        return rows[0];
    },

    // CHANGED — confirms the booking ONLY if it is still waiting for this
    // exact payment: still 'assigned' (not cancelled), payment started,
    // and the Razorpay order id matches the latest one on the booking.
    // Check and update are ONE SQL statement, so a cancel can't slip in
    // between them.
    //
    // Returns the updated booking, or null when it can't be confirmed
    // any more. A null means the caller must refund the payment instead.
    async markPaid(bookingId, razorpayPaymentId, razorpayOrderId) {
        const [result] = await pool.query(
            `UPDATE lab_bookings
             SET payment_status = 'paid', status = 'confirmed', razorpay_payment_id = ?
             WHERE booking_id = ?
               AND status = 'assigned'
               AND payment_status = 'created'
               AND razorpay_order_id = ?`,
            [razorpayPaymentId, bookingId, razorpayOrderId]
        );
        if (result.affectedRows === 0) return null;
        return fetchById(bookingId);
    },

    // NEW — used after a LATE payment was refunded automatically. Records
    // the payment id and closes the booking as cancelled + refunded.
    async markLateRefunded(bookingId, razorpayPaymentId) {
        await pool.query(
            `UPDATE lab_bookings
             SET status = 'cancelled', payment_status = 'refunded', razorpay_payment_id = ?
             WHERE booking_id = ? AND payment_status = 'created'`,
            [razorpayPaymentId, bookingId]
        );
        return fetchById(bookingId);
    },

    async findById(bookingId) {
        return fetchById(bookingId);
    },

    async findByPatientId(patientId) {
        const [rows] = await pool.query(
            `SELECT b.*, doc.name AS doctor_name
             FROM lab_bookings b
             LEFT JOIN users doc ON doc.user_id = b.doctor_id
             WHERE b.patient_id = ?
             ORDER BY b.created_at DESC`,
            [patientId]
        );
        return rows;
    },

    // Refund-on-cancel rule, same as appointments elsewhere.
    async updateStatus(bookingId, status) {
        const current = await fetchById(bookingId);
        if (!current) return null;

        const shouldRefund = status === 'cancelled' && current.payment_status === 'paid';

        if (shouldRefund) {
            await pool.query(
                'UPDATE lab_bookings SET status = ?, payment_status = ? WHERE booking_id = ?',
                [status, 'refunded', bookingId]
            );
        } else {
            await pool.query(
                'UPDATE lab_bookings SET status = ? WHERE booking_id = ?',
                [status, bookingId]
            );
        }

        return fetchById(bookingId);
    },

    // Admin-wide — every booking across every patient, for the admin
    // dashboard's Lab Bookings tab.
    async findAllForAdmin() {
        const [rows] = await pool.query(
            `SELECT b.*,
                    pat.name AS patient_name, pat.email AS patient_email, pat.phone AS patient_phone,
                    doc.name AS doctor_name
             FROM lab_bookings b
             JOIN users pat ON pat.user_id = b.patient_id
             LEFT JOIN users doc ON doc.user_id = b.doctor_id
             ORDER BY b.created_at DESC`
        );
        return rows;
    },
};

module.exports = LabBooking;