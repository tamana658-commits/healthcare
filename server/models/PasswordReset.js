// server/models/PasswordReset.js
const pool = require('../config/db');

const PasswordReset = {
    // Retires any older unused links for this user, then stores the new one.
    // Expiry is computed by MySQL itself (NOW() + 1 hour) so the app's and the
    // database's clocks/timezones can never disagree.
    async createForUser(userId, tokenHash) {
        await pool.query(
            'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
            [userId]
        );
        await pool.query(
            `INSERT INTO password_resets (user_id, token_hash, expires_at)
             VALUES (?, ?, NOW() + INTERVAL 1 HOUR)`,
            [userId, tokenHash]
        );
    },

    async findValid(tokenHash) {
        const [rows] = await pool.query(
            `SELECT * FROM password_resets
             WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
             LIMIT 1`,
            [tokenHash]
        );
        return rows[0];
    },

    // True only for the one request that actually marked it used.
    async consume(resetId) {
        const [result] = await pool.query(
            'UPDATE password_resets SET used_at = NOW() WHERE reset_id = ? AND used_at IS NULL',
            [resetId]
        );
        return result.affectedRows === 1;
    },
};

module.exports = PasswordReset;