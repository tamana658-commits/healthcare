// server/db/migrations/022_add_user_active.js
// Lets admin switch a doctor account off without deleting their history.

async function up(pool) {
    const [rows] = await pool.query(
        `SELECT 1 FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'is_active'`
    );
    if (rows.length === 0) {
        await pool.query('ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1');
    }
}

async function down(pool) {
    await pool.query('ALTER TABLE users DROP COLUMN is_active');
}

module.exports = { up, down };