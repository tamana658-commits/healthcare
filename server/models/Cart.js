// server/models/Cart.js
const pool = require('../config/db');

const Cart = {
    // Returns each cart item joined with its medicine details, so the
    // frontend gets name/price/pack in one call instead of two.
    async findByUserId(userId) {
        const [rows] = await pool.query(
            `SELECT c.cart_item_id, c.medicine_id, c.quantity,
                    m.name, m.category, m.pack, m.price
             FROM cart_items c
             JOIN medicines m ON m.medicine_id = c.medicine_id
             WHERE c.user_id = ?
             ORDER BY c.created_at DESC`,
            [userId]
        );
        return rows;
    },

    // Adds the medicine, or bumps quantity if it's already in the cart.
    async addItem(userId, medicineId, quantity = 1) {
        await pool.query(
            `INSERT INTO cart_items (user_id, medicine_id, quantity)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
            [userId, medicineId, quantity]
        );
    },

    // Used to verify a cart_item_id actually belongs to the requesting user
    // before letting them update or delete it.
    async findCartItemById(cartItemId) {
        const [rows] = await pool.query(
            'SELECT * FROM cart_items WHERE cart_item_id = ? LIMIT 1',
            [cartItemId] 
        );
        return rows[0];
    },

    async updateQuantityById(cartItemId, quantity) {
        await pool.query(
            'UPDATE cart_items SET quantity = ? WHERE cart_item_id = ?',
            [quantity, cartItemId]
        );
    },

    async removeById(cartItemId) {
        await pool.query(
            'DELETE FROM cart_items WHERE cart_item_id = ?',
            [cartItemId]
        );
    },
};

module.exports = Cart;