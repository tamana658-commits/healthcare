// server/middlewares/roleMiddleware.js
// Use after authMiddleware, which sets req.user from the JWT.
// Example: router.post('/doctors', verifyToken, requireRole('admin'), createDoctor);

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: 'You do not have permission to do this.' });
        }
        next();
    };
}

module.exports = requireRole;