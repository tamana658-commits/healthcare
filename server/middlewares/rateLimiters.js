// server/middlewares/rateLimiters.js
//
// Slows down people (or bots) who hammer the same endpoint. Counted per
// IP address. express-rate-limit is already in your package.json.
//
// NOTE for deployment: if the server runs behind a proxy/host such as
// Render, Railway or Nginx, add `app.set('trust proxy', 1);` in server.js,
// otherwise every visitor looks like the same IP address.
const rateLimit = require('express-rate-limit');

function makeLimiter({ windowMinutes, max, message, skipSuccessfulRequests = false }) {
    return rateLimit({
        windowMs: windowMinutes * 60 * 1000,
        limit: max,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        skipSuccessfulRequests,
        // Same { message } shape every other API error uses, so the
        // frontend pages show it without any change.
        message: { message },
    });
}

// Password guessing: 10 FAILED attempts per 15 minutes per IP.
// Successful logins aren't counted, so normal users are never blocked.
const loginLimiter = makeLimiter({
    windowMinutes: 15,
    max: 10,
    skipSuccessfulRequests: true,
    message: 'Too many login attempts. Please wait 15 minutes and try again.',
});

// Fake-account spam: 10 signups per hour per IP.
const signupLimiter = makeLimiter({
    windowMinutes: 60,
    max: 10,
    message: 'Too many sign-up attempts from this network. Please try again in an hour.',
});

// Contact form: each submission emails the admin, so keep it tight:
// 5 messages per hour per IP.
const contactLimiter = makeLimiter({
    windowMinutes: 60,
    max: 5,
    message: 'You have sent several messages already. Please try again in an hour.',
});

// Password reset emails: 5 per hour per IP.
const passwordResetLimiter = makeLimiter({
    windowMinutes: 60,
    max: 5,
    message: 'Too many password reset requests. Please try again in an hour.',
});

module.exports = { loginLimiter, signupLimiter, contactLimiter, passwordResetLimiter };