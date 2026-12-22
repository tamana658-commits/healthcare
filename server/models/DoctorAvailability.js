// server/models/DoctorAvailability.js
const pool = require('../config/db');
const User = require('./User');
const Appointment = require('./Appointment');

const DoctorAvailability = {
    async findByDoctorId(doctorId) {
        const [rows] = await pool.query(
            `SELECT * FROM doctor_availability WHERE doctor_id = ? ORDER BY day_of_week, start_time`,
            [doctorId]
        );
        return rows;
    },

    async findByDoctorAndDay(doctorId, dayOfWeek) {
        const [rows] = await pool.query(
            `SELECT * FROM doctor_availability WHERE doctor_id = ? AND day_of_week = ? ORDER BY start_time`,
            [doctorId, dayOfWeek]
        );
        return rows;
    },

    async findById(availabilityId) {
        const [rows] = await pool.query(
            'SELECT * FROM doctor_availability WHERE availability_id = ? LIMIT 1',
            [availabilityId]
        );
        return rows[0];
    },

    async create({ doctor_id, day_of_week, start_time, end_time, slot_duration_minutes = 30 }) {
        const [result] = await pool.query(
            `INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes)
             VALUES (?, ?, ?, ?, ?)`,
            [doctor_id, day_of_week, start_time, end_time, slot_duration_minutes]
        );
        return this.findById(result.insertId);
    },

    // True if [start, end) overlaps any existing window for this doctor on
    // this weekday. Back-to-back windows (10:00-12:00 then 12:00-14:00) are fine.
    async hasOverlap(doctorId, dayOfWeek, start, end) {
        const [rows] = await pool.query(
            `SELECT 1 FROM doctor_availability
             WHERE doctor_id = ? AND day_of_week = ? AND start_time < ? AND end_time > ?
             LIMIT 1`,
            [doctorId, dayOfWeek, end, start]
        );
        return rows.length > 0;
    },

    async deleteById(availabilityId) {
        await pool.query('DELETE FROM doctor_availability WHERE availability_id = ?', [availabilityId]);
    },

    // NEW — the distinct set of days (0=Sun..6=Sat) a doctor has ANY
    // window configured for, regardless of whether every slot on those
    // days is currently free. Used by the booking page to grey out date
    // chips for days the doctor never set hours on at all, instead of
    // making the patient click each date to discover it's empty.
    async getDaysWithAvailability(doctorId) {
        if (!(await User.isActive(doctorId))) return [];
        const [rows] = await pool.query(
            'SELECT DISTINCT day_of_week FROM doctor_availability WHERE doctor_id = ? ORDER BY day_of_week',
            [doctorId]
        );
        return rows.map((r) => r.day_of_week);
    },

    // ---- The core scheduling logic ----
    //
    // Given a doctor and a specific calendar date, returns every bookable
    // slot time ("HH:MM:SS" strings) for that date: generated from the
    // doctor's recurring weekly windows for that day of week, minus
    // whatever's already booked, minus anything already in the past if
    // the date is today.
    //
    // THIS SAME FUNCTION backs both:
    //   1. GET /api/availability/:doctorId/slots — what the patient sees
    //      in the slot picker
    //   2. appointmentController's booking validation — what the server
    //      actually allows to be booked
    // Using one function for both means the picker and the enforcement
    // can never drift apart from each other.
    async getBookableSlots(doctorId, dateStr) {
        // A disabled doctor has no slots, so nobody can book them.
        if (!(await User.isActive(doctorId))) return [];
        const dayOfWeek = new Date(`${dateStr}T00:00:00`).getDay(); // 0=Sun..6=Sat
        const windows = await this.findByDoctorAndDay(doctorId, dayOfWeek);
        if (windows.length === 0) return [];

        // Build every candidate slot time from each window. A Set collapses
        // any accidental overlap between two windows on the same day.
        const candidateTimes = new Set();
        for (const w of windows) {
            const [startHour, startMin] = w.start_time.split(':').map(Number);
            const [endHour, endMin] = w.end_time.split(':').map(Number);
            let cursor = startHour * 60 + startMin;
            const end = endHour * 60 + endMin;

            while (cursor + w.slot_duration_minutes <= end) {
                const hh = String(Math.floor(cursor / 60)).padStart(2, '0');
                const mm = String(cursor % 60).padStart(2, '0');
                candidateTimes.add(`${hh}:${mm}:00`);
                cursor += w.slot_duration_minutes;
            }
        }

        // Remove anything already booked (any non-cancelled appointment
        // for this doctor on this date).
        const bookedTimes = await Appointment.findBookedTimesForDoctorOnDate(doctorId, dateStr);
        const bookedSet = new Set(bookedTimes.map((t) => t.slice(0, 8)));

        // If the date is today, drop slots that have already passed.
        // NOTE: this compares against the SERVER's local clock/timezone,
        // same assumption the rest of the app already makes for
        // scheduled_at — fine for a single-timezone deployment, but would
        // need real timezone handling before this could safely serve
        // doctors/patients across multiple timezones.
        const now = new Date();
        // Local calendar date (toISOString() is UTC, which is the wrong day
        // for several hours every night in India).
        const pad = (n) => String(n).padStart(2, '0');
        const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        const isToday = dateStr === todayStr;

        // Past dates have no bookable slots (YYYY-MM-DD strings compare correctly).
        if (dateStr < todayStr) return [];

        return Array.from(candidateTimes)
            .sort()
            .filter((t) => !bookedSet.has(t))
            .filter((t) => {
                if (!isToday) return true;
                const [hh, mm] = t.split(':').map(Number);
                const slotMoment = new Date(now);
                slotMoment.setHours(hh, mm, 0, 0);
                return slotMoment > now;
            });
    },
};
 
module.exports = DoctorAvailability;