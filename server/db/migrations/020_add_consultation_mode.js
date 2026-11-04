// server/db/migrations/020_add_consultation_mode.js
// Lets a patient choose, when booking, whether the visit is in the clinic
// ('in_person') or an online consultation ('online'). Existing appointments
// become 'in_person'. Safe to run more than once: an existing column is skipped.

async function columnExists(pool, table, column) {
    const [rows] = await pool.query(
        `SELECT 1 FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
        [table, column]
    );
    return rows.length > 0;
}

async function up(pool) {
    if (await columnExists(pool, 'appointments', 'consultation_mode')) {
        console.log('  appointments.consultation_mode already exists — skipping');
        return;
    }
    await pool.query(
        "ALTER TABLE appointments ADD COLUMN consultation_mode ENUM('in_person', 'online') NOT NULL DEFAULT 'in_person'"
    );
    console.log('  added appointments.consultation_mode');
}

async function down(pool) {
    if (await columnExists(pool, 'appointments', 'consultation_mode')) {
        await pool.query('ALTER TABLE appointments DROP COLUMN consultation_mode');
    }
}

module.exports = { up, down };