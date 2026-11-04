// server/models/User.js
const pool = require('../config/db');

const User = {
    async findByEmailOrPhone(value) {
        const [rows] = await pool.query(
            'SELECT * FROM users WHERE email = ? OR phone = ? LIMIT 1',
            [value, value]
        );
        return rows[0];
    },

    async findByEmail(email) {
        const [rows] = await pool.query(
            'SELECT * FROM users WHERE email = ? LIMIT 1',
            [email]
        );
        return rows[0];
    },

    async findByPhone(phone) {
        const [rows] = await pool.query(
            'SELECT * FROM users WHERE phone = ? LIMIT 1',
            [phone]
        );
        return rows[0];
    },

    // Internal use (controllers that already checked who is asking).
    // Do NOT return this object straight from a PUBLIC route — it
    // includes email and phone. Public routes use findPublicDoctorById.
    async findById(userId) {
        const [rows] = await pool.query(
            `SELECT user_id, name, email, phone, role, specialty, city, consultation_fee, created_at
             FROM users WHERE user_id = ? LIMIT 1`,
            [userId]
        );
        return rows[0];
    },

    // Admin-only list (adminController.getAllDoctors) — admins may see
    // contact details, so email and phone stay here.
    async findAllDoctors() {
        const [rows] = await pool.query(
            `SELECT user_id, name, email, phone, specialty, city, consultation_fee, created_at
             FROM users
             WHERE role = 'doctor'
             ORDER BY created_at DESC`
        );
        return rows;
    },

    // CHANGED — PUBLIC list. Email and phone removed: this feeds
    // GET /api/doctors, which needs no login, so anyone (including
    // scrapers) could previously collect every doctor's contact details.
    async findCompletedDoctors({ specialty, city, limit, offset } = {}) {
        let query = `SELECT user_id, name, specialty, city, consultation_fee, created_at
                     FROM users
                     WHERE role = 'doctor' AND specialty IS NOT NULL AND city IS NOT NULL`;
        const params = [];

        if (specialty) {
            query += ' AND specialty = ?';
            params.push(specialty);
        }
        if (city) {
            query += ' AND city = ?';
            params.push(city);
        }

        // user_id breaks ties so a doctor never jumps between pages.
        query += ' ORDER BY created_at DESC, user_id DESC';

        // Optional paging: only applied when a limit is given.
        if (limit) {
            query += ' LIMIT ? OFFSET ?';
            params.push(Number(limit), Number(offset) || 0);
        }

        const [rows] = await pool.query(query, params);
        return rows;
    },

    // NEW — how many doctors match the same filters (for "page 2 of 5").
    async countCompletedDoctors({ specialty, city } = {}) {
        let query = `SELECT COUNT(*) AS count FROM users
                     WHERE role = 'doctor' AND specialty IS NOT NULL AND city IS NOT NULL`;
        const params = [];

        if (specialty) {
            query += ' AND specialty = ?';
            params.push(specialty);
        }
        if (city) {
            query += ' AND city = ?';
            params.push(city);
        }

        const [[{ count }]] = await pool.query(query, params);
        return count;
    },

    // NEW — PUBLIC single doctor (GET /api/doctors/:id). Only the fields
    // a booking page needs, and only for doctors who finished their
    // profile (same rule as the public list above).
    async findPublicDoctorById(userId) {
        const [rows] = await pool.query(
            `SELECT user_id, name, specialty, city, consultation_fee
             FROM users
             WHERE user_id = ? AND role = 'doctor'
               AND specialty IS NOT NULL AND city IS NOT NULL
             LIMIT 1`,
            [userId]
        );
        return rows[0];
    },

    async updateDoctorProfile(userId, { specialty, city, consultation_fee = null }) {
        await pool.query(
            'UPDATE users SET specialty = ?, city = ?, consultation_fee = ? WHERE user_id = ? AND role = "doctor"',
            [specialty, city, consultation_fee, userId]
        );
        const [rows] = await pool.query(
            'SELECT user_id, name, email, phone, specialty, city, consultation_fee FROM users WHERE user_id = ?',
            [userId]
        );
        return rows[0];
    },

    async create({ name, email, phone, password, role, specialty = null, city = null, consultation_fee = null }) {
        const [result] = await pool.query(
            'INSERT INTO users (name, email, phone, password, role, specialty, city, consultation_fee) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [name, email, phone, password, role, specialty, city, consultation_fee]
        );
        return { user_id: result.insertId, name, email, phone, role, specialty, city, consultation_fee };
    },

    async countAppointmentsFor(doctorId) {
        const [[{ count }]] = await pool.query(
            'SELECT COUNT(*) AS count FROM appointments WHERE doctor_id = ?',
            [doctorId]
        );
        return count;
    },

    async countPrescriptionsFor(doctorId) {
        const [[{ count }]] = await pool.query(
            'SELECT COUNT(*) AS count FROM prescriptions WHERE doctor_id = ?',
            [doctorId]
        );
        return count;
    },

    async updatePassword(userId, hashedPassword) {
        await pool.query('UPDATE users SET password = ? WHERE user_id = ?', [hashedPassword, userId]);
    },

    async deleteById(userId) {
        await pool.query('DELETE FROM users WHERE user_id = ?', [userId]);
    },
};

module.exports = User;