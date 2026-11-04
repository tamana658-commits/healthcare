// server/db/migrations/002_create_medicines.js

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS medicines (
            medicine_id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(150) NOT NULL,
            category VARCHAR(100) NOT NULL,
            pack VARCHAR(100) NOT NULL,
            price DECIMAL(10, 2) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS medicines;`);
}

module.exports = { up, down };