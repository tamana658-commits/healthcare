// server/routes/cartRoutes.js
const express = require('express');
const router = express.Router();
const {
    getCart,
    addToCart,
    updateCartItem,
    removeFromCart,
} = require('../controllers/cartController');
const verifyToken = require('../middlewares/authMiddleware');

router.get('/:userId', verifyToken, getCart);
router.post('/', verifyToken, addToCart);
router.patch('/:cartItemId', verifyToken, updateCartItem);
router.delete('/:cartItemId', verifyToken, removeFromCart);

module.exports = router; 