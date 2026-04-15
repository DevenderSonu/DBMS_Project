const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'novapay_secret_2026';
let db; try { db = require('../config/db'); } catch (e) { db = null; }

router.post('/register', async (req, res) => {
  const { firstName, lastName, email, phone, accountType, pin, password } = req.body;
  if (!firstName || !lastName || !email || !phone || !accountType || !pin || !password)
    return res.status(400).json({ success: false, message: 'All fields are required.' });

  // Validate mobile number (10 digits)
  if (!/^\d{10}$/.test(phone)) {
    return res.status(400).json({ success: false, message: 'Mobile number must be exactly 10 digits.' });
  }

  // Validate password strength
  // At least 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(password)) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters, include uppercase, lowercase, number, and special character.' });
  }

  try {
    if (!db) return res.status(500).json({ success: false, message: 'Database not connected.' });
    const conn = await db.getConnection();
    await conn.beginTransaction();
    try {
      // Check if user already exists
      const [users] = await conn.execute('SELECT id FROM users WHERE email=? OR phone=? LIMIT 1', [email, phone]);
      if (users.length > 0) {
        // User exists, fetch their account number
        const userId = users[0].id;
        const [accounts] = await conn.execute('SELECT account_number FROM accounts WHERE user_id=? LIMIT 1', [userId]);
        await conn.rollback(); conn.release();
        if (accounts.length > 0) {
          return res.json({ success: true, message: 'Account already exists.', accountNumber: accounts[0].account_number, ifscCode: 'NOVA0001234' });
        } else {
          return res.status(400).json({ success: false, message: 'User exists but no account found.' });
        }
      }

      const hash = await bcrypt.hash(password, 12);
      const pinHash = await bcrypt.hash(pin, 12);
      // Generate 10-digit account number starting with 6
      const accountNumber = '6' + Math.floor(100000000 + Math.random() * 900000000).toString();
      const ifscCode = 'NOVA0001234';
      const [r] = await conn.execute('INSERT INTO users (name,email,phone,password_hash,pin_hash,role) VALUES (?,?,?,?,?,?)',
        [`${firstName} ${lastName}`, email, phone, hash, pinHash, 'customer']);
      // Set initial balance to 100000 for selected account type
      let initialBalance = 100000;
      await conn.execute('INSERT INTO accounts (user_id,account_number,account_type,balance,status) VALUES (?,?,?,?,?)',
        [r.insertId, accountNumber, accountType || 'Savings', initialBalance, 'pending']);
      await conn.commit(); conn.release();
      res.json({ success: true, message: 'Account created! Pending activation.', accountNumber, ifscCode });
    } catch (e) { await conn.rollback(); conn.release(); throw e; }
  } catch (err) {
    if (err.message === 'demo' || err.code === 'ECONNREFUSED')
      return res.json({ success: true, message: 'Demo: Account registered! Pending activation.' });
    res.status(500).json({ success: false, message: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) return res.status(400).json({ success: false, message: 'All fields required' });
  try {
    if (!db) return res.status(500).json({ success: false, message: 'Database not connected.' });
    // Admin login restriction
    if (identifier.toLowerCase() === 'admin@novapay.com') {
      if (password !== 'demo123') {
        // Log failed admin login
        await db.execute('INSERT INTO audit_logs (user_id, action, status) VALUES (?, ?, ?)', [null, 'admin_login', 'failed']);
        return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
      }
      // Check if admin exists in users table
      const [rows] = await db.execute('SELECT * FROM users WHERE email=? LIMIT 1', [identifier]);
      let user = rows[0];
      if (!user) {
        // Optionally, auto-create admin user if not exists
        const hash = await bcrypt.hash(password, 12);
        const [r] = await db.execute('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)', ['Bank Admin', identifier, hash, 'admin']);
        user = { id: r.insertId, name: 'Bank Admin', email: identifier, role: 'admin', phone: '' };
      }
      // Log successful admin login
      await db.execute('INSERT INTO audit_logs (user_id, action, status) VALUES (?, ?, ?)', [user.id, 'admin_login', 'success']);
      const token = jwt.sign({ id: user.id, role: user.role, name: user.name, email: user.email, phone: user.phone }, SECRET, { expiresIn: '8h' });
      return res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role } });
    }
    // Normal user login
    const [rows] = await db.execute('SELECT * FROM users WHERE email=? OR phone=? LIMIT 1', [identifier, identifier]);
    if (!rows.length) return res.status(401).json({ success: false, message: 'User not found' });
    const user = rows[0];
    if (user.role === 'admin') {
      // Prevent other admin logins
      await db.execute('INSERT INTO audit_logs (user_id, action, status) VALUES (?, ?, ?)', [user.id, 'admin_login', 'failed']);
      return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
    }
    if (!await bcrypt.compare(password, user.password_hash)) return res.status(401).json({ success: false, message: 'Incorrect password' });
    // Fetch account number for this user
    const [accounts] = await db.execute('SELECT account_number FROM accounts WHERE user_id=? LIMIT 1', [user.id]);
    let accountNumber = accounts.length > 0 ? accounts[0].account_number : null;
    const token = jwt.sign({ id: user.id, role: user.role, name: user.name, email: user.email, phone: user.phone }, SECRET, { expiresIn: '8h' });
    res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, accountNumber } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Login error' });
  }
});

module.exports = router;
