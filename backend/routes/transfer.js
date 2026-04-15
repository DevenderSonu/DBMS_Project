const router = require('express').Router();
const auth = require('../middleware/auth');
let db; try { db = require('../config/db'); } catch (e) { db = null; }
const otpStore = {};
const genOTP = () => Math.floor(100000 + Math.random() * 900000).toString();
const genRef = () => 'NOVA' + Date.now().toString(36).toUpperCase();

router.post('/initiate', auth, async (req, res) => {
  const { to, amount, pin } = req.body;
  if (!to || !amount || !pin) return res.status(400).json({ success: false, message: 'Missing fields' });
  // DEMO MODE: Allow OTP for specific emails and mobile numbers
  if (!db) {
    const allowedEmails = [
      'sonubuzz23@gmail.com',
      'patidarpradeep537@gmail.com',
      'manoharpadalas2@gmail.com'
    ];
    const allowedMobiles = [
      '7224066731'
    ];
    let userEmail = req.user.email || '';
    let userPhone = req.user.phone || '';
    if (allowedEmails.includes(userEmail) || allowedMobiles.includes(userPhone)) {
      const otp = genOTP();
      otpStore[req.user.id] = { otp, to, amount, pin, expires: Date.now() + 5 * 60 * 1000 };
      let dest = userEmail ? userEmail : userPhone;
      console.log(`📧 OTP for user ${dest}: ${otp}`);
      // Return OTP in response for demo/testing
      return res.json({ success: true, message: `OTP sent to ${dest}`, demoOtp: otp });
    } else {
      // Remove any pending OTP for this user if not delivered
      if (otpStore[req.user.id]) delete otpStore[req.user.id];
      return res.json({ success: false, message: 'OTP could not be delivered to this account. Only specific demo emails and numbers are supported.' });
    }
  }
  // Real DB mode
  const otp = genOTP();
  otpStore[req.user.id] = { otp, to, amount, pin, expires: Date.now() + 5 * 60 * 1000 };
  console.log(`📧 OTP for user ${req.user.id}: ${otp}`);
  res.json({ success: true, message: 'OTP sent to registered email' });
});

const bcrypt = require('bcryptjs');
router.post('/verify', auth, async (req, res) => {
  const { otp } = req.body;
  const uid = req.user.id;
  const pending = otpStore[uid];
  if (!pending) return res.status(400).json({ success: false, message: 'No pending transfer' });
  if (Date.now() > pending.expires) { delete otpStore[uid]; return res.status(400).json({ success: false, message: 'OTP expired' }); }
  if (pending.otp !== otp) return res.status(400).json({ success: false, message: 'Invalid OTP' });

  // Verify transaction PIN
  try {
    if (!db) throw new Error('demo');
    const [userRows] = await db.execute('SELECT pin_hash FROM users WHERE id=?', [uid]);
    if (!userRows.length || !userRows[0].pin_hash) return res.status(400).json({ success: false, message: 'PIN not set.' });
    const validPin = await bcrypt.compare(pending.pin, userRows[0].pin_hash);
    if (!validPin) return res.status(400).json({ success: false, message: 'Invalid PIN.' });
  } catch (err) {
    delete otpStore[uid];
    return res.status(400).json({ success: false, message: 'PIN verification failed.' });
  }

  delete otpStore[uid];
  const ref = genRef();
  try {
    if (!db) throw new Error('demo');
    const conn = await db.getConnection();
    await conn.beginTransaction();
    try {
      const [sRows] = await conn.execute('SELECT * FROM accounts WHERE user_id=? AND status="active" LIMIT 1', [uid]);
      if (!sRows.length) throw new Error('Sender account not found');
      const sender = sRows[0];
      if (parseFloat(sender.balance) < parseFloat(pending.amount)) throw new Error('Insufficient balance');
      const [rRows] = await conn.execute('SELECT * FROM accounts WHERE account_number=? AND status="active" LIMIT 1', [pending.to]);
      if (!rRows.length) throw new Error('Receiver account not found');
      const rcvr = rRows[0];
      await conn.execute('UPDATE accounts SET balance=balance-? WHERE id=?', [pending.amount, sender.id]);
      await conn.execute('UPDATE accounts SET balance=balance+? WHERE id=?', [pending.amount, rcvr.id]);
      const [txn] = await conn.execute(`INSERT INTO transactions (from_account_id,to_account_id,type,amount,status,reference_no,description) VALUES (?,?,'transfer',?,'success',?,?)`, [sender.id, rcvr.id, pending.amount, ref, pending.remark || 'Fund Transfer']);
      await conn.execute('INSERT INTO ledger_entries (transaction_id,account_id,entry_type,amount,balance_after) VALUES (?,?,"debit",?,?)', [txn.insertId, sender.id, pending.amount, parseFloat(sender.balance) - parseFloat(pending.amount)]);
      await conn.execute('INSERT INTO ledger_entries (transaction_id,account_id,entry_type,amount,balance_after) VALUES (?,?,"credit",?,?)', [txn.insertId, rcvr.id, pending.amount, parseFloat(rcvr.balance) + parseFloat(pending.amount)]);
      await conn.execute('INSERT INTO audit_logs (user_id,action,status) VALUES (?,?,?)', [uid, `Transfer 9${pending.amount} to ${pending.to}`, 'success']);
      await conn.commit(); conn.release();
      res.json({ success: true, reference: ref, message: `9${pending.amount} transferred` });
    } catch (e) { await conn.rollback(); conn.release(); throw e; }
  } catch (err) {
    if (err.message === 'demo' || err.code === 'ECONNREFUSED')
      return res.json({ success: true, reference: ref, message: `Demo: 9${pending.amount} transferred` });
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
