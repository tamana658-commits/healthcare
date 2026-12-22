// server/controllers/authController.js
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const crypto = require('crypto');
const PasswordReset = require('../models/PasswordReset');
const { sendPatientSignupEmails, sendPasswordResetEmail } = require('../services/emailService');
const JWT_SECRET = require('../config/jwt');

// FIXED — shared with adminController's stricter check so both signup
// paths reject the same things (e.g. "abcdefghij", which is 10
// characters but not a phone number — the old `phone.length !== 10`
// check here let that through).
const PHONE_REGEX = /^\d{10}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// FIXED — the frontend's Signup.js has `minLength={6}` on the password
// input, but that's a browser-only HTML attribute. Anyone calling this
// endpoint directly (curl, Postman, a modified frontend) could previously
// register with a 1-character password. This enforces the same 6-char
// minimum server-side, which is the only place that actually matters.
const MIN_PASSWORD_LENGTH = 6;

exports.signup = async (req, res) => {
    try {
        const { name, email, phone, password } = req.body;
        // Public signup is patient-only. Doctor accounts are created by an
        // admin via POST /api/admin/doctors, and the one admin account is
        // seeded directly in the database (see db/seedAdmin.js).

        if (!name || !email || !phone || !password) {
            return res.status(400).json({ message: 'All fields are required.' });
        }

        if (String(name).length > 100 || String(email).length > 150) {
            return res.status(400).json({ message: 'Name or email is too long.' });
        }

        if (!EMAIL_REGEX.test(email)) {
            return res.status(400).json({ message: 'Please enter a valid email address.' });
        }

        if (!PHONE_REGEX.test(phone)) {
            return res.status(400).json({ message: 'Phone number must be exactly 10 digits.' });
        }

        if (password.length < MIN_PASSWORD_LENGTH) {
            return res.status(400).json({
                message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
            });
        }

        const existingEmail = await User.findByEmail(email);
        if (existingEmail) {
            return res.status(409).json({ message: 'Email already registered.' });
        }

        const existingPhone = await User.findByPhone(phone);
        if (existingPhone) {
            return res.status(409).json({ message: 'Phone number already registered.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name,
            email,
            phone,
            password: hashedPassword,
            role: 'patient',
        });

        // Welcome the patient + notify admin. Fire-and-forget, same
        // as the appointment-booking emails: a mail failure must never
        // block or fail the signup itself.
        sendPatientSignupEmails({ user });

        const token = jwt.sign(
            { user_id: user.user_id, role: user.role },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({ user, token });

    } catch (err) {
        console.error('Signup error:', err);
        res.status(500).json({ message: 'Server error during signup.' });
    }
};

exports.login = async (req, res) => {
    try {
        const { phone_or_email, password } = req.body;

        if (!phone_or_email || !password) {
            return res.status(400).json({ message: 'Email/phone and password are required.' });
        }

        const user = await User.findByEmailOrPhone(phone_or_email);
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }

        // Checked after the password, so it tells a stranger nothing.
        if (!user.is_active) {
            return res.status(403).json({ message: 'This account has been disabled. Please contact the clinic.' });
        }

        const token = jwt.sign(
            { user_id: user.user_id, role: user.role },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(200).json({
            user: {
                user_id: user.user_id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role,
            },
            token,
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ message: 'Server error during login.' });
    }
};

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

function sha256(value) {
    return crypto.createHash('sha256').update(value).digest('hex');
}

// Public. Always answers the same way whether or not the email has an
// account, so nobody can use this to find out who is registered.
exports.forgotPassword = async (req, res) => {
    try {
        const email = String(req.body.email || '').trim();
        if (!EMAIL_REGEX.test(email)) {
            return res.status(400).json({ message: 'Please enter a valid email address.' });
        }

        const user = await User.findByEmail(email);
        if (user) {
            // The random token goes in the email; only its hash is stored,
            // so a database leak cannot be used to reset anyone's password.
            const token = crypto.randomBytes(32).toString('hex');
            await PasswordReset.createForUser(user.user_id, sha256(token));
            sendPasswordResetEmail({ user, resetUrl: `${FRONTEND_URL}/reset-password/${token}` });
        }

        res.status(200).json({
            message: 'If an account with that email exists, a reset link has been sent.',
        });
    } catch (err) {
        console.error('Forgot password error:', err);
        res.status(500).json({ message: 'Server error while sending the reset link.' });
    }
};

// Public. Sets a new password if the emailed token is valid, unused and
// less than an hour old.
exports.resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body;
        if (!token || !password) {
            return res.status(400).json({ message: 'Token and new password are required.' });
        }
        if (String(password).length < MIN_PASSWORD_LENGTH) {
            return res.status(400).json({
                message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
            });
        }

        const reset = await PasswordReset.findValid(sha256(String(token)));
        if (!reset) {
            return res.status(400).json({ message: 'This reset link is invalid or has expired.' });
        }

        // Claim the token first so two requests can never both use it.
        const claimed = await PasswordReset.consume(reset.reset_id);
        if (!claimed) {
            return res.status(400).json({ message: 'This reset link is invalid or has expired.' });
        }

        const hashedPassword = await bcrypt.hash(String(password), 10);
        await User.updatePassword(reset.user_id, hashedPassword);

        res.status(200).json({ message: 'Password updated. You can now log in.' });
    } catch (err) {
        console.error('Reset password error:', err);
        res.status(500).json({ message: 'Server error while resetting the password.' });
    }
};

// The signed-in person's own account details.
exports.getMe = async (req, res) => {
    const user = await User.findById(req.user.user_id);
    if (!user) return res.status(404).json({ message: 'Account not found.' });
    res.json({ user: { name: user.name, email: user.email, phone: user.phone, role: user.role, created_at: user.created_at } });
};

// Change password while signed in. A wrong current password answers 400, not
// 401, because the app treats 401 as "session over" and would log them out.
exports.changePassword = async (req, res) => {
    const { current_password, new_password } = req.body;
    if (typeof current_password !== 'string' || typeof new_password !== 'string' || !current_password) {
        return res.status(400).json({ message: 'Current and new password are required.' });
    }
    if (new_password.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({ message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
    }
    const hash = await User.findPasswordHash(req.user.user_id);
    if (!hash || !(await bcrypt.compare(current_password, hash))) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
    }
    if (new_password === current_password) {
        return res.status(400).json({ message: 'Choose a password different from the current one.' });
    }
    await User.updatePassword(req.user.user_id, await bcrypt.hash(new_password, 10));
    res.json({ message: 'Password changed.' });
};