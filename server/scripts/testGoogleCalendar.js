// server/scripts/testGoogleCalendar.js
// Run:  node scripts/testGoogleCalendar.js
// Checks every step of the Google Calendar connection and tells you in plain
// words what is wrong. It creates a harmless test event, then deletes it.
require('dotenv').config();
const { describeError } = require('../services/googleCalendarService');

const ok = (m) => console.log(`  OK    ${m}`);
const bad = (m) => console.log(`  FAIL  ${m}`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
    let problems = 0;
    console.log('\n1. Keys in .env');
    for (const key of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN']) {
        if (process.env[key]) ok(`${key} is set`);
        else { bad(`${key} is missing. Put it in server/.env (the token comes from scripts/getGoogleRefreshToken.js).`); problems++; }
    }
    if (problems) return finish(problems);

    console.log('\n2. Google package');
    let google;
    try { google = require('@googleapis/calendar'); ok('@googleapis/calendar is installed'); }
    catch (err) { bad(describeError(err)); return finish(1); }

    const oauth2 = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
    oauth2.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });

    console.log('\n3. Permission from Google (refresh token)');
    try { await oauth2.getAccessToken(); ok('Google accepted the refresh token'); }
    catch (err) { bad(describeError(err)); return finish(1); }

    const calendar = google.calendar({ version: 'v3', auth: oauth2 });
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';
    const timeZone = process.env.GOOGLE_TIMEZONE || 'Asia/Kolkata';

    console.log('\n4. Your calendar');
    try { const res = await calendar.calendars.get({ calendarId }); ok(`found calendar "${res.data.summary}"`); }
    catch (err) { bad(describeError(err)); return finish(1); }

    console.log('\n5. Create a test event');
    let eventId;
    try {
        const start = new Date(Date.now() + 60 * 60 * 1000);
        const end = new Date(start.getTime() + 15 * 60 * 1000);
        const p = (n) => String(n).padStart(2, '0');
        const local = (d) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`;
        const res = await calendar.events.insert({
            calendarId,
            requestBody: {
                summary: 'ApolloCare TEST event (deleted in 20 seconds)',
                start: { dateTime: local(start), timeZone },
                end: { dateTime: local(end), timeZone },
            },
        });
        eventId = res.data.id;
        ok('event created. Open Google Calendar now and look 1 hour from now');
        if (res.data.htmlLink) console.log(`        ${res.data.htmlLink}`);
    } catch (err) { bad(describeError(err)); return finish(1); }

    await wait(20000);
    try { await calendar.events.delete({ calendarId, eventId }); ok('test event deleted again'); }
    catch (err) { bad(`could not delete the test event: ${describeError(err)}`); problems++; }

    console.log('\n6. Database column');
    try {
        const pool = require('../config/db');
        const [rows] = await pool.query(
            `SELECT 1 FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'appointments' AND COLUMN_NAME = 'google_event_id' LIMIT 1`
        );
        if (rows.length) ok('appointments.google_event_id exists');
        else { bad('appointments.google_event_id is missing. Run: node db/migrate.js'); problems++; }
        await pool.end();
    } catch (err) { bad(`could not check the database: ${err.message}`); problems++; }

    finish(problems);
}

function finish(problems) {
    console.log(problems === 0
        ? '\nAll good. New appointments will now appear in your Google Calendar.\n'
        : `\n${problems} problem(s) found. Fix the FAIL lines above, then run this again.\n`);
    process.exit(problems === 0 ? 0 : 1);
}

main().catch((err) => { bad(describeError(err)); process.exit(1); });