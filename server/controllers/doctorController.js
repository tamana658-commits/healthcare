// server/controllers/doctorController.js
const User = require('../models/User');

// Public — patients only see doctors who have finished setting up their
// specialty and city. A doctor who just logged in for the first time
// with an admin-issued login won't show up here yet.
// Optional ?specialty=...&city=... query params narrow the list down —
// used by the specialty grid, city browser, and the "Find a Doctor" form
// on the frontend. Both are optional; omitting them returns everyone
// with a completed profile.
//
// NOTE: User.findCompletedDoctors no longer returns email or phone, so
// this public route can't be used to collect doctors' contact details.
exports.getAllDoctors = async (req, res) => {
    try {
        const { specialty, city } = req.query;

        // No ?page= in the URL: return everyone, exactly as before, so any
        // page that still expects the full list keeps working.
        if (req.query.page === undefined) {
            const doctors = await User.findCompletedDoctors({ specialty, city });
            return res.status(200).json({ doctors });
        }

        // ?page=2 (and optional ?limit=): return one page of doctors, 10 by
        // default, never more than 50 at a time.
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
        const total = await User.countCompletedDoctors({ specialty, city });
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        // A page past the end (for example after a doctor was removed)
        // quietly becomes the last page.
        const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), totalPages);

        const doctors = await User.findCompletedDoctors({
            specialty,
            city,
            limit: pageSize,
            offset: (page - 1) * pageSize,
        });

        res.status(200).json({ doctors, pagination: { page, pageSize, total, totalPages } });
    } catch (err) {
        console.error('Get doctors error:', err);
        res.status(500).json({ message: 'Server error while fetching doctors.' });
    }
};

// Doctor-only — powers the doctor's own dashboard. Lets a logged-in doctor
// see their own record (including specialty/city/consultation_fee, even if
// still empty) so the dashboard can show a "complete your profile" prompt.
exports.getOwnProfile = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can access this.' });
        }

        const doctor = await User.findById(req.user.user_id);
        if (!doctor) {
            return res.status(404).json({ message: 'Doctor not found.' });
        }

        res.status(200).json({ doctor });
    } catch (err) {
        console.error('Get own profile error:', err);
        res.status(500).json({ message: 'Server error while fetching profile.' });
    }
};

// Doctor-only — lets a logged-in doctor fill in their own specialty, city,
// and consultation_fee. req.user comes from the JWT. consultation_fee is
// optional and nullable: sending null/empty clears it, sending a number
// sets it, and omitting the key entirely also clears it (treated as null)
// so the dashboard's "leave blank to not charge yet" behavior works.
exports.updateOwnProfile = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can update this profile.' });
        }

        const { specialty, city, consultation_fee } = req.body;
        if (!specialty || !city) {
            return res.status(400).json({ message: 'Specialty and city are required.' });
        }

        let feeToSave = null;
        if (consultation_fee !== undefined && consultation_fee !== null && consultation_fee !== '') {
            if (isNaN(consultation_fee) || Number(consultation_fee) < 0) {
                return res.status(400).json({ message: 'Consultation fee must be a positive number.' });
            }
            feeToSave = Number(consultation_fee);
        }

        const doctor = await User.updateDoctorProfile(req.user.user_id, {
            specialty,
            city,
            consultation_fee: feeToSave,
        });
        res.status(200).json({ message: 'Profile updated.', doctor });
    } catch (err) {
        console.error('Update doctor profile error:', err);
        res.status(500).json({ message: 'Server error while updating profile.' });
    }
};

// Public — a single doctor's public details, used by the booking page.
// CHANGED — uses User.findPublicDoctorById, which returns only
// name/specialty/city/fee and only for doctors with a completed profile.
// Before, this returned the whole user record including email and phone
// (and doctors who hadn't finished their profile).
exports.getDoctorById = async (req, res) => {
    try {
        const doctor = await User.findPublicDoctorById(req.params.id);
        if (!doctor) {
            return res.status(404).json({ message: 'Doctor not found.' });
        }
        res.status(200).json({ doctor });
    } catch (err) {
        console.error('Get doctor by id error:', err);
        res.status(500).json({ message: 'Server error while fetching doctor.' });
    }
};