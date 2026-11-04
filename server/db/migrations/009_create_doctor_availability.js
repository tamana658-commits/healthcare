// server/db/migrations/009_create_doctor_availability.js
// Stores a doctor's WEEKLY RECURRING availability windows — e.g. "every
// Monday, 10:00 to 14:00, in 30-minute slots". A doctor can have several
// rows for the same day (e.g. a morning window and a separate evening
// window). Actual bookable slot TIMES for a given date are computed on
// the fly from these windows (see DoctorAvailability.getBookableSlots) —
// nothing here stores individual dated slots, so a doctor never has to
// re-enter their hours week after week.

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS doctor_availability (
            availability_id INT AUTO_INCREMENT PRIMARY KEY,
            doctor_id INT NOT NULL,
            day_of_week TINYINT NOT NULL,      -- 0=Sunday ... 6=Saturday (matches JS Date.getDay())
            start_time TIME NOT NULL,
            end_time TIME NOT NULL,
            slot_duration_minutes INT NOT NULL DEFAULT 30,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (doctor_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS doctor_availability;`);
}

module.exports = { up, down };