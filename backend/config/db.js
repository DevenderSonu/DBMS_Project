const mysql = require('mysql2');

// Connect as root without password, no database initially
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  waitForConnections: true,
  connectionLimit: 10
});
const db = pool.promise();

// Ensure database exists, then use it
pool.getConnection(async (err, conn) => {
  if (err) {
    console.log('⚠️  MySQL not connected — Demo mode active');
    return;
  }
  try {
    await conn.query('CREATE DATABASE IF NOT EXISTS novapay_bank');
    await conn.query('USE novapay_bank');
    console.log('✅ MySQL connected to novapay_bank');
  } catch (e) {
    console.log('⚠️  Error ensuring database:', e.message);
  }
  conn.release();
});

module.exports = db;
