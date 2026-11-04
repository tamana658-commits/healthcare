// server/db/migrations/016_add_indexes.js
// Indexes for the lookups the app does most: "my appointments/orders/bookings
// newest first", finding a row by its Razorpay order id (every payment
// verification), and the stale-hold cleanup that runs on appointment reads.
// Safe to run more than once: an index that already exists is skipped.

const INDEXES = [
    ['appointments', 'idx_appt_patient_time', '(patient_id, scheduled_at)'],
    ['appointments', 'idx_appt_rzp_order', '(razorpay_order_id)'],
    ['appointments', 'idx_appt_hold', '(payment_status, created_at)'],
    ['orders', 'idx_orders_user_created', '(user_id, created_at)'],
    ['orders', 'idx_orders_rzp_order', '(razorpay_order_id)'],
    ['lab_bookings', 'idx_lab_patient_created', '(patient_id, created_at)'],
    ['lab_bookings', 'idx_lab_rzp_order', '(razorpay_order_id)'],
];

async function indexExists(pool, table, name) {
    const [rows] = await pool.query(
        `SELECT 1 FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
        [table, name]
    );
    return rows.length > 0;
}

async function up(pool) {
    for (const [table, name, columns] of INDEXES) {
        if (await indexExists(pool, table, name)) {
            console.log(`  ${name} already exists — skipping`);
            continue;
        }
        await pool.query(`ALTER TABLE \`${table}\` ADD INDEX \`${name}\` ${columns}`);
        console.log(`  added ${name}`);
    }
}

async function down(pool) {
    for (const [table, name] of INDEXES) {
        if (await indexExists(pool, table, name)) {
            await pool.query(`ALTER TABLE \`${table}\` DROP INDEX \`${name}\``);
        }
    }
}

module.exports = { up, down };