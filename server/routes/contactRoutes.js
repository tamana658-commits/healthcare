// server/routes/contactRoutes.js
const express = require('express');
const router = express.Router();
const { submitMessage } = require('../controllers/contactController');
const { contactLimiter } = require('../middlewares/rateLimiters');

router.post('/', contactLimiter, submitMessage);

module.exports = router;