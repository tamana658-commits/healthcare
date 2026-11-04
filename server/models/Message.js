// server/models/Message.js
const pool = require('../config/db');

const Message = {
    async create({ patient_id, doctor_id, sender_id, sender_role, content }) {
        const [result] = await pool.query(
            `INSERT INTO messages (patient_id, doctor_id, sender_id, sender_role, content)
             VALUES (?, ?, ?, ?, ?)`,
            [patient_id, doctor_id, sender_id, sender_role, content]
        );
        const [rows] = await pool.query(
            'SELECT * FROM messages WHERE message_id = ? LIMIT 1',
            [result.insertId]
        );
        return rows[0];
    },

    // Latest 200 messages between one patient and one doctor, oldest first.
    async findConversation(patientId, doctorId) {
        const [rows] = await pool.query(
            `SELECT * FROM messages
             WHERE patient_id = ? AND doctor_id = ?
             ORDER BY created_at DESC, message_id DESC
             LIMIT 200`,
            [patientId, doctorId]
        );
        return rows.reverse();
    },

    // Marks only the OTHER person's messages as read.
    async markRead(patientId, doctorId, readerRole) {
        const senderRole = readerRole === 'doctor' ? 'patient' : 'doctor';
        await pool.query(
            `UPDATE messages SET read_at = NOW()
             WHERE patient_id = ? AND doctor_id = ?
               AND sender_role = ? AND read_at IS NULL`,
            [patientId, doctorId, senderRole]
        );
    },

    // Doctor's inbox: one row per patient they've chatted with.
    async findConversationsForDoctor(doctorId) {
        const [rows] = await pool.query(
            `SELECT m.patient_id AS other_user_id,
                    u.name AS other_user_name,
                    (SELECT content FROM messages
                     WHERE patient_id = m.patient_id AND doctor_id = ?
                     ORDER BY created_at DESC, message_id DESC LIMIT 1) AS last_message,
                    MAX(m.created_at) AS last_message_at,
                    SUM(m.sender_role = 'patient' AND m.read_at IS NULL) AS unread_count
             FROM messages m
             JOIN users u ON u.user_id = m.patient_id
             WHERE m.doctor_id = ?
             GROUP BY m.patient_id, u.name
             ORDER BY last_message_at DESC`,
            [doctorId, doctorId]
        );
        return rows.map((r) => ({ ...r, unread_count: Number(r.unread_count) }));
    },

    // Patient's inbox: one row per doctor they've chatted with.
    async findConversationsForPatient(patientId) {
        const [rows] = await pool.query(
            `SELECT m.doctor_id AS other_user_id,
                    u.name AS other_user_name,
                    u.specialty AS other_user_specialty,
                    (SELECT content FROM messages
                     WHERE doctor_id = m.doctor_id AND patient_id = ?
                     ORDER BY created_at DESC, message_id DESC LIMIT 1) AS last_message,
                    MAX(m.created_at) AS last_message_at,
                    SUM(m.sender_role = 'doctor' AND m.read_at IS NULL) AS unread_count
             FROM messages m
             JOIN users u ON u.user_id = m.doctor_id
             WHERE m.patient_id = ?
             GROUP BY m.doctor_id, u.name, u.specialty
             ORDER BY last_message_at DESC`,
            [patientId, patientId]
        );
        return rows.map((r) => ({ ...r, unread_count: Number(r.unread_count) }));
    },
};

module.exports = Message;