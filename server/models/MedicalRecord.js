// server/models/MedicalRecord.js
const pool = require('../config/db');

// DATE_FORMAT keeps the date as plain text, so timezones can't shift it a day.
const COLUMNS = `record_id, patient_id, record_type, title, details,
    DATE_FORMAT(record_date, '%Y-%m-%d') AS record_date, updated_at`;

const MedicalRecord = {
    async findByPatientId(patientId) {
        const [rows] = await pool.query(
            `SELECT ${COLUMNS} FROM medical_records WHERE patient_id = ?
             ORDER BY medical_records.record_date DESC, record_id DESC`,
            [patientId]
        );
        return rows;
    },

    async findById(recordId) {
        const [rows] = await pool.query(`SELECT ${COLUMNS} FROM medical_records WHERE record_id = ?`, [recordId]);
        return rows[0];
    },

    async create(patientId, { record_type, title, details, record_date }) {
        const [result] = await pool.query(
            `INSERT INTO medical_records (patient_id, record_type, title, details, record_date)
             VALUES (?, ?, ?, ?, ?)`,
            [patientId, record_type, title, details, record_date]
        );
        return this.findById(result.insertId);
    },

    // patient_id is part of the WHERE, so nobody can change another patient's row.
    async update(recordId, patientId, { record_type, title, details, record_date }) {
        const [result] = await pool.query(
            `UPDATE medical_records SET record_type = ?, title = ?, details = ?, record_date = ?
             WHERE record_id = ? AND patient_id = ?`,
            [record_type, title, details, record_date, recordId, patientId]
        );
        return result.affectedRows ? this.findById(recordId) : null;
    },

    async remove(recordId, patientId) {
        const [result] = await pool.query(
            'DELETE FROM medical_records WHERE record_id = ? AND patient_id = ?',
            [recordId, patientId]
        );
        return result.affectedRows > 0;
    },

    // A doctor may read records only for a patient with a confirmed or
    // completed appointment with them.
    async doctorMayView(doctorId, patientId) {
        const [rows] = await pool.query(
            `SELECT 1 FROM appointments
             WHERE doctor_id = ? AND patient_id = ? AND status IN ('confirmed', 'completed')
             LIMIT 1`,
            [doctorId, patientId]
        );
        return rows.length > 0;
    },
};

module.exports = MedicalRecord;