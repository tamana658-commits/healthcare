// server/middlewares/authMiddleware.js
const jwt = require('jsonwebtoken');
const JWT_SECRET = require('../config/jwt');
const User = require('../models/User');

async function verifyToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'No token provided.' });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired token.' });
    }

    // A login token lasts 7 days, so check that a doctor wasn't disabled since.
    if (decoded.role === 'doctor' && !(await User.isActive(decoded.user_id))) {
        return res.status(401).json({ message: 'This account has been disabled.' });
    }

    req.user = decoded;
    next();
}

module.exports = verifyToken;