// server/routes/messageRoutes.js
const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { getConversations, getConversation, sendMessage } = require('../controllers/messageController');
const verifyToken = require('../middlewares/authMiddleware');
const requireRole = require('../middlewares/roleMiddleware');

const sendLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30 });

router.get('/conversations', verifyToken, requireRole('patient', 'doctor'), getConversations);
router.get('/:otherUserId', verifyToken, requireRole('patient', 'doctor'), getConversation);
router.post('/', verifyToken, requireRole('patient', 'doctor'), sendLimiter, sendMessage);

module.exports = router;