const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'novapay_secret_2026';
const authMiddleware = (req, res, next) => {
  const auth = req.headers['authorization'];
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ success: false, message: 'Unauthorized' });
  try { req.user = jwt.verify(auth.split(' ')[1], SECRET); next(); }
  catch { res.status(401).json({ success: false, message: 'Invalid token' }); }
};

const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ success: false, message: 'Admins only' });
  }
};

module.exports = authMiddleware;
module.exports.isAdmin = isAdmin;
