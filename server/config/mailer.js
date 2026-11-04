// server/config/mailer.js
require('dotenv').config();
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true', // true for port 465, false for 587/others
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

// Verify at startup so misconfigured SMTP shows up in the logs immediately —
// but only warn, never throw. Email is a nice-to-have; the API must keep
// running even if SMTP is down or unset.
transporter.verify((err) => {
    if (err) {
        console.warn('Mailer: SMTP connection could not be verified —', err.message);
    } else {
        console.log('Mailer: SMTP connection ready');
    }
});

module.exports = transporter;