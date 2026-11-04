// src/components/AddToCalendar.js
//
// A small "Add to Google Calendar" link. Clicking it opens Google Calendar
// in a new tab with the title, date and time already filled in; the person
// only has to press Save. No Google account setup or keys are needed.
//
// Usage:
//   <AddToCalendar title="Appointment with Dr. Rao" start={appt.scheduled_at} details="..." />
//   <AddToCalendar title="Lab test pickup" start={booking.preferred_date} allDay />

const pad = (n) => String(n).padStart(2, "0");

// Local date + time with no timezone letter, so Google shows it at the same
// clock time the page shows (for example 10:30 stays 10:30).
function stamp(d) {
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

function dateOnly(d) {
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}

export function googleCalendarUrl({ title, start, minutes = 30, details = "", allDay = false }) {
    const begin = new Date(start);
    if (isNaN(begin.getTime())) return null;

    let dates;
    if (allDay) {
        // All-day events end on the NEXT day in Google's format.
        const next = new Date(begin);
        next.setDate(next.getDate() + 1);
        dates = `${dateOnly(begin)}/${dateOnly(next)}`;
    } else {
        const end = new Date(begin.getTime() + minutes * 60 * 1000);
        dates = `${stamp(begin)}/${stamp(end)}`;
    }

    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: title,
        dates,
        details,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function AddToCalendar({ title, start, minutes = 30, details = "", allDay = false }) {
    const url = googleCalendarUrl({ title, start, minutes, details, allDay });
    if (!url) return null;

    return (
        <a href={url} target="_blank" rel="noopener noreferrer" style={styles.link}>
            + Add to Calendar
        </a>
    );
}

const styles = {
    link: {
        background: "none",
        border: "1px solid #4ca0ab",
        color: "#4ca0ab",
        padding: "7px 16px",
        borderRadius: "20px",
        fontSize: "12.5px",
        fontWeight: 600,
        whiteSpace: "nowrap",
        textDecoration: "none",
        textAlign: "center",
    },
};

export default AddToCalendar;