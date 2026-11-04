// server/db/migrations/018_order_tracking.js
// Delivery tracking for medicine orders. `status` (created/paid/failed) keeps
// meaning "payment". These new columns track what happens AFTER payment:
//   fulfillment_status: processing -> shipped -> out_for_delivery -> delivered
//   paid_at / shipped_at / delivered_at: when each step happened
//   courier / tracking_number: optional shipping details
// Safe to run more than once: columns that already exist are skipped.

const COLUMNS = [
    ['fulfillment_status', "ENUM('processing','shipped','out_for_delivery','delivered') NOT NULL DEFAULT 'processing'"],
    ['courier', 'VARCHAR(60) NULL'],
    ['tracking_number', 'VARCHAR(100) NULL'],
    ['paid_at', 'DATETIME NULL'],
    ['shipped_at', 'DATETIME NULL'],
    ['delivered_at', 'DATETIME NULL'],
];

async function columnExists(pool, table, column) {
    const [rows] = await pool.query(
        `SELECT 1 FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
        [table, column]
    );
    return rows.length > 0;
}

async function up(pool) {
    for (const [name, definition] of COLUMNS) {
        if (await columnExists(pool, 'orders', name)) {
            console.log(`  orders.${name} already exists — skipping`);
            continue;
        }
        await pool.query(`ALTER TABLE orders ADD COLUMN ${name} ${definition}`);
        console.log(`  added orders.${name}`);
    }

    // Orders paid before this migration have no payment time: use the time
    // the checkout started, which is the closest thing on record.
    await pool.query(`UPDATE orders SET paid_at = created_at WHERE status = 'paid' AND paid_at IS NULL`);
}

async function down(pool) {
    for (const [name] of COLUMNS) {
        if (await columnExists(pool, 'orders', name)) {
            await pool.query(`ALTER TABLE orders DROP COLUMN ${name}`);
        }
    }
}

module.exports = { up, down };