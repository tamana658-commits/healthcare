// server/jobs/cleanup.js
// Runs once at startup and then every hour.
//  - Orders still 'created' after 24 hours (the Razorpay popup was abandoned)
//    become 'failed', so they stop looking like pending purchases.
//    (A payment that arrives later still marks the order paid.)
//  - Password-reset rows more than a day past expiry are deleted.
// Appointment holds already expire themselves (see Appointment.expireStaleHolds).
const pool = require('../config/db');

const ORDER_ABANDON_HOURS = 24;
const EVERY_MS = 60 * 60 * 1000;

async function runCleanup() {
    try {
        const [result] = await pool.query(
            `UPDATE orders SET status = 'failed'
             WHERE status = 'created' AND created_at < (NOW() - INTERVAL ? HOUR)`,
            [ORDER_ABANDON_HOURS]
        );
        if (result.affectedRows > 0) {
            console.log(`Cleanup: marked ${result.affectedRows} abandoned order(s) as failed.`);
        }
    } catch (err) {
        console.error('Cleanup (orders) failed:', err.message);
    }

    try {
        await pool.query(
            'DELETE FROM password_resets WHERE expires_at < (NOW() - INTERVAL 1 DAY)'
        );
    } catch (err) {
        console.error('Cleanup (password resets) failed:', err.message);
    }
}

function startCleanupJobs() {
    runCleanup();
    const timer = setInterval(runCleanup, EVERY_MS);
    timer.unref(); // never keeps the process alive on its own
}

module.exports = { startCleanupJobs };