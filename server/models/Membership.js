// server/models/Membership.js
const pool = require('../config/db');

const Membership = {
    async create({ user_id, billing_cycle, razorpay_plan_id, razorpay_subscription_id, razorpay_customer_id, amount }) {
        const [result] = await pool.query(
            `INSERT INTO memberships
                (user_id, billing_cycle, razorpay_plan_id, razorpay_subscription_id, razorpay_customer_id, amount, status)
             VALUES (?, ?, ?, ?, ?, ?, 'created')`,
            [user_id, billing_cycle, razorpay_plan_id, razorpay_subscription_id, razorpay_customer_id || null, amount]
        );
        return this.findById(result.insertId);
    },

    async findById(membershipId) {
        const [rows] = await pool.query(
            'SELECT * FROM memberships WHERE membership_id = ? LIMIT 1',
            [membershipId]
        );
        return rows[0];
    },

    // NOTE: for one-time memberships, razorpay_subscription_id actually
    // holds the Razorpay ORDER id (see membershipController). The column
    // name is a leftover from the abandoned subscriptions idea.
    async findByRazorpaySubscriptionId(subscriptionId) {
        const [rows] = await pool.query(
            'SELECT * FROM memberships WHERE razorpay_subscription_id = ? LIMIT 1',
            [subscriptionId]
        );
        return rows[0];
    },

    // The patient's current-facing membership: their most recent one
    // regardless of status, so a lapsed/cancelled patient still sees
    // "your membership ended" instead of nothing at all.
    async findMostRecentByUserId(userId) {
        const [rows] = await pool.query(
            'SELECT * FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
            [userId]
        );
        return rows[0];
    },

    // CHANGED — a membership is "live" only if it was really paid
    // (status 'active') AND its end date hasn't passed yet.
    //
    // Before, 'created' (checkout started but never paid) counted as live,
    // and an 'active' row never expired in the database, so:
    //   - an abandoned checkout blocked buying forever, and
    //   - an expired membership blocked renewing forever.
    // Used to stop a second purchase while one is running, and by cancel.
    async findLiveByUserId(userId) {
        const [rows] = await pool.query(
            `SELECT * FROM memberships
             WHERE user_id = ? AND status = 'active' AND current_end > NOW()
             ORDER BY created_at DESC LIMIT 1`,
            [userId]
        );
        return rows[0];
    },

    // Atomically flips a membership from 'created' to 'active'. The WHERE
    // clause makes this the one-and-only activation path: a cancelled,
    // expired or already-active row can never be (re)activated by replaying
    // an old payment, and two simultaneous verify calls can't both win.
    // Returns the updated row, or null if it wasn't in 'created' state.
    async activateIfCreated(membershipId, { current_start, current_end }) {
        const [result] = await pool.query(
            `UPDATE memberships
             SET status = 'active', current_start = ?, current_end = ?
             WHERE membership_id = ? AND status = 'created'`,
            [current_start, current_end, membershipId]
        );
        if (result.affectedRows === 0) return null;
        return this.findById(membershipId);
    },

    async updateStatus(membershipId, fields) {
        const allowed = ['status', 'cancel_at_cycle_end', 'current_start', 'current_end', 'razorpay_customer_id'];
        const sets = [];
        const values = [];
        for (const key of allowed) {
            if (Object.prototype.hasOwnProperty.call(fields, key)) {
                sets.push(`${key} = ?`);
                values.push(fields[key]);
            }
        }
        if (sets.length === 0) return this.findById(membershipId);

        values.push(membershipId);
        await pool.query(`UPDATE memberships SET ${sets.join(', ')} WHERE membership_id = ?`, values);
        return this.findById(membershipId);
    },

    // REMOVED — hasProcessedEvent / recordEvent. They read and wrote a
    // membership_events table that was never created, and memberships
    // are now one-time payments with no webhooks, so they could only
    // ever throw errors.
};

module.exports = Membership;