// accounts.js
const r1 = require('express').Router();
const auth = require('../middleware/auth');
let db; try { db = require('../config/db') } catch (e) { db = null }
r1.get('/my', auth, async (req, res) => {
  try {
    if (!db) throw new Error('demo');
    const [rows] = await db.execute('SELECT * FROM accounts WHERE user_id=?', [req.user.id]);
    res.json({ success: true, accounts: rows });
  } catch {
    res.json({
      success: true, accounts: [
        { id: 1, account_number: '4721589100', account_type: 'Savings', balance: 98500.00, status: 'active' },
        { id: 2, account_number: '3344778200', account_type: 'Current', balance: 26350.00, status: 'active' }
      ]
    });
  }
});
const bcrypt = require('bcryptjs');

// Set or update transaction PIN
r1.post('/set-pin', auth, async (req, res) => {
  const { pin } = req.body;
  if (!pin || pin.length !== 4) return res.json({ success: false, message: 'PIN must be 4 digits.' });
  try {
    if (!db) throw new Error('demo');
    const hash = await bcrypt.hash(pin, 12);
    await db.execute('UPDATE users SET pin_hash=? WHERE id=?', [hash, req.user.id]);
    res.json({ success: true, message: 'Transaction PIN updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update PIN.' });
  }
});

module.exports = r1;
