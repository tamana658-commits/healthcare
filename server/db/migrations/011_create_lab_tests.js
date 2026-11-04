// server/db/migrations/011_create_lab_tests.js
//
// Two tables:
//
// lab_tests: the catalog. A doctor adds tests here (name, category,
// price, sample type, fasting requirement, report turnaround). Public
// GET lists these; only doctors can add/remove.
//
// lab_bookings: one row per test assigned to a patient. A DOCTOR creates
// this row first (status = 'assigned', payment_status = 'pending',
// preferred_date/address/phone all NULL — nothing scheduled or paid
// yet). The PATIENT later fills in preferred_date/address/phone and pays
// — only then does it become 'confirmed'. Snapshots test_name and price
// at assignment time (same reasoning as order_items snapshotting
// medicine name/price) so a later catalog edit never rewrites what a
// patient was actually assigned and charged.

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS lab_tests (
            test_id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(150) NOT NULL,
            category VARCHAR(100) NOT NULL,
            description TEXT NULL,
            price DECIMAL(10, 2) NOT NULL,
            sample_type VARCHAR(50) NOT NULL,
            fasting_required BOOLEAN NOT NULL DEFAULT FALSE,
            report_time VARCHAR(50) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        );
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS lab_bookings (
            booking_id INT AUTO_INCREMENT PRIMARY KEY,
            patient_id INT NOT NULL,
            doctor_id INT NULL,
            test_id INT NOT NULL,
            test_name VARCHAR(150) NOT NULL,
            price DECIMAL(10, 2) NOT NULL,
            preferred_date DATE NULL,
            address VARCHAR(255) NULL,
            phone VARCHAR(10) NULL,
            status ENUM('assigned', 'confirmed', 'sample_collected', 'completed', 'cancelled') NOT NULL DEFAULT 'assigned',
            payment_status ENUM('pending', 'created', 'paid', 'refunded') NOT NULL DEFAULT 'pending',
            razorpay_order_id VARCHAR(64) NULL,
            razorpay_payment_id VARCHAR(64) NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES users(user_id) ON DELETE CASCADE,
            FOREIGN KEY (doctor_id) REFERENCES users(user_id) ON DELETE SET NULL,
            FOREIGN KEY (test_id) REFERENCES lab_tests(test_id) ON DELETE CASCADE
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS lab_bookings;`);
    await pool.query(`DROP TABLE IF EXISTS lab_tests;`);
}

module.exports = { up, down };