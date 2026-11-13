// server/config/membership.js
//
// Single source of truth for the member discount on medicine orders.
// Both orderController (which CHARGES the discount) and membershipController
// (which TELLS the frontend the percentage so Cart.js can show it) import
// this, so the number the patient sees and the number they pay can never
// drift apart.
//
// Change it without touching code by adding this to server/.env:
//   MEMBER_DISCOUNT_PERCENT=10
// If it is missing, empty, or not a number from 0 to 100, it falls back to 10.

const raw = process.env.MEMBER_DISCOUNT_PERCENT;
const parsed = raw === undefined || String(raw).trim() === '' ? NaN : Number(raw);

const MEMBER_DISCOUNT_PERCENT =
    Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 ? parsed : 10;

module.exports = { MEMBER_DISCOUNT_PERCENT };