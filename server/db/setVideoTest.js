// server/db/setVideoTest.js
// TEST HELPER (not a migration). Moves one appointment to a few minutes from
// now and makes it a confirmed, paid, online appointment so the video room opens.
//
// Run from the server folder:
//   node db/setVideoTest.js          -> appointment 1, starts in 5 minutes
//   node db/setVideoTest.js 3 10     -> appointment 3, starts in 10 minutes
require('dotenv').config();
const pool = require('../config/db');

async function run() {
    const id = Number(process.argv[2] || 1);
    const minutes = Number(process.argv[3] || 5);

    try {
        const [result] = await pool.query(
            `UPDATE appointments
                SET scheduled_at = DATE_ADD(NOW(), INTERVAL ? MINUTE),
                    consultation_mode = 'online',
                    status = 'confirmed',
                    payment_status = 'paid'
              WHERE appointment_id = ?`,
            [minutes, id]
        );
        if (result.affectedRows === 0) {
            console.log(`No appointment with id ${id} found.`);
        } else {
            console.log(`Appointment ${id} now starts in ${minutes} minutes. Open /video/${id}.`);
        }
        process.exit(0);
    } catch (err) {
        console.error('Failed:', err.message);
        process.exit(1);
    }
}

run();