// server/db/migrations/010_create_prescriptions.js
// One row per completed appointment. UNIQUE on appointment_id enforces
// "at most one prescription per visit" at the database level — the
// controller upserts (creates if missing, edits if present) rather than
// ever allowing duplicates.
// doctor_id and patient_id are denormalized from the appointment (rather
// than joined every time) so the patient's full prescription history can
// be queried directly without an extra hop through appointments first.

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS prescriptions (
            prescription_id INT AUTO_INCREMENT PRIMARY KEY,
            appointment_id INT NOT NULL UNIQUE,
            doctor_id INT NOT NULL,
            patient_id INT NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (appointment_id) REFERENCES appointments(appointment_id) ON DELETE CASCADE,
            FOREIGN KEY (doctor_id) REFERENCES users(user_id) ON DELETE CASCADE,
            FOREIGN KEY (patient_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS prescriptions;`);
}

module.exports = { up, down };