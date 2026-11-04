// server/db/migrations/019_add_google_event_id.js
// Remembers which Google Calendar event belongs to which appointment, so the
// event can be removed when the appointment is cancelled.
// Safe to run more than once: an existing column is skipped.

async function columnExists(pool, table, column) {
    const [rows] = await pool.query(
        `SELECT 1 FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
        [table, column]
    );
    return rows.length > 0;
}

async function up(pool) {
    if (await columnExists(pool, 'appointments', 'google_event_id')) {
        console.log('  appointments.google_event_id already exists — skipping');
        return;
    }
    await pool.query('ALTER TABLE appointments ADD COLUMN google_event_id VARCHAR(128) NULL');
    console.log('  added appointments.google_event_id');
}

async function down(pool) {
    if (await columnExists(pool, 'appointments', 'google_event_id')) {
        await pool.query('ALTER TABLE appointments DROP COLUMN google_event_id');
    }
}

module.exports = { up, down };