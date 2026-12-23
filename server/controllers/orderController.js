// server/controllers/orderController.js
const crypto = require('crypto');
const Razorpay = require('razorpay');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Membership = require('../models/Membership');
const User = require('../models/User');
const { sendOrderPlacedEmails } = require('../services/emailService');
const { MEMBER_DISCOUNT_PERCENT } = require('../config/membership');

const razorpay = new Razorpay({
    key_id: process.env.Test_API_Key,
    key_secret: process.env.Test_Key_Secret,
});

// Patient-only — takes whatever is currently in the logged-in user's cart,
// creates a real order on Razorpay's servers for that amount, and creates
// a matching local 'created' order so we can track it through to payment.
// The Razorpay checkout popup on the frontend needs a real order_id from
// Razorpay itself (not one we make up) to open at all.
//
// CHANGED — the member discount is now actually applied here. Before, the
// Cart page SHOWED a discount (when the server said one existed) but this
// function always charged the full price, so members never got it.
//
// The maths is done in whole paise (integers) instead of rupees with
// decimals. 0.1 + 0.2 is 0.30000000000000004 in JavaScript; whole numbers
// never have that problem, so the amount sent to Razorpay is always exact.
// The formula matches Cart.js exactly, so the total on screen is the total
// charged.
exports.createPaymentOrder = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can place medicine orders.' });
        }

        const cartItems = await Cart.findByUserId(req.user.user_id);

        if (!cartItems || cartItems.length === 0) {
            return res.status(400).json({ message: 'Your cart is empty.' });
        }

        // Price of everything in the cart, in paise, BEFORE any discount.
        const subtotalPaise = cartItems.reduce(
            (sum, item) => sum + Math.round(Number(item.price) * 100) * Number(item.quantity),
            0
        );

        // Only a live membership (paid, and not past its end date) counts.
        // The server decides this itself; the browser can never ask for a
        // discount.
        const liveMembership = await Membership.findLiveByUserId(req.user.user_id);
        const discountPercent = liveMembership ? MEMBER_DISCOUNT_PERCENT : 0;

        const payablePaise = Math.round((subtotalPaise * (100 - discountPercent)) / 100);
        const totalAmount = payablePaise / 100; // rupees, for our own database

        const razorpayOrder = await razorpay.orders.create({
            amount: payablePaise, // Razorpay wants whole paise
            currency: 'INR',
            receipt: `order_rcpt_${req.user.user_id}_${Date.now()}`,
        });

        // order_items keep the FULL per-item price. MyOrders.js works out
        // "Member discount" as (sum of items) minus total_amount.
        await Order.create({
            user_id: req.user.user_id,
            total_amount: totalAmount,
            razorpay_order_id: razorpayOrder.id,
            cartItems,
        });

        res.status(200).json({
            key_id: process.env.Test_API_Key,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            razorpay_order_id: razorpayOrder.id,
        });
    } catch (err) {
        console.error('Create payment order error:', err);
        res.status(500).json({ message: 'Server error while starting payment.' });
    }
};

// Patient-only — called by the Razorpay checkout popup's success handler.
// This is the ONLY place an order is allowed to become 'paid'. The
// signature proves the payment response genuinely came from Razorpay and
// wasn't forged by someone calling this endpoint directly with fake IDs.
exports.verifyPayment = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can place medicine orders.' });
        }

        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ message: 'Missing payment details.' });
        }

        const order = await Order.findByRazorpayOrderId(razorpay_order_id);
        if (!order) {
            return res.status(404).json({ message: 'Order not found.' });
        }
        if (String(order.user_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'This order does not belong to you.' });
        }
        if (order.status === 'paid') {
            return res.status(200).json({ order_id: order.order_id, total_amount: order.total_amount });
        }

        // Razorpay's own recipe for verifying a checkout payment: HMAC-SHA256
        // of "order_id|payment_id" using your secret key must match the
        // signature Razorpay sent back. If it doesn't, the request is either
        // corrupted or not actually from Razorpay.
        const expectedSignature = crypto
            .createHmac('sha256', process.env.Test_Key_Secret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (expectedSignature !== razorpay_signature) {
            return res.status(400).json({ message: 'Payment verification failed.' });
        }

        const updatedOrder = await Order.markPaid(order.order_id, razorpay_payment_id);

        // Payment confirmed — take ONLY what was bought out of the cart.
        // Before, the whole cart was emptied, so anything added after
        // checkout started was silently lost. If the person added MORE of
        // the same medicine meanwhile, only the bought quantity is removed.
        // The payment is already recorded, so a hiccup while tidying the
        // cart must never turn this into an error response.
        try {
            const orderedItems = await Order.findItemsByOrderId(order.order_id);
            const cartItems = await Cart.findByUserId(req.user.user_id);
            for (const bought of orderedItems) {
                const inCart = cartItems.find((c) => String(c.medicine_id) === String(bought.medicine_id));
                if (!inCart) continue;
                const remaining = Number(inCart.quantity) - Number(bought.quantity);
                if (remaining > 0) {
                    await Cart.updateQuantityById(inCart.cart_item_id, remaining);
                } else {
                    await Cart.removeById(inCart.cart_item_id);
                }
            }
        } catch (cleanupErr) {
            console.error('Cart cleanup after payment failed (order is still paid):', cleanupErr);
        }

        // Fire-and-forget: a mail problem must never fail a paid order.
        try {
            const customer = await User.findById(req.user.user_id);
            const items = await Order.findItemsByOrderId(order.order_id);
            if (customer) sendOrderPlacedEmails({ customer, order: updatedOrder, items });
        } catch (mailErr) {
            console.error('Order confirmation email failed (order is still paid):', mailErr);
        }

        res.status(200).json({
            order_id: updatedOrder.order_id,
            total_amount: updatedOrder.total_amount,
        });
    } catch (err) {
        console.error('Verify payment error:', err);
        res.status(500).json({ message: 'Server error while verifying payment.' });
    }
};

// Patient-only — order history for the logged-in user.
exports.getMyOrders = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can view their orders.' });
        }

        const orders = await Order.findByUserId(req.user.user_id);
        res.status(200).json({ orders });
    } catch (err) {
        console.error('Get my orders error:', err);
        res.status(500).json({ message: 'Server error while fetching orders.' });
    }
};