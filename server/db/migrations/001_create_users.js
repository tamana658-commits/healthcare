// server/db/migrations/001_create_users.js

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            user_id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            email VARCHAR(150) NOT NULL UNIQUE,
            phone VARCHAR(10) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            role ENUM('patient', 'doctor', 'admin') NOT NULL DEFAULT 'patient',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS users;`);
}

module.exports = { up, down };