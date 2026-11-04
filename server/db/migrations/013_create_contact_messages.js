// server/db/migrations/013_create_contact_messages.js
// Stores every submission from the public Contact page. Previously this
// form did nothing but console.log() the values and throw them away —
// this gives it somewhere real to land, and the admin gets emailed a
// copy the same way they're notified of new signups/bookings elsewhere
// in this app.

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS contact_messages (
            message_id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            email VARCHAR(150) NOT NULL,
            message TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS contact_messages;`);
}

module.exports = { up, down };