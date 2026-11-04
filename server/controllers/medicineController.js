// server/controllers/medicineController.js
const Medicine = require('../models/Medicine');

// Public — any patient can view the medicines the admin has added.
exports.getAllMedicines = async (req, res) => {
    try {
        const medicines = await Medicine.findAll();
        res.status(200).json({ medicines });
    } catch (err) {
        console.error('Get medicines error:', err);
        res.status(500).json({ message: 'Server error while fetching medicines.' });
    }
};

// Admin-only. Removes the medicine from the shop. Past orders are NOT
// changed: each order item keeps its saved name, price and quantity, and its
// medicine link is simply cleared (ON DELETE SET NULL). Items still sitting
// in carts are removed with the medicine.
//
// FIXED — this had no role check at all, unlike its sibling
// adminController.deleteDoctor which does the equivalent destructive
// admin-only action. Added the same inline guard.
exports.deleteMedicine = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can delete medicines.' });
        }

        const medicine = await Medicine.findById(req.params.id);
        if (!medicine) {
            return res.status(404).json({ message: 'Medicine not found.' });
        }

        const affectedOrderItems = await Medicine.countOrderItemsFor(req.params.id);
        await Medicine.deleteById(req.params.id);

        const message = affectedOrderItems > 0
            ? `"${medicine.name}" deleted. ${affectedOrderItems} past order item(s) kept their saved name and price.`
            : `"${medicine.name}" deleted.`;

        res.status(200).json({ message });
    } catch (err) {
        console.error('Delete medicine error:', err);
        res.status(500).json({ message: 'Server error while deleting medicine.' });
    }
};