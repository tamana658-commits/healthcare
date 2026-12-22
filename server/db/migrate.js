// server/db/migrate.js

const pool = require('../config/db');

const migrations = [
    ['001_create_users', require('./migrations/001_create_users')],
    ['002_create_medicines', require('./migrations/002_create_medicines')],
    ['003_add_doctor_details', require('./migrations/003_add_doctor_details')],
    ['004_create_cart', require('./migrations/004_create_cart')],
    ['005_create_appointments', require('./migrations/005_create_appointments')],
    ['006_add_appointment_payment', require('./migrations/006_add_appointment_payment')],
    ['007_create_orders', require('./migrations/007_create_orders')],
    ['008_add_appointment_razorpay', require('./migrations/008_add_appointment_razorpay')],
    ['009_create_doctor_availability', require('./migrations/009_create_doctor_availability')],
    ['010_create_prescriptions', require('./migrations/010_create_prescriptions')],
    ['011_create_lab_tests', require('./migrations/011_create_lab_tests')],
    ['012_create_memberships', require('./migrations/012_create_memberships')],
    ['013_create_contact_messages', require('./migrations/013_create_contact_messages')],
    ['014_create_messages', require('./migrations/014_create_messages')],
    ['015_data_safety', require('./migrations/015_data_safety')],
    ['016_add_indexes', require('./migrations/016_add_indexes')],
    ['017_create_password_resets', require('./migrations/017_create_password_resets')],
    ['018_order_tracking', require('./migrations/018_order_tracking')],
    ['019_add_google_event_id', require('./migrations/019_add_google_event_id')],
    ['020_add_consultation_mode', require('./migrations/020_add_consultation_mode')],
    ['021_create_medical_records', require('./migrations/021_create_medical_records')],
    ['022_add_user_active', require('./migrations/022_add_user_active')],


];

async function runMigrations() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS schema_migrations (
                name VARCHAR(100) PRIMARY KEY,
                applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        const [rows] = await pool.query('SELECT name FROM schema_migrations');
        const alreadyDone = new Set(rows.map((r) => r.name));

        console.log('Running migrations...');
        for (const [name, migration] of migrations) {
            if (alreadyDone.has(name)) {
                console.log(`skip  ${name} (already applied)`);
                continue;
            }
            console.log(`run   ${name}`);
            await migration.up(pool);
            await pool.query('INSERT INTO schema_migrations (name) VALUES (?)', [name]);
        }

        console.log('All migrations are up to date.');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err.message);
        process.exit(1);
    }
}

runMigrations();