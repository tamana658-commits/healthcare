// server/models/LabTest.js
const pool = require('../config/db');

const LabTest = {
    async findAll() {
        const [rows] = await pool.query(
            'SELECT * FROM lab_tests ORDER BY category, name'
        );
        return rows;
    },

    async findById(testId) {
        const [rows] = await pool.query(
            'SELECT * FROM lab_tests WHERE test_id = ? LIMIT 1',
            [testId]
        );
        return rows[0];
    },

    async create({ name, category, description, price, sample_type, fasting_required, report_time }) {
        const [result] = await pool.query(
            `INSERT INTO lab_tests (name, category, description, price, sample_type, fasting_required, report_time)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [name, category, description || null, price, sample_type, !!fasting_required, report_time]
        );
        return this.findById(result.insertId);
    },

    // Same reasoning as Medicine.countOrderItemsFor — lets the controller
    // report how many past bookings reference a test before deleting it.
    async countBookingsFor(testId) {
        const [[{ count }]] = await pool.query(
            'SELECT COUNT(*) AS count FROM lab_bookings WHERE test_id = ?',
            [testId]
        );
        return count;
    },

    async deleteById(testId) {
        await pool.query('DELETE FROM lab_tests WHERE test_id = ?', [testId]);
    },
};

module.exports = LabTest;