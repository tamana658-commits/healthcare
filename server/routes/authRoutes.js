// server/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const { signup, login, forgotPassword, resetPassword, getMe, changePassword } = require('../controllers/authController');
const verifyToken = require('../middlewares/authMiddleware');
const { loginLimiter, signupLimiter, passwordResetLimiter } = require('../middlewares/rateLimiters');

router.post('/signup', signupLimiter, signup);
router.post('/login', loginLimiter, login);
router.post('/forgot-password', passwordResetLimiter, forgotPassword);
router.post('/reset-password', passwordResetLimiter, resetPassword);

router.get('/me', verifyToken, getMe);
router.post('/change-password', loginLimiter, verifyToken, changePassword);

module.exports = router;