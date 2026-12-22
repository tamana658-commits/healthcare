// server/models/Medicine.js
const pool = require('../config/db');

const Medicine = {
    async findAll() {
        const [rows] = await pool.query(
            'SELECT * FROM medicines ORDER BY created_at DESC'
        );
        return rows;
    },

    async findById(medicineId) {
        const [rows] = await pool.query(
            'SELECT * FROM medicines WHERE medicine_id = ? LIMIT 1',
            [medicineId]
        );
        return rows[0];
    },

    async create({ name, category, pack, price }) {
        const [result] = await pool.query(
            'INSERT INTO medicines (name, category, pack, price) VALUES (?, ?, ?, ?)',
            [name, category, pack, price]
        );
        return { medicine_id: result.insertId, name, category, pack, price };
    },

    async update(medicineId, { name, category, pack, price }) {
        await pool.query(
            'UPDATE medicines SET name = ?, category = ?, pack = ?, price = ? WHERE medicine_id = ?',
            [name, category, pack, price, medicineId]
        );
        return this.findById(medicineId);
    },

    async countOrderItemsFor(medicineId) {
        const [[{ count }]] = await pool.query(
            'SELECT COUNT(*) AS count FROM order_items WHERE medicine_id = ?',
            [medicineId]
        );
        return count;
    },

    async deleteById(medicineId) {
        await pool.query('DELETE FROM medicines WHERE medicine_id = ?', [medicineId]);
    },
};

module.exports = Medicine;