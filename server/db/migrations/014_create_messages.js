// server/db/migrations/014_create_messages.js
//
// One row per chat message between a patient and a doctor. Always keyed
// by (patient_id, doctor_id) regardless of who sent it, so a whole
// conversation can be fetched with one WHERE clause — sender_role +
// sender_id say who actually wrote each individual message.
//
// There's no separate "conversations" table: a conversation is just the
// distinct (patient_id, doctor_id) pairs in this table. read_at is
// nullable and set once the recipient has opened the conversation, used
// for unread badges.

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS messages (
            message_id INT AUTO_INCREMENT PRIMARY KEY,
            patient_id INT NOT NULL,
            doctor_id INT NOT NULL,
            sender_id INT NOT NULL,
            sender_role ENUM('patient', 'doctor') NOT NULL,
            content TEXT NOT NULL,
            read_at TIMESTAMP NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES users(user_id) ON DELETE CASCADE,
            FOREIGN KEY (doctor_id) REFERENCES users(user_id) ON DELETE CASCADE,
            INDEX idx_conversation (patient_id, doctor_id, created_at)
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS messages;`);
}

module.exports = { up, down };