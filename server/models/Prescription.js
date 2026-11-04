// server/models/Prescription.js
const pool = require('../config/db');

const Prescription = {
    async findByAppointmentId(appointmentId) {
        const [rows] = await pool.query(
            'SELECT * FROM prescriptions WHERE appointment_id = ? LIMIT 1',
            [appointmentId]
        );
        return rows[0];
    },

    async findById(prescriptionId) {
        const [rows] = await pool.query(
            'SELECT * FROM prescriptions WHERE prescription_id = ? LIMIT 1',
            [prescriptionId]
        );
        return rows[0];
    },

    async create({ appointment_id, doctor_id, patient_id, content }) {
        const [result] = await pool.query(
            `INSERT INTO prescriptions (appointment_id, doctor_id, patient_id, content)
             VALUES (?, ?, ?, ?)`,
            [appointment_id, doctor_id, patient_id, content]
        );
        return this.findById(result.insertId);
    },

    async updateContent(prescriptionId, content) {
        await pool.query(
            'UPDATE prescriptions SET content = ? WHERE prescription_id = ?',
            [content, prescriptionId]
        );
        return this.findById(prescriptionId);
    },

    // A patient's full prescription history, most recent visit first —
    // joined with the doctor's name/specialty and the appointment date so
    // the Medical History page can render everything in one call.
    async findByPatientId(patientId) {
        const [rows] = await pool.query(
            `SELECT p.*, a.scheduled_at,
                    doc.name AS doctor_name, doc.specialty AS doctor_specialty
             FROM prescriptions p
             JOIN appointments a ON a.appointment_id = p.appointment_id
             JOIN users doc ON doc.user_id = p.doctor_id
             WHERE p.patient_id = ?
             ORDER BY a.scheduled_at DESC`,
            [patientId]
        );
        return rows;
    },
};

module.exports = Prescription;