// server/services/emailService.js
const pool = require('../config/db');
const transporter = require('../config/mailer');

const FROM_ADDRESS = process.env.SMTP_FROM || `"ApolloCare" <${process.env.SMTP_USER}>`;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL; // same var seedAdmin.js already relies on

// NEW — turns characters that mean something in HTML into harmless text.
// Every value that came from a user (names, reasons, contact messages...)
// goes through this before being placed into an email. Without it, someone
// could submit <a href="evil">Click to verify</a> as their "message" and
// it would show up as a real clickable link in the admin's inbox.
function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Subject lines can't contain line breaks (a classic email-injection
// trick), so flatten them to a single line.
function oneLine(value) {
    return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

// Every send is fire-and-forget: a booking must NEVER fail because of a
// mail error. Do not `await` this in a way that blocks the HTTP response —
// call it and move on. Every internal error is caught and logged, never
// thrown back to the caller.
function sendMail({ to, subject, html }) {
    if (!to) {
        console.warn(`Mailer: skipped "${subject}" — no recipient address provided.`);
        return;
    }
    transporter.sendMail({ from: FROM_ADDRESS, to, subject, html })
        .then(() => {
            console.log(`Mailer: sent "${subject}" to ${to}`);
        })
        .catch((err) => {
            console.error(`Mailer: failed to send "${subject}" to ${to} —`, err.message);
        });
}

function formatWhen(scheduledAt) {
    return new Date(scheduledAt).toLocaleString('en-IN', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/**
 * Fires all three booking-confirmation emails at once: patient, doctor,
 * and admin. Call this from EVERY code path where an appointment actually
 * becomes booked — both the no-fee instant path and the Razorpay-paid path
 * in appointmentController.js.
 *
 * @param {Object} params
 * @param {Object} params.appointment - { appointment_id, scheduled_at, reason, amount_paid }
 * @param {Object} params.patient     - { name, email }
 * @param {Object} params.doctor      - { name, email, specialty }
 */
function sendAppointmentBookedEmails({ appointment, patient, doctor }) {
    const when = escapeHtml(formatWhen(appointment.scheduled_at));

    const patientName = escapeHtml(patient.name);
    const patientEmail = escapeHtml(patient.email);
    const doctorName = escapeHtml(doctor.name);
    const specialty = escapeHtml(doctor.specialty);

    const feeLine = appointment.amount_paid
        ? `<p>Amount paid: &#8377;${escapeHtml(appointment.amount_paid)}</p>`
        : '';
    const reasonLine = appointment.reason
        ? `<p><strong>Reason:</strong> ${escapeHtml(appointment.reason)}</p>`
        : '';
    const isOnline = appointment.consultation_mode === 'online';
    const modeLine = `<p><strong>Visit type:</strong> ${isOnline ? 'Online consultation' : 'In-clinic visit'}</p>`;
    const onlineNote = isOnline
        ? '<p>This is an online consultation. Once the doctor confirms, a <strong>Join video call</strong> button appears under <strong>My Appointments</strong> on ApolloCare. It becomes active a minute before your appointment time. You can also use <strong>Messages</strong> to chat with the doctor.</p>'
        : '';

    // --- Patient: booking confirmation ---
    sendMail({
        to: patient.email,
        subject: 'Your ApolloCare appointment is booked',
        html: `
            <p>Hi ${patientName},</p>
            <p>Your appointment with <strong>Dr. ${doctorName}</strong> (${specialty}) is booked.</p>
            <p><strong>When:</strong> ${when}</p>
            ${modeLine}
            ${reasonLine}
            ${feeLine}
            ${onlineNote}
            <p>You'll get another email once the doctor confirms.</p>
        `,
    });

    // --- Doctor: new booking alert ---
    sendMail({
        to: doctor.email,
        subject: 'New appointment booked',
        html: `
            <p>Hi Dr. ${doctorName},</p>
            <p><strong>${patientName}</strong> just booked an appointment with you.</p>
            <p><strong>When:</strong> ${when}</p>
            ${modeLine}
            ${reasonLine}
            <p>Log in to your dashboard to confirm or decline.</p>
        `,
    });

    // --- Admin: notification copy ---
    sendMail({
        to: ADMIN_EMAIL,
        subject: 'New appointment booked (copy)',
        html: `
            <p>New appointment booked on ApolloCare.</p>
            <p><strong>Patient:</strong> ${patientName} (${patientEmail})</p>
            <p><strong>Doctor:</strong> Dr. ${doctorName} (${specialty})</p>
            <p><strong>When:</strong> ${when}</p>
            ${modeLine}
            ${feeLine}
        `,
    });
}

/**
 * Fires on every new PATIENT signup: a welcome email to the patient, and
 * a notification copy to the admin. Public signup (POST /api/signup) is
 * patient-only — doctor accounts are created separately by an admin via
 * POST /api/admin/doctors — so this only ever needs to handle one role.
 *
 * @param {Object} params
 * @param {Object} params.user - { name, email, phone }
 */
function sendPatientSignupEmails({ user }) {
    const name = escapeHtml(user.name);

    // --- Patient: welcome email ---
    sendMail({
        to: user.email,
        subject: 'Welcome to ApolloCare',
        html: `
            <p>Hi ${name},</p>
            <p>Your ApolloCare account is ready. You can now find doctors, book appointments, and order medicines from your dashboard.</p>
            <p>Glad to have you here.</p>
        `,
    });

    // --- Admin: notification copy ---
    sendMail({
        to: ADMIN_EMAIL,
        subject: 'New patient signed up',
        html: `
            <p>A new patient just signed up on ApolloCare.</p>
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> ${escapeHtml(user.email)}</p>
            <p><strong>Phone:</strong> ${escapeHtml(user.phone)}</p>
        `,
    });
}

// The membership email takes a raw `membership` row (from the memberships
// table), so this does its own lookup of the patient's name/email rather
// than requiring every call site to join it in first.
async function getMembershipPatient(membership) {
    const [rows] = await pool.query(
        'SELECT name, email FROM users WHERE user_id = ? LIMIT 1',
        [membership.user_id]
    );
    return rows[0];
}

/**
 * Fires once a membership payment is verified. A receipt, not a
 * celebration — kept low-key since it fires every time someone
 * (re)joins.
 *
 * @param {Object} params
 * @param {Object} params.membership - a memberships table row
 */
async function sendMembershipRenewedEmail({ membership }) {
    const patient = await getMembershipPatient(membership);
    if (!patient) return;

    const accessUntil = membership.current_end
        ? new Date(membership.current_end).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })
        : null;

    sendMail({
        to: patient.email,
        subject: 'ApolloCare Membership — payment received',
        html: `
            <p>Hi ${escapeHtml(patient.name)},</p>
            <p>Your ApolloCare Membership payment of &#8377;${escapeHtml(membership.amount)} went through.</p>
            ${accessUntil ? `<p>Your access is valid until <strong>${escapeHtml(accessUntil)}</strong>.</p>` : ''}
            <p>Thanks for staying with us.</p>
        `,
    });
}

/**
 * Fires on every submission of the public Contact page — a copy to the
 * admin so a message left through the site is actually seen, not just
 * silently stored in the database. Fire-and-forget, same as every other
 * notification here: a mail hiccup must never fail the person's
 * submission (contactController already saves the message to the
 * database before this is even called).
 *
 * @param {Object} params
 * @param {Object} params.contact - { name, email, message }
 */
function sendContactMessageEmail({ contact }) {
    sendMail({
        to: ADMIN_EMAIL,
        subject: `New contact message from ${oneLine(contact.name)}`,
        html: `
            <p>New message from the ApolloCare Contact page.</p>
            <p><strong>Name:</strong> ${escapeHtml(contact.name)}</p>
            <p><strong>Email:</strong> ${escapeHtml(contact.email)}</p>
            <p><strong>Message:</strong></p>
            <p style="white-space: pre-wrap;">${escapeHtml(contact.message)}</p>
        `,
    });
}

/**
 * Password reset link. The link is only ever sent to the address on the
 * account, expires in 1 hour and works once.
 *
 * @param {Object} params
 * @param {Object} params.user     - { name, email }
 * @param {string} params.resetUrl - full link to the reset page
 */
function sendPasswordResetEmail({ user, resetUrl }) {
    sendMail({
        to: user.email,
        subject: 'Reset your ApolloCare password',
        html: `
            <p>Hi ${escapeHtml(user.name)},</p>
            <p>We received a request to reset your ApolloCare password. This link works for 1 hour:</p>
            <p><a href="${escapeHtml(resetUrl)}">Reset my password</a></p>
            <p>If you did not ask for this, ignore this email. Your password stays the same.</p>
        `,
    });
}

const ORDER_EMAIL = {
    shipped: { subject: 'has shipped', line: 'Good news: your order has been shipped.' },
    out_for_delivery: { subject: 'is out for delivery', line: 'Your order is out for delivery and should reach you today.' },
    delivered: { subject: 'has been delivered', line: 'Your order has been delivered. We hope it all arrived well.' },
};

/**
 * Tells the customer when their medicine order moves forward.
 *
 * @param {Object} params
 * @param {Object} params.customer - { name, email }
 * @param {Object} params.order    - an orders row (after the update)
 * @param {string} params.status   - shipped | out_for_delivery | delivered
 */
function sendOrderStatusEmail({ customer, order, status }) {
    const copy = ORDER_EMAIL[status];
    if (!copy) return;

    const trackingLine = order.tracking_number
        ? `<p><strong>Tracking:</strong> ${escapeHtml(order.courier ? order.courier + ' · ' : '')}${escapeHtml(order.tracking_number)}</p>`
        : '';

    sendMail({
        to: customer.email,
        subject: `Your ApolloCare order #${order.order_id} ${copy.subject}`,
        html: `
            <p>Hi ${escapeHtml(customer.name)},</p>
            <p>${copy.line}</p>
            <p><strong>Order:</strong> #${escapeHtml(order.order_id)} (&#8377;${escapeHtml(order.total_amount)})</p>
            ${trackingLine}
            <p>You can follow it any time under My Orders.</p>
        `,
    });
}

const LAB_EMAIL = {
    sample_collected: { subject: 'sample collected', line: 'Our team has collected your sample. We will let you know once the test is complete.' },
    completed: { subject: 'completed', line: 'Your lab test is complete.' },
};

/**
 * Tells the patient when their lab test moves forward.
 *
 * @param {Object} params
 * @param {Object} params.booking - a lab booking row joined with patient_name / patient_email
 * @param {string} params.status  - sample_collected | completed
 */
function sendLabStatusEmail({ booking, status }) {
    const copy = LAB_EMAIL[status];
    if (!copy) return;

    sendMail({
        to: booking.patient_email,
        subject: `Your lab test "${oneLine(booking.test_name)}" — ${copy.subject}`,
        html: `
            <p>Hi ${escapeHtml(booking.patient_name)},</p>
            <p>${copy.line}</p>
            <p><strong>Test:</strong> ${escapeHtml(booking.test_name)}</p>
            <p>You can follow it any time under Lab Bookings.</p>
        `,
    });
}

const APP_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

/**
 * Tells people when an existing appointment changes.
 *   confirmed / completed -> patient
 *   cancelled             -> patient, doctor and admin
 *
 * @param {Object} params
 * @param {Object} params.appointment - an appointments row joined with patient_* / doctor_* (Appointment.findById)
 * @param {string} params.status      - confirmed | completed | cancelled
 * @param {string} [params.cancelledBy] - 'patient' or 'doctor'
 */
function sendAppointmentStatusEmails({ appointment, status, cancelledBy }) {
    const when = escapeHtml(formatWhen(appointment.scheduled_at));
    const patientName = escapeHtml(appointment.patient_name);
    const doctorName = escapeHtml(appointment.doctor_name);
    const whenLine = `<p><strong>When:</strong> ${when}</p>`;

    if (status === 'confirmed') {
        const onlineNote = appointment.consultation_mode === 'online'
            ? '<p>This is an online consultation. The <strong>Join video call</strong> button is under <strong>My Appointments</strong>.</p>'
            : '';
        sendMail({
            to: appointment.patient_email,
            subject: 'Your ApolloCare appointment is confirmed',
            html: `
                <p>Hi ${patientName},</p>
                <p>Dr. ${doctorName} has confirmed your appointment.</p>
                ${whenLine}
                ${onlineNote}
            `,
        });
        return;
    }

    if (status === 'completed') {
        sendMail({
            to: appointment.patient_email,
            subject: 'Your ApolloCare visit is complete',
            html: `
                <p>Hi ${patientName},</p>
                <p>Your visit with Dr. ${doctorName} has been marked complete.</p>
                ${whenLine}
                <p>If the doctor adds a prescription, we'll email you.</p>
            `,
        });
        return;
    }

    if (status !== 'cancelled') return;

    const refunded = appointment.payment_status === 'refunded';
    const refundLine = refunded
        ? `<p>A refund of &#8377;${escapeHtml(appointment.amount_paid)} has been started. It should reach your original payment method in about 5–7 working days.</p>`
        : '';
    const who = cancelledBy === 'doctor' ? `Dr. ${doctorName}`
        : cancelledBy === 'admin' ? 'the clinic'
        : 'you';

    sendMail({
        to: appointment.patient_email,
        subject: 'Your ApolloCare appointment was cancelled',
        html: `
            <p>Hi ${patientName},</p>
            <p>Your appointment with Dr. ${doctorName} was cancelled by ${who}.</p>
            ${whenLine}
            ${refundLine}
        `,
    });
    sendMail({
        to: appointment.doctor_email,
        subject: 'Appointment cancelled',
        html: `
            <p>Hi Dr. ${doctorName},</p>
            <p>The appointment with <strong>${patientName}</strong> was cancelled by ${cancelledBy === 'doctor' ? 'you' : cancelledBy === 'admin' ? 'the clinic admin' : 'the patient'}.</p>
            ${whenLine}
        `,
    });
    sendMail({
        to: ADMIN_EMAIL,
        subject: 'Appointment cancelled (copy)',
        html: `
            <p>An appointment was cancelled by the ${escapeHtml(cancelledBy)}.</p>
            <p><strong>Patient:</strong> ${patientName}</p>
            <p><strong>Doctor:</strong> Dr. ${doctorName}</p>
            ${whenLine}
            ${refunded ? `<p>Refunded: &#8377;${escapeHtml(appointment.amount_paid)}</p>` : ''}
        `,
    });
}

/**
 * Tells the patient a prescription was added or changed. The medical text
 * itself is deliberately left out of the email; the link needs a login.
 *
 * @param {Object} params
 * @param {Object} params.appointment - Appointment.findById row
 * @param {boolean} params.isUpdate
 */
function sendPrescriptionEmail({ appointment, isUpdate }) {
    const link = `${APP_URL}/prescriptions/${appointment.appointment_id}`;
    sendMail({
        to: appointment.patient_email,
        subject: isUpdate ? 'Your ApolloCare prescription was updated' : 'Your ApolloCare prescription is ready',
        html: `
            <p>Hi ${escapeHtml(appointment.patient_name)},</p>
            <p>Dr. ${escapeHtml(appointment.doctor_name)} has ${isUpdate ? 'updated' : 'added'} the prescription for your visit on ${escapeHtml(formatWhen(appointment.scheduled_at))}.</p>
            <p><a href="${escapeHtml(link)}">View prescription</a></p>
        `,
    });
}

/** Sent right after a medicine order is paid. */
function sendOrderPlacedEmails({ customer, order, items }) {
    const rows = items.map((i) =>
        `<li>${escapeHtml(i.name)} &times; ${escapeHtml(i.quantity)}</li>`).join('');
    sendMail({
        to: customer.email,
        subject: `Thank you! Your ApolloCare order #${oneLine(order.order_id)} is confirmed`,
        html: `
            <p>Hi ${escapeHtml(customer.name)},</p>
            <p>We received your payment of &#8377;${escapeHtml(order.total_amount)}. Your order is being prepared.</p>
            <ul>${rows}</ul>
            <p>We'll email you again when it ships. You can follow it under My Orders.</p>
        `,
    });
    sendMail({
        to: ADMIN_EMAIL,
        subject: `New paid order #${oneLine(order.order_id)}`,
        html: `
            <p>A medicine order was just paid and needs to be shipped.</p>
            <p><strong>Customer:</strong> ${escapeHtml(customer.name)} (${escapeHtml(customer.email)})</p>
            <p><strong>Total:</strong> &#8377;${escapeHtml(order.total_amount)}</p>
            <ul>${rows}</ul>
        `,
    });
}

/** Sent right after a lab booking is paid. `booking` is the LabBooking row (with patient_* and test_name). */
function sendLabBookedEmails({ booking }) {
    sendMail({
        to: booking.patient_email,
        subject: `Your lab test "${oneLine(booking.test_name)}" is booked`,
        html: `
            <p>Hi ${escapeHtml(booking.patient_name)},</p>
            <p>We received your payment of &#8377;${escapeHtml(booking.price)}. Our team will contact you to confirm sample pickup.</p>
            <p><strong>Test:</strong> ${escapeHtml(booking.test_name)}</p>
            <p>You can follow it any time under Lab Bookings.</p>
        `,
    });
    sendMail({
        to: ADMIN_EMAIL,
        subject: `New paid lab booking #${oneLine(booking.booking_id)}`,
        html: `
            <p>A lab test was just paid and needs a pickup to be arranged.</p>
            <p><strong>Patient:</strong> ${escapeHtml(booking.patient_name)} (${escapeHtml(booking.patient_email)})</p>
            <p><strong>Test:</strong> ${escapeHtml(booking.test_name)}</p>
            <p><strong>Paid:</strong> &#8377;${escapeHtml(booking.price)}</p>
        `,
    });
}

module.exports = {
    sendOrderPlacedEmails,
    sendLabBookedEmails,
    sendAppointmentStatusEmails,
    sendPrescriptionEmail,
    sendLabStatusEmail,
    sendOrderStatusEmail,
    sendPasswordResetEmail,
    sendAppointmentBookedEmails,
    sendPatientSignupEmails,
    sendMembershipRenewedEmail,
    sendContactMessageEmail,
};