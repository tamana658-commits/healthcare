// server/controllers/cartController.js
const Cart = require('../models/Cart');
const Medicine = require('../models/Medicine');

// Most a single medicine line can ever hold. Stops absurd values and
// keeps order totals sane. Raise it if you sell bulk packs.
const MAX_QTY_PER_ITEM = 20;

// Accepts only real whole numbers. Rejects "abc", 1.5, -3, null, NaN, etc.
// (Strings like "3" are fine; they become the number 3.)
function parseQuantity(value) {
    const n = Number(value);
    return Number.isInteger(n) ? n : null;
}

// A patient can only ever see their own cart. req.user.user_id comes from
// the verified JWT, req.params.userId is just the URL — they must match.
exports.getCart = async (req, res) => {
    if (String(req.user.user_id) !== String(req.params.userId)) {
        return res.status(403).json({ message: 'You can only access your own cart.' });
    }

    try {
        const items = await Cart.findByUserId(req.params.userId);
        res.status(200).json({ items });
    } catch (err) {
        console.error('Get cart error:', err);
        res.status(500).json({ message: 'Server error while fetching cart.' });
    }
};

// POST /api/cart — user_id always comes from the token, never the body,
// so a patient can't add items to someone else's cart.
exports.addToCart = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can use the cart.' });
        }

        const { medicine_id } = req.body;
        if (!medicine_id) {
            return res.status(400).json({ message: 'medicine_id is required.' });
        }

        // Missing quantity means "add one", same as before.
        const quantity = req.body.quantity === undefined ? 1 : parseQuantity(req.body.quantity);
        if (quantity === null || quantity < 1 || quantity > MAX_QTY_PER_ITEM) {
            return res.status(400).json({
                message: `Quantity must be a whole number between 1 and ${MAX_QTY_PER_ITEM}.`,
            });
        }

        // Check the medicine really exists, so a bad id gives a clear 404
        // instead of a database foreign-key error (500).
        const medicine = await Medicine.findById(medicine_id);
        if (!medicine) {
            return res.status(404).json({ message: 'Medicine not found.' });
        }

        // addItem ADDS to an existing line, so check the combined total too,
        // otherwise someone could climb past the limit one request at a time.
        const currentItems = await Cart.findByUserId(req.user.user_id);
        const existing = currentItems.find((i) => String(i.medicine_id) === String(medicine_id));
        const combined = (existing ? Number(existing.quantity) : 0) + quantity;
        if (combined > MAX_QTY_PER_ITEM) {
            return res.status(400).json({
                message: `You can have at most ${MAX_QTY_PER_ITEM} of one medicine in your cart.`,
            });
        }

        await Cart.addItem(req.user.user_id, medicine_id, quantity);

        const items = await Cart.findByUserId(req.user.user_id);
        res.status(200).json({ items });
    } catch (err) {
        console.error('Add to cart error:', err);
        res.status(500).json({ message: 'Server error while adding to cart.' });
    }
};

// PATCH /api/cart/:cartItemId — verifies the cart item actually belongs to
// the requester before allowing the update. Quantity 0 removes the line;
// negatives, decimals, and non-numbers are rejected.
exports.updateCartItem = async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ message: 'Only patients can use the cart.' });
        }

        if (req.body.quantity === undefined) {
            return res.status(400).json({ message: 'quantity is required.' });
        }

        const quantity = parseQuantity(req.body.quantity);
        if (quantity === null || quantity < 0 || quantity > MAX_QTY_PER_ITEM) {
            return res.status(400).json({
                message: `Quantity must be a whole number between 0 and ${MAX_QTY_PER_ITEM}.`,
            });
        }

        const cartItem = await Cart.findCartItemById(req.params.cartItemId);
        if (!cartItem) {
            return res.status(404).json({ message: 'Cart item not found.' });
        }
        if (String(cartItem.user_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'You can only modify your own cart.' });
        }

        if (quantity === 0) {
            await Cart.removeById(req.params.cartItemId);
        } else {
            await Cart.updateQuantityById(req.params.cartItemId, quantity);
        }

        const items = await Cart.findByUserId(req.user.user_id);
        res.status(200).json({ items });
    } catch (err) {
        console.error('Update cart error:', err);
        res.status(500).json({ message: 'Server error while updating cart.' });
    }
};

// DELETE /api/cart/:cartItemId — same ownership check as update.
exports.removeFromCart = async (req, res) => {
    try {
        const cartItem = await Cart.findCartItemById(req.params.cartItemId);
        if (!cartItem) {
            return res.status(404).json({ message: 'Cart item not found.' });
        }
        if (String(cartItem.user_id) !== String(req.user.user_id)) {
            return res.status(403).json({ message: 'You can only modify your own cart.' });
        }

        await Cart.removeById(req.params.cartItemId);
        const items = await Cart.findByUserId(req.user.user_id);
        res.status(200).json({ items });
    } catch (err) {
        console.error('Remove from cart error:', err);
        res.status(500).json({ message: 'Server error while removing item.' });
    }
}; 