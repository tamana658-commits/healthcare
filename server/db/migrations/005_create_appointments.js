// server/db/migrations/005_create_appointments.js
// Links a patient and a doctor together for a specific date/time.
// Both foreign keys cascade on delete so a removed user never leaves
// orphaned appointment rows behind.

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS appointments (
            appointment_id INT AUTO_INCREMENT PRIMARY KEY,
            patient_id INT NOT NULL,
            doctor_id INT NOT NULL,
            scheduled_at DATETIME NOT NULL,
            reason VARCHAR(255) NULL,
            status ENUM('pending', 'confirmed', 'cancelled', 'completed') NOT NULL DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (patient_id) REFERENCES users(user_id) ON DELETE CASCADE,
            FOREIGN KEY (doctor_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS appointments;`);
}

module.exports = { up, down };