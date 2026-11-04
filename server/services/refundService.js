// server/services/refundService.js
const Razorpay = require('razorpay');

const razorpay = new Razorpay({
    key_id: process.env.Test_API_Key,
    key_secret: process.env.Test_Key_Secret,
});

async function refundPayment({ paymentId, amountInRupees, reason = 'Cancelled by user' }) {
    // Old rows from the earlier "simulated payment" days have no real
    // Razorpay payment behind them, so there is nothing to send back.
    if (!paymentId) {
        return { skipped: true };
    }

    const payment = await razorpay.payments.fetch(paymentId);

    const alreadyRefunded = Number(payment.amount_refunded || 0);
    const stillRefundable = Number(payment.amount) - alreadyRefunded;
    if (stillRefundable <= 0) {
        return { alreadyRefunded: true };
    }

    const wanted = Math.round(Number(amountInRupees) * 100); // rupees -> paise
    const amountInPaise = Math.min(wanted, stillRefundable);

    const refund = await razorpay.payments.refund(paymentId, {
        amount: amountInPaise,
        speed: 'normal',
        notes: { reason },
    });

    return { refundId: refund.id };
}

module.exports = { refundPayment };