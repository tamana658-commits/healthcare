// server/controllers/labTestController.js
const LabTest = require('../models/LabTest');

const VALID_SAMPLE_TYPES = ['Blood', 'Urine', 'Stool', 'Swab', 'Saliva', 'Other'];

// Public — any visitor can browse available lab tests. Matches the
// pattern medicineController.getAllMedicines already uses for the
// Buy Medicines page.
exports.getAllTests = async (req, res) => {
    try {
        const tests = await LabTest.findAll();
        res.status(200).json({ tests });
    } catch (err) {
        console.error('Get lab tests error:', err);
        res.status(500).json({ message: 'Server error while fetching lab tests.' });
    }
};

// CHANGED — this is now DOCTOR-only, not admin-only. Doctors add tests
// to the shared catalog (there's no "my tests" ownership — any doctor's
// addition becomes visible to every patient, same as the medicines
// catalog isn't tied to whichever admin added an item). The catalog
// starts EMPTY; there's no seed data anymore, since tests are meant to
// be added through this endpoint by real doctors as they go.
exports.addTest = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can add lab tests.' });
        }

        const { name, category, description, price, sample_type, fasting_required, report_time } = req.body;

        if (!name || !category || !price || !sample_type || !report_time) {
            return res.status(400).json({
                message: 'name, category, price, sample_type, and report_time are required.',
            });
        }

        if (isNaN(price) || Number(price) <= 0) {
            return res.status(400).json({ message: 'Price must be a positive number.' });
        }

        if (!VALID_SAMPLE_TYPES.includes(sample_type)) {
            return res.status(400).json({
                message: `sample_type must be one of: ${VALID_SAMPLE_TYPES.join(', ')}.`,
            });
        }

        const test = await LabTest.create({
            name,
            category,
            description,
            price: Number(price),
            sample_type,
            fasting_required: !!fasting_required,
            report_time,
        });

        res.status(201).json({ message: 'Lab test added.', test });
    } catch (err) {
        console.error('Add lab test error:', err);
        res.status(500).json({ message: 'Server error while adding lab test.' });
    }
};

// CHANGED — both doctors and admins can delete a test from the catalog
// (doctors, since they're the ones adding tests now and may need to
// remove a mistaken entry; admins, for moderation). Past bookings are NOT
// deleted: they keep their saved test name and price, and their test link
// is simply cleared (ON DELETE SET NULL).
exports.deleteTest = async (req, res) => {
    try {
        if (!['doctor', 'admin'].includes(req.user.role)) {
            return res.status(403).json({ message: 'Only doctors or admins can delete lab tests.' });
        }

        const test = await LabTest.findById(req.params.id);
        if (!test) {
            return res.status(404).json({ message: 'Lab test not found.' });
        }

        const affectedBookings = await LabTest.countBookingsFor(req.params.id);
        await LabTest.deleteById(req.params.id);

        const message = affectedBookings > 0
            ? `"${test.name}" deleted. ${affectedBookings} past booking(s) kept their saved test name and price.`
            : `"${test.name}" deleted.`;

        res.status(200).json({ message });
    } catch (err) {
        console.error('Delete lab test error:', err);
        res.status(500).json({ message: 'Server error while deleting lab test.' });
    }
};