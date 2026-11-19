// server/controllers/membershipController.js
//
// SIMPLIFIED — no Razorpay Subscriptions product involved at all. This
// works exactly like every other payment flow in this app (orders,
// appointments, lab bookings): create a one-time Razorpay order, verify
// the payment, done. "Membership" just means the patient's
// memberships.current_end date is set N days in the future; there is no
// real auto-renewal — when it runs out, they pay again from the
// Membership page, same as any other purchase.
//
// This only needs the Orders API, which is already working on this
// account — it sidesteps the Subscriptions-product activation problem
// entirely.
const crypto = require('crypto');
const Razorpay = require('razorpay');
const Membership = require('../models/Membership');
const { sendMembershipRenewedEmail } = require('../services/emailService');
const { MEMBER_DISCOUNT_PERCENT } = require('../config/membership');

const razorpay = new Razorpay({
    key_id: process.env.Test_API_Key,
    key_secret: process.env.Test_Key_Secret,
});

const PRICES = { monthly: 199, annual: 1999 };
const DURATION_DAYS = { monthly: 30, annual: 365 };

// Patient-only — starts a one-time payment for a membership period.
exports.createMembershipOrder = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can subscribe to membership.' });
        }

        const { billing_cycle } = req.body;
        if (!['monthly', 'annual'].includes(billing_cycle)) {
            return res.status(400).json({ message: 'billing_cycle must be "monthly" or "annual".' });
        }

        const existing = await Membership.findLiveByUserId(req.user.user_id);
        if (existing) {
            return res.status(409).json({
                message: 'You already have an active membership. It will let you renew once it ends.',
            });
        }

        const amount = PRICES[billing_cycle];
        const amountInPaise = Math.round(amount * 100);

        const razorpayOrder = await razorpay.orders.create({
            amount: amountInPaise,
            currency: 'INR',
            receipt: `membership_rcpt_${req.user.user_id}_${Date.now()}`,
        });

        // Reuses the razorpay_subscription_id column to hold this
        // order's id — there is no real Razorpay subscription anymore,
        // but the column is already UNIQUE NOT NULL and this avoids a
        // schema change for what is otherwise just an identifier slot.
        const membership = await Membership.create({
            user_id: req.user.user_id,
            billing_cycle,
            razorpay_plan_id: `${billing_cycle}-onetime`,
            razorpay_subscription_id: razorpayOrder.id,
            razorpay_customer_id: null,
            amount,
        });

        res.status(200).json({
            key_id: process.env.Test_API_Key,
            razorpay_order_id: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            membership_id: membership.membership_id,
        });
    } catch (err) {
        console.error('Create membership order error:', err);
        res.status(500).json({ message: 'Server error while starting payment.' });
    }
};

// Patient-only — same HMAC-SHA256(order_id|payment_id) verification
// every other one-time payment in this app uses (orderController,
// appointmentController, labBookingController). This is the ONLY place
// a membership becomes 'active'.
exports.verifyMembershipPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ message: 'Missing payment details.' });
        }

        const membership = await Membership.findByRazorpaySubscriptionId(razorpay_order_id);
        if (!membership) {
            return res.status(404).json({ message: 'Membership order not found.' });
        }
        if (String(membership.user_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'This order does not belong to you.' });
        }

        // Verify the signature FIRST, for every branch below — so the
        // status-specific answers can't be used to probe order ids.
        const expectedSignature = crypto
            .createHmac('sha256', process.env.Test_Key_Secret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');
        const a = Buffer.from(expectedSignature);
        const b = Buffer.from(String(razorpay_signature));
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
            return res.status(400).json({ message: 'Payment verification failed.' });
        }

        // Double-click / page refresh after a successful verify: same answer.
        if (membership.status === 'active') {
            return res.status(200).json({ message: 'Membership already active.', membership });
        }
        // REPLAY GUARD — only a never-activated ('created') order can be
        // activated. Before, a cancelled or expired membership could be
        // brought back to life for free by re-sending its original (valid)
        // payment signature.
        if (membership.status !== 'created') {
            return res.status(409).json({
                message: 'This payment has already been used. Please purchase a new membership.',
            });
        }

        // If the patient somehow paid for two orders, the second period starts
        // when the first ends instead of overlapping (they paid, so they get it).
        const live = await Membership.findLiveByUserId(req.user.user_id);
        const now = new Date();
        const start = live && live.current_end && new Date(live.current_end) > now
            ? new Date(live.current_end)
            : now;
        const end = new Date(start);
        end.setDate(end.getDate() + DURATION_DAYS[membership.billing_cycle]);

        const updated = await Membership.activateIfCreated(membership.membership_id, {
            current_start: start,
            current_end: end,
        });
        if (!updated) {
            // Lost a race with a simultaneous verify call; report current state.
            const current = await Membership.findById(membership.membership_id);
            return res.status(200).json({ message: 'Membership already active.', membership: current });
        }

        sendMembershipRenewedEmail({ membership: updated }).catch((err) => {
            console.error('Membership email failed (membership is still active):', err.message);
        });

        res.status(200).json({
            message: `Membership active until ${end.toLocaleDateString()}.`,
            membership: updated,
        });
    } catch (err) {
        console.error('Verify membership payment error:', err);
        res.status(500).json({ message: 'Server error while confirming your membership.' });
    }
};

// Patient-only — ends the membership right now (forfeiting remaining
// days). There's no Razorpay call here at all, since there's nothing
// recurring to cancel — this just marks it over. Letting it simply
// expire on its own current_end date needs no action from the patient
// at all.
exports.cancelMembership = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can cancel their own membership.' });
        }

        const membership = await Membership.findLiveByUserId(req.user.user_id);
        if (!membership) {
            return res.status(404).json({ message: 'You do not have an active membership to cancel.' });
        }

        const updated = await Membership.updateStatus(membership.membership_id, { status: 'cancelled' });
        res.status(200).json({ message: 'Membership cancelled.', membership: updated });
    } catch (err) {
        console.error('Cancel membership error:', err);
        res.status(500).json({ message: 'Server error while cancelling your membership.' });
    }
};

// Patient-only — current/most recent membership for the status card.
//
// CHANGED — now also returns `discount_percent`. Cart.js reads this field
// to show the "Member discount" line, but it was never being sent, so the
// cart always showed no discount. The value comes from config/membership.js,
// the same place orderController reads it when charging, so the cart
// preview and the real charge always agree. (Cart.js separately checks that
// the membership is active and unexpired before showing it.)
exports.getMyMembership = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can view this.' });
        }
        const membership = await Membership.findMostRecentByUserId(req.user.user_id);

        // A membership whose current_end has already passed is no
        // longer live even if its stored status still says 'active' —
        // there's no webhook to flip it automatically anymore, so this
        // checks the date directly at read time instead.
        if (membership && membership.status === 'active' && membership.current_end && new Date(membership.current_end) < new Date()) {
            membership.status = 'completed';
        }

        res.status(200).json({
            membership: membership || null,
            discount_percent: MEMBER_DISCOUNT_PERCENT,
        });
    } catch (err) {
        console.error('Get my membership error:', err);
        res.status(500).json({ message: 'Server error while fetching your membership.' });
    }
};