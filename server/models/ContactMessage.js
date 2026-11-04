// server/models/ContactMessage.js
const pool = require('../config/db');

const ContactMessage = {
    async create({ name, email, message }) {
        const [result] = await pool.query(
            'INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)',
            [name, email, message]
        );
        return { message_id: result.insertId, name, email, message };
    },

    // Not wired into an admin page yet — included so an admin view can
    // be added later without another migration/model change.
    async findAll() {
        const [rows] = await pool.query(
            'SELECT * FROM contact_messages ORDER BY created_at DESC'
        );
        return rows;
    },
};

module.exports = ContactMessage;

