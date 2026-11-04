// server/db/migrations/008_add_appointment_razorpay.js
// Adds real Razorpay tracking to appointments, mirroring how orders already
// work. razorpay_order_id/razorpay_payment_id let us look up an appointment
// by its Razorpay order and verify a payment came from Razorpay itself.
//
// payment_status gets a new 'created' value: the moment a Razorpay order is
// generated for a fee-charging doctor, before the popup is even completed.
// It only flips to 'paid' after the signature is verified — same rule the
// orders table already uses, so an abandoned Razorpay popup never looks
// like a completed, paid appointment.
//
// Doctors with no fee set still skip payment entirely and go straight to
// payment_status = 'pending', same as before.
//
// Safe to re-run: ER_DUP_FIELDNAME is caught and ignored.

async function up(pool) {
    try {
        await pool.query(`
            ALTER TABLE appointments
            ADD COLUMN razorpay_order_id VARCHAR(64) NULL,
            ADD COLUMN razorpay_payment_id VARCHAR(64) NULL;
        `);
    } catch (err) {
        if (err.code === 'ER_DUP_FIELDNAME') {
            console.log('appointment razorpay columns already exist — skipping');
        } else {
            throw err;
        }
    }

    try {
        await pool.query(`
            ALTER TABLE appointments
            MODIFY COLUMN payment_status ENUM('pending', 'created', 'paid', 'refunded') NOT NULL DEFAULT 'pending';
        `);
    } catch (err) {
        throw err;
    }
}

async function down(pool) {
    await pool.query(`
        ALTER TABLE appointments
        DROP COLUMN razorpay_order_id,
        DROP COLUMN razorpay_payment_id;
    `);
    await pool.query(`
        ALTER TABLE appointments
        MODIFY COLUMN payment_status ENUM('pending', 'paid', 'refunded') NOT NULL DEFAULT 'pending';
    `);
}

module.exports = { up, down };