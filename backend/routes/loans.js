const router = require('express').Router();
const auth = require('../middleware/auth');
let db; try { db = require('../config/db'); } catch (e) { db = null; }

// Get all loans for the logged-in user
router.get('/my', auth, async (req, res) => {
    try {
        if (!db) throw new Error('demo');
        const [loans] = await db.execute(
            `SELECT l.*, a.account_number, a.account_type FROM loans l JOIN accounts a ON l.account_id=a.id WHERE l.user_id=? ORDER BY l.created_at DESC`,
            [req.user.id]
        );
        res.json({ success: true, loans });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch loans' });
    }
});

// Apply for a new loan
router.post('/apply', auth, async (req, res) => {
    const { account_id, loan_type, principal, tenure_months } = req.body;
    if (!account_id || !loan_type || !principal || !tenure_months) {
        return res.status(400).json({ success: false, message: 'Missing required fields' });
    }
    try {
        if (!db) throw new Error('demo');
        // Set interest rate and max principal by type
        let interest_rate = 8.5, max = 1000000;
        if (loan_type === 'personal') { interest_rate = 10.5; max = 1000000; }
        if (loan_type === 'home') { interest_rate = 8.5; max = 1000000; }
        if (loan_type === 'vehicle') { interest_rate = 9.5; max = 500000; }
        if (loan_type === 'education') { interest_rate = 7.5; max = 800000; }
        if (principal > max) return res.json({ success: false, message: `Max allowed for ${loan_type} is ₹${max.toLocaleString('en-IN')}` });
        // Calculate EMI (simple formula)
        const r = interest_rate / 1200;
        const emi = (principal * r * Math.pow(1 + r, tenure_months)) / (Math.pow(1 + r, tenure_months) - 1);
        await db.execute(
            `INSERT INTO loans (user_id, account_id, loan_type, principal, interest_rate, tenure_months, emi_amount, status) VALUES (?,?,?,?,?,?,?,?)`,
            [req.user.id, account_id, loan_type, principal, interest_rate, tenure_months, emi, 'pending']
        );
        res.json({ success: true, message: 'Loan application submitted. Awaiting approval.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to apply for loan' });
    }
});

module.exports = router;
