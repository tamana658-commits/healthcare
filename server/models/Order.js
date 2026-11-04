// server/models/Order.js
const pool = require('../config/db');

const Order = {
    // CHANGED — the order row and ALL its items are saved inside one
    // transaction: either everything is written, or (if any single insert
    // fails) nothing is. Before, a failure halfway left an order with only
    // some of its items, so a customer could pay for things that never
    // showed up in their order.
    async create({ user_id, total_amount, razorpay_order_id, cartItems }) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            const [result] = await connection.query(
                'INSERT INTO orders (user_id, total_amount, razorpay_order_id, status) VALUES (?, ?, ?, ?)',
                [user_id, total_amount, razorpay_order_id, 'created']
            );
            const orderId = result.insertId;

            for (const item of cartItems) {
                await connection.query(
                    'INSERT INTO order_items (order_id, medicine_id, name, price, quantity) VALUES (?, ?, ?, ?, ?)',
                    [orderId, item.medicine_id, item.name, item.price, item.quantity]
                );
            }

            await connection.commit();
            return this.findById(orderId);
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    },

    // NEW — what was actually bought in one order. Used after payment to
    // take exactly those items out of the cart.
    async findItemsByOrderId(orderId) {
        const [items] = await pool.query(
            'SELECT order_item_id, medicine_id, name, price, quantity FROM order_items WHERE order_id = ?',
            [orderId]
        );
        return items;
    },

    async findByRazorpayOrderId(razorpayOrderId) {
        const [rows] = await pool.query(
            'SELECT * FROM orders WHERE razorpay_order_id = ? LIMIT 1',
            [razorpayOrderId]
        );
        return rows[0];
    },

    async findById(orderId) {
        const [rows] = await pool.query(
            'SELECT * FROM orders WHERE order_id = ? LIMIT 1',
            [orderId]
        );
        return rows[0];
    },

    async markPaid(orderId, razorpayPaymentId) {
        await pool.query(
            'UPDATE orders SET status = ?, razorpay_payment_id = ?, paid_at = NOW() WHERE order_id = ?',
            ['paid', razorpayPaymentId, orderId]
        );
        return this.findById(orderId);
    },

    // Admin moves a PAID order forward: shipped -> out_for_delivery -> delivered.
    // shipped_at is set the first time it leaves 'processing'; delivered_at when
    // it reaches 'delivered'. Courier/tracking only overwrite when provided.
    async updateFulfillment(orderId, { status, courier = null, tracking_number = null }) {
        await pool.query(
            `UPDATE orders
             SET fulfillment_status = ?,
                 shipped_at = CASE WHEN ? IN ('shipped','out_for_delivery','delivered')
                                   THEN COALESCE(shipped_at, NOW()) ELSE shipped_at END,
                 delivered_at = CASE WHEN ? = 'delivered' THEN NOW() ELSE delivered_at END,
                 courier = COALESCE(?, courier),
                 tracking_number = COALESCE(?, tracking_number)
             WHERE order_id = ?`,
            [status, status, status, courier, tracking_number, orderId]
        );
        return this.findById(orderId);
    },

    async findByUserId(userId) {
        const [orders] = await pool.query(
            'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
            [userId]
        );

        const ordersWithItems = [];
        for (const order of orders) {
            const [items] = await pool.query(
                'SELECT order_item_id, medicine_id, name, price, quantity FROM order_items WHERE order_id = ?',
                [order.order_id]
            );
            ordersWithItems.push({ ...order, items: items.map((item) => ({ ...item })) });
        }
        return ordersWithItems;
    },

    // NEW — admin-wide: every order, across every customer, joined with
    // that customer's name/email (order.js's other queries are all
    // scoped to one user_id — this is deliberately the exception, used
    // only by the admin dashboard).
    async findAllWithCustomer() {
        const [orders] = await pool.query(
            `SELECT o.*, u.name AS customer_name, u.email AS customer_email
             FROM orders o
             JOIN users u ON u.user_id = o.user_id
             ORDER BY o.created_at DESC`
        );

        const ordersWithItems = [];
        for (const order of orders) {
            const [items] = await pool.query(
                'SELECT order_item_id, medicine_id, name, price, quantity FROM order_items WHERE order_id = ?',
                [order.order_id]
            );
            ordersWithItems.push({ ...order, items: items.map((item) => ({ ...item })) });
        }
        return ordersWithItems;
    },
};

module.exports = Order;