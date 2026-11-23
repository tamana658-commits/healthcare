// server/services/googleCalendarService.js
//
// Puts every booked appointment on the clinic's Google Calendar and invites
// the patient and the doctor by email, so the event shows up in THEIR Google
// Calendar too. When an appointment is cancelled, the event is deleted and
// both people are told.
//
// Works like the Razorpay and email services: it uses one set of keys from
// .env, and it NEVER throws. If Google is not set up, or Google is down, the
// booking still succeeds and only a line is logged.
//
// Needs in .env (see .env.example):
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN
// Optional:
//   GOOGLE_CALENDAR_ID (default "primary"), GOOGLE_TIMEZONE (default "Asia/Kolkata")
const Appointment = require('../models/Appointment');

const TIMEZONE = process.env.GOOGLE_TIMEZONE || 'Asia/Kolkata';
const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID || 'primary';
const APPOINTMENT_MINUTES = 30; // appointments have no stored length

function isConfigured() {
    return Boolean(
        process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        process.env.GOOGLE_REFRESH_TOKEN
    );
}

let calendarClient = null;

// Created on first use, so the server starts fine even when Google is not
// set up or the package is not installed yet.
function getCalendar() {
    if (!isConfigured()) return null;
    if (!calendarClient) {
        const { auth, calendar } = require('@googleapis/calendar');
        const oauth2 = new auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
        oauth2.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
        calendarClient = calendar({ version: 'v3', auth: oauth2 });
    }
    return calendarClient;
}

// Local clock time without a timezone letter; Google applies TIMEZONE to it.
function localDateTime(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`;
}

async function createEvent({ appointment, patient, doctor }) {
    const calendar = getCalendar();
    if (!calendar) return;

    const start = new Date(appointment.scheduled_at);
    if (isNaN(start.getTime())) return;
    const end = new Date(start.getTime() + APPOINTMENT_MINUTES * 60 * 1000);

    const emails = [patient.email, doctor.email].filter(Boolean);
    const attendees = [...new Set(emails)].map((email) => ({ email }));

    const lines = [
        `Doctor: Dr. ${doctor.name}${doctor.specialty ? ` (${doctor.specialty})` : ''}`,
        `Patient: ${patient.name}`,
        `Type: ${appointment.consultation_mode === 'online' ? 'Online consultation (video call via ApolloCare > My Appointments)' : 'In-clinic visit'}`,
    ];
    if (appointment.reason) lines.push(`Reason: ${appointment.reason}`);
    lines.push('Booked on ApolloCare');

    const res = await calendar.events.insert({
        calendarId: CALENDAR_ID,
        sendUpdates: 'all', // Google emails the invitation to the attendees
        requestBody: {
            summary: `ApolloCare: ${patient.name} with Dr. ${doctor.name}`,
            description: lines.join('\n'),
            start: { dateTime: localDateTime(start), timeZone: TIMEZONE },
            end: { dateTime: localDateTime(end), timeZone: TIMEZONE },
            attendees,
            reminders: {
                useDefault: false,
                overrides: [
                    { method: 'popup', minutes: 60 },
                    { method: 'email', minutes: 24 * 60 },
                ],
            },
        },
    });

    // Remember the event so it can be deleted if the appointment is cancelled.
    await Appointment.setGoogleEventId(appointment.appointment_id, res.data.id);
    console.log(`Google Calendar: event created for appointment ${appointment.appointment_id}`);
}

async function deleteEvent(appointment) {
    const eventId = appointment && appointment.google_event_id;
    if (!eventId) return;
    const calendar = getCalendar();
    if (!calendar) return;

    try {
        await calendar.events.delete({ calendarId: CALENDAR_ID, eventId, sendUpdates: 'all' });
    } catch (err) {
        // 404/410 = the event is already gone, which is fine.
        const code = err && (err.code || (err.response && err.response.status));
        if (code !== 404 && code !== 410) throw err;
    }
    await Appointment.setGoogleEventId(appointment.appointment_id, null);
    console.log(`Google Calendar: event removed for appointment ${appointment.appointment_id}`);
}

// Fire-and-forget wrappers. Call these WITHOUT await.
function syncAppointmentBooked(args) {
    createEvent(args).catch((err) => {
        console.error('Google Calendar: could not create event —', (err && err.message) || err);
    });
}

function syncAppointmentCancelled(appointment) {
    deleteEvent(appointment).catch((err) => {
        console.error('Google Calendar: could not remove event —', (err && err.message) || err);
    });
}

module.exports = { syncAppointmentBooked, syncAppointmentCancelled, isConfigured };