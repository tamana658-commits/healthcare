// server/models/Analytics.js
const pool = require('../config/db');

const Analytics = {
    async getOverviewStats() {
        const [[{ totalPatients }]] = await pool.query(
            `SELECT COUNT(*) AS totalPatients FROM users WHERE role = 'patient'`
        );
        const [[{ totalDoctors }]] = await pool.query(
            `SELECT COUNT(*) AS totalDoctors FROM users WHERE role = 'doctor'`
        );
        const [[{ totalAppointments }]] = await pool.query(
            `SELECT COUNT(*) AS totalAppointments FROM appointments`
        );
        const [[{ totalMedicines }]] = await pool.query(
            `SELECT COUNT(*) AS totalMedicines FROM medicines`
        );
        const [[{ paidOrders }]] = await pool.query(
            `SELECT COUNT(*) AS paidOrders FROM orders WHERE status = 'paid'`
        );
        const [[{ paidAppointments }]] = await pool.query(
            `SELECT COUNT(*) AS paidAppointments FROM appointments WHERE payment_status = 'paid'`
        );
        const [[{ orderRevenue }]] = await pool.query(
            `SELECT COALESCE(SUM(total_amount), 0) AS orderRevenue FROM orders WHERE status = 'paid'`
        );
        const [[{ appointmentRevenue }]] = await pool.query(
            `SELECT COALESCE(SUM(amount_paid), 0) AS appointmentRevenue FROM appointments WHERE payment_status = 'paid'`
        );

        // NEW — lab test catalog size and booking revenue, same
        // "paid-only counts toward revenue" rule every other revenue
        // figure here already follows.
        const [[{ totalLabTests }]] = await pool.query(
            `SELECT COUNT(*) AS totalLabTests FROM lab_tests`
        );
        const [[{ paidLabBookings }]] = await pool.query(
            `SELECT COUNT(*) AS paidLabBookings FROM lab_bookings WHERE payment_status = 'paid'`
        );
        const [[{ labTestRevenue }]] = await pool.query(
            `SELECT COALESCE(SUM(price), 0) AS labTestRevenue FROM lab_bookings WHERE payment_status = 'paid'`
        );

        return {
            revenue: {
                appointments: Number(appointmentRevenue),
                orders: Number(orderRevenue),
                labTests: Number(labTestRevenue),
                total: Number(appointmentRevenue) + Number(orderRevenue) + Number(labTestRevenue),
            },
            counts: {
                paidAppointments,
                paidOrders,
                totalOrders: paidOrders,
                totalAppointments,
                totalDoctors,
                totalPatients,
                totalMedicines,
                totalLabTests,
                paidLabBookings,
            },
        };
    },
};

module.exports = Analytics;