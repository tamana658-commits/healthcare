// server/controllers/availabilityController.js
const DoctorAvailability = require('../models/DoctorAvailability');
const User = require('../models/User');

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SLOT_MINUTES = 240;
const toMinutes = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const isRealDate = (s) => {
    if (!DATE_RE.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Doctor-only — list their own weekly availability windows, used by the
// "manage my hours" page.
exports.getMyAvailability = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can view this.' });
        }
        const windows = await DoctorAvailability.findByDoctorId(req.user.user_id);
        res.status(200).json({ availability: windows });
    } catch (err) {
        console.error('Get availability error:', err);
        res.status(500).json({ message: 'Server error while fetching availability.' });
    }
};

// Doctor-only — add one weekly recurring window, e.g. "every Monday,
// 10:00–14:00, 30-minute slots". A doctor can add several windows for the
// same day (e.g. separate morning and evening blocks).
exports.addAvailability = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can set availability.' });
        }

        const { day_of_week, start_time, end_time, slot_duration_minutes } = req.body;

        if (day_of_week === undefined || day_of_week === null || !start_time || !end_time) {
            return res.status(400).json({ message: 'day_of_week, start_time, and end_time are required.' });
        }
        const day = Number(day_of_week);
        if (isNaN(day) || day < 0 || day > 6) {
            return res.status(400).json({ message: 'day_of_week must be between 0 (Sunday) and 6 (Saturday).' });
        }
        if (typeof start_time !== 'string' || typeof end_time !== 'string'
            || !TIME_RE.test(start_time) || !TIME_RE.test(end_time)) {
            return res.status(400).json({ message: 'start_time and end_time must be in HH:MM format.' });
        }
        const start = start_time.slice(0, 5);
        const end = end_time.slice(0, 5);
        if (toMinutes(start) >= toMinutes(end)) {
            return res.status(400).json({ message: 'end_time must be after start_time.' });
        }

        const requested = Number(slot_duration_minutes);
        const duration = slot_duration_minutes === undefined || slot_duration_minutes === null || slot_duration_minutes === ''
            ? 30 : requested;
        if (!Number.isInteger(duration) || duration < 5 || duration > MAX_SLOT_MINUTES) {
            return res.status(400).json({ message: `slot_duration_minutes must be a whole number between 5 and ${MAX_SLOT_MINUTES}.` });
        }
        if (duration > toMinutes(end) - toMinutes(start)) {
            return res.status(400).json({ message: 'Slot duration is longer than the availability window.' });
        }

        if (await DoctorAvailability.hasOverlap(req.user.user_id, day, start, end)) {
            return res.status(409).json({ message: 'This window overlaps an existing one on the same day.' });
        }

        const window = await DoctorAvailability.create({
            doctor_id: req.user.user_id,
            day_of_week: day,
            start_time: start,
            end_time: end,
            slot_duration_minutes: duration,
        });

        res.status(201).json({ message: 'Availability added.', availability: window });
    } catch (err) {
        console.error('Add availability error:', err);
        res.status(500).json({ message: 'Server error while adding availability.' });
    }
};

// Doctor-only — remove one of their own windows.
exports.deleteAvailability = async (req, res) => {
    try {
        if (req.user.role !== 'doctor') {
            return res.status(403).json({ message: 'Only doctors can remove availability.' });
        }

        const window = await DoctorAvailability.findById(req.params.id);
        if (!window) {
            return res.status(404).json({ message: 'Availability window not found.' });
        }
        if (String(window.doctor_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'You can only remove your own availability.' });
        }

        await DoctorAvailability.deleteById(req.params.id);
        res.status(200).json({ message: 'Availability removed.' });
    } catch (err) {
        console.error('Delete availability error:', err);
        res.status(500).json({ message: 'Server error while removing availability.' });
    }
};

// Public — for a given doctor + date, return every bookable slot time.
// This is what BookAppointment.js calls to render the slot picker.
exports.getAvailableSlots = async (req, res) => {
    try {
        const { doctorId } = req.params;
        const { date } = req.query; // expected format: 'YYYY-MM-DD'

        if (!date || !isRealDate(date)) {
            return res.status(400).json({ message: 'A valid date query param (YYYY-MM-DD) is required.' });
        }

        const doctor = await User.findById(doctorId);
        if (!doctor || doctor.role !== 'doctor') {
            return res.status(404).json({ message: 'Doctor not found.' });
        }

        const slots = await DoctorAvailability.getBookableSlots(doctorId, date);

        res.status(200).json({
            date,
            day_of_week: DAY_NAMES[new Date(`${date}T00:00:00`).getDay()],
            slots,
        });
    } catch (err) {
        console.error('Get available slots error:', err);
        res.status(500).json({ message: 'Server error while fetching available slots.' });
    }
};

// NEW — public. Returns just the set of days (0=Sun..6=Sat) this doctor
// has ANY availability window on, regardless of what's already booked.
// Lightweight compared to calling getAvailableSlots 14 times — this is
// what lets the booking page grey out date chips for days the doctor
// never set hours on, instead of the patient discovering that by
// clicking through each date one at a time.
exports.getAvailableDays = async (req, res) => {
    try {
        const { doctorId } = req.params;

        const doctor = await User.findById(doctorId);
        if (!doctor || doctor.role !== 'doctor') {
            return res.status(404).json({ message: 'Doctor not found.' });
        }

        const days = await DoctorAvailability.getDaysWithAvailability(doctorId);
        res.status(200).json({ days });
    } catch (err) {
        console.error('Get available days error:', err);
        res.status(500).json({ message: 'Server error while fetching available days.' });
    }
};