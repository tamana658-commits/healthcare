// server/controllers/prescriptionController.js
const Prescription = require('../models/Prescription');
const Appointment = require('../models/Appointment');
const { sendPrescriptionEmail } = require('../services/emailService');

// Doctor-only — create or update the prescription for one of their own
// COMPLETED appointments. There's at most one prescription per
// appointment (enforced by a UNIQUE constraint), so calling this again
// just edits the existing one instead of creating a duplicate.
exports.savePrescription = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can write prescriptions.' });
        }

        const { appointment_id, content } = req.body;
        if (!appointment_id || !content || !content.trim()) {
            return res.status(400).json({ message: 'appointment_id and content are required.' });
        }

        const appointment = await Appointment.findById(appointment_id);
        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found.' });
        }
        if (String(appointment.doctor_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'You can only write prescriptions for your own appointments.' });
        }
        // The one hard rule from the design: a prescription can only be
        // written once the visit itself is marked done, never before.
        if (appointment.status !== 'completed') {
            return res.status(400).json({
                message: 'You can only write a prescription after marking this appointment completed.',
            });
        }

        const existing = await Prescription.findByAppointmentId(appointment_id);
        const prescription = existing
            ? await Prescription.updateContent(existing.prescription_id, content.trim())
            : await Prescription.create({
                appointment_id,
                doctor_id: appointment.doctor_id,
                patient_id: appointment.patient_id,
                content: content.trim(),
            });

        // Saving the same text again is not news, so no second email.
        if (!existing || existing.content !== content.trim()) {
            sendPrescriptionEmail({ appointment, isUpdate: Boolean(existing) });
        }

        res.status(200).json({ message: 'Prescription saved.', prescription });
    } catch (err) {
        console.error('Save prescription error:', err);
        res.status(500).json({ message: 'Server error while saving prescription.' });
    }
};

// Doctor or patient on that SPECIFIC appointment only — fetch the
// prescription for it, or null if the doctor hasn't written one yet
// (a normal state, not an error, so the frontend can render "not written
// yet" instead of treating it as a failure).
exports.getPrescriptionForAppointment = async (req, res) => {
    try {
        const { appointmentId } = req.params;
        const appointment = await Appointment.findById(appointmentId);
        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found.' });
        }

        const isDoctor = String(appointment.doctor_id) === String(req.user.user_id);
        const isPatient = String(appointment.patient_id) === String(req.user.user_id);
        if (!isDoctor && !isPatient) {
            return res.status(403).json({ message: 'You do not have access to this appointment.' });
        }

        const prescription = await Prescription.findByAppointmentId(appointmentId);
        res.status(200).json({ prescription: prescription || null, appointment });
    } catch (err) {
        console.error('Get prescription error:', err);
        res.status(500).json({ message: 'Server error while fetching prescription.' });
    }
};

// Patient-only — every prescription ever written for them, most recent
// visit first. This is what powers the Medical History page.
exports.getMyPrescriptions = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can view this.' });
        }
        const prescriptions = await Prescription.findByPatientId(req.user.user_id);
        res.status(200).json({ prescriptions });
    } catch (err) {
        console.error('Get my prescriptions error:', err);
        res.status(500).json({ message: 'Server error while fetching prescriptions.' });
    }
};