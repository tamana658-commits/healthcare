// server/db/migrations/021_create_medical_records.js
// Health details the patient keeps about themselves: conditions, allergies,
// current medicines, surgeries, vaccinations and anything else.

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS medical_records (
            record_id INT AUTO_INCREMENT PRIMARY KEY,
            patient_id INT NOT NULL,
            record_type VARCHAR(20) NOT NULL,
            title VARCHAR(150) NOT NULL,
            details TEXT,
            record_date DATE NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_medical_records_patient (patient_id),
            FOREIGN KEY (patient_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS medical_records;`);
}

module.exports = { up, down };