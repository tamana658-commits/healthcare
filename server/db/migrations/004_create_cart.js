// server/db/migrations/004_create_cart.js

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS cart_items (
            cart_item_id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            medicine_id INT NOT NULL,
            quantity INT NOT NULL DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
            FOREIGN KEY (medicine_id) REFERENCES medicines(medicine_id) ON DELETE CASCADE,
            UNIQUE KEY unique_user_medicine (user_id, medicine_id)
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS cart_items;`);
}

module.exports = { up, down };