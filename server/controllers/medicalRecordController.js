// server/controllers/medicalRecordController.js
const MedicalRecord = require('../models/MedicalRecord');

const TYPES = ['condition', 'allergy', 'medication', 'surgery', 'vaccination', 'other'];

// Returns { error } or { record } with cleaned values.
function readRecord(body = {}) {
    const { record_type, title, details, record_date } = body;
    if (!TYPES.includes(record_type)) return { error: 'Choose a valid record type.' };
    if (typeof title !== 'string' || !title.trim()) return { error: 'Title is required.' };
    if (title.trim().length > 150) return { error: 'Title must be 150 characters or fewer.' };
    if (details != null && typeof details !== 'string') return { error: 'Details must be text.' };
    if (details && details.trim().length > 2000) return { error: 'Details must be 2000 characters or fewer.' };

    if (record_date) {
        const valid = typeof record_date === 'string'
            && /^\d{4}-\d{2}-\d{2}$/.test(record_date)
            && !Number.isNaN(Date.parse(record_date))
            && new Date(record_date).toISOString().slice(0, 10) === record_date
            && record_date >= '1900-01-01';
        if (!valid) return { error: 'Enter a real date.' };
        // One day of slack for timezones ahead of the server.
        if (Date.parse(record_date) > Date.now() + 86400000) return { error: 'The date cannot be in the future.' };
    }

    return {
        record: {
            record_type,
            title: title.trim(),
            details: (details && details.trim()) || null,
            record_date: record_date || null,
        },
    };
}

exports.getMine = async (req, res) => {
    res.json({ records: await MedicalRecord.findByPatientId(req.user.user_id) });
};

exports.create = async (req, res) => {
    const { error, record } = readRecord(req.body);
    if (error) return res.status(400).json({ message: error });
    const saved = await MedicalRecord.create(req.user.user_id, record);
    res.status(201).json({ message: 'Record added.', record: saved });
};

exports.update = async (req, res) => {
    const { error, record } = readRecord(req.body);
    if (error) return res.status(400).json({ message: error });
    const saved = await MedicalRecord.update(req.params.id, req.user.user_id, record);
    if (!saved) return res.status(404).json({ message: 'Record not found.' });
    res.json({ message: 'Record updated.', record: saved });
};

exports.remove = async (req, res) => {
    const removed = await MedicalRecord.remove(req.params.id, req.user.user_id);
    if (!removed) return res.status(404).json({ message: 'Record not found.' });
    res.json({ message: 'Record deleted.' });
};

exports.getForPatient = async (req, res) => {
    const { patientId } = req.params;
    if (!(await MedicalRecord.doctorMayView(req.user.user_id, patientId))) {
        return res.status(403).json({ message: "You can only view your own patients' records." });
    }
    res.json({ records: await MedicalRecord.findByPatientId(patientId) });
};