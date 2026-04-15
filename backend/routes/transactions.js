const router = require('express').Router();
const auth = require('../middleware/auth');
let db; try { db = require('../config/db') } catch (e) { db = null }
// Get all transactions for the logged-in user's accounts
router.get('/my', auth, async (req, res) => {
  try {
    if (!db) throw new Error('demo');
    // Get all account IDs for this user
    const [accounts] = await db.execute('SELECT id FROM accounts WHERE user_id=?', [req.user.id]);
    if (!accounts.length) return res.json({ success: true, transactions: [] });
    const accIds = accounts.map(a => a.id);
    // Get all transactions where user is sender or receiver
    const [txns] = await db.execute(
      `SELECT t.*, 
        (SELECT account_number FROM accounts WHERE id=t.from_account_id) AS from_account_number,
        (SELECT account_number FROM accounts WHERE id=t.to_account_id) AS to_account_number
      FROM transactions t
      WHERE t.from_account_id IN (?) OR t.to_account_id IN (?)
      ORDER BY t.created_at DESC`, [accIds, accIds]
    );
    res.json({ success: true, transactions: txns });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch transactions' });
  }
});
// ...existing code...
router.get('/history', auth, async (req, res) => {
  try {
    if (!db) throw new Error('demo');
    const [rows] = await db.execute(
      `SELECT t.*,a1.account_number as from_acc,a2.account_number as to_acc FROM transactions t
       LEFT JOIN accounts a1 ON t.from_account_id=a1.id LEFT JOIN accounts a2 ON t.to_account_id=a2.id
       WHERE a1.user_id=? OR a2.user_id=? ORDER BY t.created_at DESC LIMIT 50`,
      [req.user.id, req.user.id]);
    res.json({ success: true, transactions: rows });
  } catch {
    res.json({
      success: true, transactions: [
        { id: 1, type: 'credit', amount: 45000, description: 'Salary Credit', reference_no: 'NOVA0001', created_at: '2026-03-31' },
        { id: 2, type: 'debit', amount: 12000, description: 'Rent Transfer', reference_no: 'NOVA0002', created_at: '2026-03-30' },
        { id: 3, type: 'debit', amount: 1450, description: 'Electricity Bill', reference_no: 'NOVA0003', created_at: '2026-03-28' },
        { id: 4, type: 'credit', amount: 5000, description: 'UPI Received', reference_no: 'NOVA0004', created_at: '2026-03-27' }
      ]
    });
  }
});
module.exports = router;
