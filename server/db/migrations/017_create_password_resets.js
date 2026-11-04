// server/db/migrations/017_create_password_resets.js
// One row per "forgot password" email. Only a SHA-256 hash of the emailed
// token is stored, never the token itself. A link works once (used_at) and
// only until expires_at.

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS password_resets (
            reset_id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            token_hash CHAR(64) NOT NULL,
            expires_at DATETIME NOT NULL,
            used_at DATETIME NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
            INDEX idx_reset_token (token_hash)
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS password_resets;`);
}

module.exports = { up, down };