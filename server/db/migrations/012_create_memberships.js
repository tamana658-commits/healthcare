// server/db/migrations/012_create_memberships.js
//
// memberships: one row per Razorpay Subscription a patient has ever
// started. Unlike the one-time orders/appointments/lab_bookings flows
// elsewhere in this app (create a Razorpay order -> verify one payment
// -> done), a subscription has an ongoing lifecycle that keeps changing
// AFTER the initial checkout, driven by webhook events from Razorpay
// arriving days/weeks/months later (renewal succeeded, renewal failed,
// retries exhausted, cancelled). `status` here tracks that lifecycle:
//
//   created        -> subscription object created, checkout not done yet
//   authenticated  -> patient completed checkout; card/UPI mandate is
//                     set up, but Razorpay hasn't captured a real charge
//                     yet (that happens asynchronously)
//   active         -> at least one charge has succeeded; membership is
//                     currently in good standing
//   pending        -> a renewal charge failed but Razorpay is still
//                     retrying (a short grace period) — treat as "payment
//                     trouble", not yet lapsed
//   halted         -> Razorpay exhausted its retry attempts; the
//                     subscription stopped — membership has lapsed
//   cancelled      -> patient (or admin) cancelled it
//   completed      -> reached its total_count of billing cycles and
//                     ended naturally
async function up(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS memberships (
            membership_id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            billing_cycle ENUM('monthly', 'annual') NOT NULL,
            razorpay_plan_id VARCHAR(64) NOT NULL,
            razorpay_subscription_id VARCHAR(64) NOT NULL UNIQUE,
            razorpay_customer_id VARCHAR(64) NULL,
            amount DECIMAL(10, 2) NOT NULL,
            status ENUM('created', 'authenticated', 'active', 'pending', 'halted', 'cancelled', 'completed') NOT NULL DEFAULT 'created',
            cancel_at_cycle_end BOOLEAN NOT NULL DEFAULT FALSE,
            current_start DATETIME NULL,
            current_end DATETIME NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
    `);

   
}

async function down(pool) {
    await pool.query(`DROP TABLE IF EXISTS memberships;`);
}

module.exports = { up, down };