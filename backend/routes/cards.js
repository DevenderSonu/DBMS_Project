const router = require('express').Router();
const auth = require('../middleware/auth');
let db; try { db = require('../config/db'); } catch (e) { db = null; }

// Apply for a new card
router.post('/apply', auth, async (req, res) => {
    const { account_id, card_type, card_holder } = req.body;
    if (!account_id || !card_type || !card_holder) {
        return res.status(400).json({ success: false, message: 'Missing required fields' });
    }
    try {
        if (!db) throw new Error('demo');
        // Generate card number (16 digits)
        const card_number = '4' + Math.floor(100000000000000 + Math.random() * 900000000000000).toString();
        // Expiry: 3 years from now
        const expiry = new Date();
        expiry.setFullYear(expiry.getFullYear() + 3);
        const expiry_date = expiry.toISOString().slice(0, 10);
        // Insert card
        await db.execute(
            `INSERT INTO cards (account_id, card_number, card_type, expiry_date) VALUES (?,?,?,?)`,
            [account_id, card_number, card_type, expiry_date]
        );
        res.json({ success: true, message: 'Card application submitted.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to apply for card' });
    }
});
// ...existing code...

// Get all cards for the logged-in user's accounts
router.get('/my', auth, async (req, res) => {
    try {
        if (!db) throw new Error('demo');
        // Get all account IDs for this user
        const [accounts] = await db.execute('SELECT id FROM accounts WHERE user_id=?', [req.user.id]);
        if (!accounts.length) return res.json({ success: true, cards: [] });
        const accIds = accounts.map(a => a.id);
        // Get all cards for these accounts
        const [cards] = await db.execute(
            `SELECT c.*, a.account_number, a.account_type FROM cards c JOIN accounts a ON c.account_id=a.id WHERE c.account_id IN (?)`, [accIds]
        );
        res.json({ success: true, cards });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch cards' });
    }
});

module.exports = router;
