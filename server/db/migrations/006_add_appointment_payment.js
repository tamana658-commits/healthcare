// server/db/migrations/006_add_appointment_payment.js
// Adds simulated advance-payment tracking to appointments.
// amount_paid: the doctor's consultation_fee at the moment of booking
//   (captured as a snapshot, so a later fee change doesn't rewrite history).
// payment_status: 'pending' if the doctor had no fee set yet, 'paid' once
//   booked with a fee, 'refunded' once a paid appointment is cancelled.
// Safe to re-run: ER_DUP_FIELDNAME is caught and ignored.

async function up(pool) {
    try {
        await pool.query(`
            ALTER TABLE appointments
            ADD COLUMN amount_paid DECIMAL(10, 2) NULL,
            ADD COLUMN payment_status ENUM('pending', 'paid', 'refunded') NOT NULL DEFAULT 'pending';
        `);
    } catch (err) {
        if (err.code === 'ER_DUP_FIELDNAME') {
            console.log('appointment payment/refund columns already exist — skipping');
        } else {
            throw err;
        }
    }
}

async function down(pool) {
    await pool.query(`
        ALTER TABLE appointments
        DROP COLUMN amount_paid,
        DROP COLUMN payment_status;
    `);
}

module.exports = { up, down };