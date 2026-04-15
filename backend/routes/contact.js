const router = require('express').Router();
router.post('/', (req, res) => {
  const { name, email, subject, message } = req.body;
  console.log('📬 Contact:', { name, email, subject });
  res.json({ success: true, message: 'Message received! We will reply within 24 hours.' });
});
module.exports = router;
