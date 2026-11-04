// server/db/migrations/007_create_orders.js
// orders: one row per checkout attempt. status starts 'created' the moment
// a real Razorpay order is generated, and flips to 'paid' only after the
// payment signature is verified — never before, so an abandoned Razorpay
// popup never looks like a completed purchase.
// order_items: a snapshot of what was actually bought and at what price,
// separate from cart_items/medicines so a later price change never rewrites
// the history of a past order.

async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS orders (
            order_id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            total_amount DECIMAL(10, 2) NOT NULL,
            razorpay_order_id VARCHAR(64) NULL,
            razorpay_payment_id VARCHAR(64) NULL,
            status ENUM('created', 'paid', 'failed') NOT NULL DEFAULT 'created',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS order_items (
            order_item_id INT AUTO_INCREMENT PRIMARY KEY,
            order_id INT NOT NULL,
            medicine_id INT NOT NULL,
            name VARCHAR(150) NOT NULL,
            price DECIMAL(10, 2) NOT NULL,
            quantity INT NOT NULL,
            FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
            FOREIGN KEY (medicine_id) REFERENCES medicines(medicine_id) ON DELETE CASCADE
        );
    `);
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS order_items;`);
    await pool.query(`DROP TABLE IF EXISTS orders;`);
}

module.exports = { up, down };