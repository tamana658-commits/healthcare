// server/db/seedAdmin.js
// Run once, after migrations: node db/seedAdmin.js
// Reads admin credentials from .env so they're never hardcoded in code.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const User = require('../models/User');

async function seedAdmin() {
    const name = process.env.ADMIN_NAME || 'Admin';
    const email = process.env.ADMIN_EMAIL;
    const phone = process.env.ADMIN_PHONE;
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !phone || !password) {
        console.error('Set ADMIN_EMAIL, ADMIN_PHONE, and ADMIN_PASSWORD in .env before seeding.');
        process.exit(1);
    }

    try {
        const existing = await User.findByEmail(email);
        if (existing) {
            console.log('Admin account already exists — nothing to do.');
            process.exit(0);
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await pool.query(
            'INSERT INTO users (name, email, phone, password, role) VALUES (?, ?, ?, ?, ?)',
            [name, email, phone, hashedPassword, 'admin']
        );

        console.log(`Admin account created for ${email}`);
        process.exit(0);
    } catch (err) {
        console.error('Seeding admin failed:', err);
        process.exit(1);
    }
}

seedAdmin();