// ===== LOAN SECTION LOGIC =====
document.addEventListener('DOMContentLoaded', function () {
  if (document.getElementById('sec-loans')) {
    const token = localStorage.getItem('token');
    const accSelect = document.getElementById('loanAccountSelect');
    const typeSelect = document.getElementById('loanType');
    const amtInput = document.getElementById('loanAmount');
    const tenureInput = document.getElementById('loanTenure');
    const intInput = document.getElementById('loanInterest');
    const emiInput = document.getElementById('loanEmi');
    const msgDiv = document.getElementById('loanMsg');
    const form = document.getElementById('loanForm');
    const loansList = document.getElementById('myLoansList');

    // Loan type config
    const loanConfig = {
      personal: { max: 1000000, rate: 10.5 },
      home: { max: 1000000, rate: 8.5 },
      vehicle: { max: 500000, rate: 9.5 },
      education: { max: 800000, rate: 7.5 }
    };

    // Populate accounts
    fetch('/api/accounts/my', { headers: { 'Authorization': 'Bearer ' + (token || '') } })
      .then(r => r.json()).then(data => {
        if (data.success && data.accounts && data.accounts.length > 0) {
          accSelect.innerHTML = data.accounts.map(a => `<option value="${a.id}">${a.account_number} (${a.account_type})</option>`).join('');
          // Auto-select the first account if only one exists
          if (data.accounts.length === 1) {
            accSelect.value = data.accounts[0].id;
          }
        }
      });

    // Update interest and EMI
    function updateLoanDetails() {
      const type = typeSelect.value;
      const amt = parseFloat(amtInput.value) || 0;
      const tenure = parseInt(tenureInput.value) || 12;
      const cfg = loanConfig[type];
      intInput.value = cfg.rate + '%';
      if (amt > 0 && tenure > 0) {
        const r = cfg.rate / 1200;
        const emi = (amt * r * Math.pow(1 + r, tenure)) / (Math.pow(1 + r, tenure) - 1);
        emiInput.value = emi && isFinite(emi) ? '₹' + emi.toFixed(2) : '';
      } else {
        emiInput.value = '';
      }
    }
    typeSelect.addEventListener('change', updateLoanDetails);
    amtInput.addEventListener('input', updateLoanDetails);
    tenureInput.addEventListener('input', updateLoanDetails);
    updateLoanDetails();

    // Handle loan form submit
    form.addEventListener('submit', function () {
      msgDiv.textContent = '';
      const account_id = accSelect.value;
      const loan_type = typeSelect.value;
      const principal = parseFloat(amtInput.value);
      const tenure_months = parseInt(tenureInput.value);
      const cfg = loanConfig[loan_type];
      if (!account_id || !loan_type || !principal || !tenure_months) {
        showToast('Please fill all fields', 'error'); return;
      }
      if (principal > cfg.max) {
        showToast(`Max allowed for ${loan_type} is ₹${cfg.max.toLocaleString('en-IN')}`, 'error'); return;
      }
      fetch('/api/loans/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (token || '') },
        body: JSON.stringify({ account_id, loan_type, principal, tenure_months })
      })
        .then(r => r.json())
        .then(data => {
          if (data.success) {
            msgDiv.textContent = 'Your loan has approval done by Branch Manager.';
            showToast('Loan application submitted!', 'success');
            form.reset();
            updateLoanDetails();
            loadMyLoans();
          } else {
            showToast(data.message || 'Loan application failed', 'error');
          }
        });
    });

    // Load user's loans
    function loadMyLoans() {
      loansList.innerHTML = '<em>Loading...</em>';
      fetch('/api/loans/my', { headers: { 'Authorization': 'Bearer ' + (token || '') } })
        .then(r => r.json())
        .then(data => {
          if (data.success && data.loans && data.loans.length > 0) {
            loansList.innerHTML = `<table class='txn-table'><thead><tr><th>Type</th><th>Amount</th><th>Rate</th><th>Tenure</th><th>EMI</th><th>Status</th><th>Applied</th></tr></thead><tbody>` +
              data.loans.map(l => `<tr><td>${l.loan_type.charAt(0).toUpperCase() + l.loan_type.slice(1)}</td><td>₹${parseFloat(l.principal).toLocaleString('en-IN')}</td><td>${l.interest_rate}%</td><td>${l.tenure_months} mo</td><td>₹${parseFloat(l.emi_amount).toFixed(2)}</td><td>${l.status}</td><td>${new Date(l.created_at).toLocaleDateString('en-IN')}</td></tr>`).join('') + '</tbody></table>';
          } else {
            loansList.innerHTML = '<em>No loans found.</em>';
          }
        });
    }
    loadMyLoans();
  }
});
// ===== SET/CHANGE TRANSACTION PIN =====
function setTransactionPin() {
  const pin = prompt("Enter new 4-digit PIN:");
  if (!pin || pin.length !== 4) {
    showToast("PIN must be 4 digits.", "error");
    return;
  }
  fetch('/api/accounts/set-pin', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + (localStorage.getItem('token') || '')
    },
    body: JSON.stringify({ pin })
  })
    .then(r => r.json())
    .then(data => {
      showToast(data.message || "PIN updated!");
    });
}
// ===== SHOW/HIDE ADMIN PANEL LINK BASED ON ROLE =====
document.addEventListener('DOMContentLoaded', () => {
  // Admin Panel Modal logic
  const adminPanelLink = document.getElementById('adminPanelLinkLogin');
  const adminModal = document.getElementById('adminModal');
  const closeAdminModal = document.getElementById('closeAdminModal');
  const adminLoginBtn = document.getElementById('adminLoginBtn');
  if (adminPanelLink && adminModal && closeAdminModal && adminLoginBtn) {
    adminPanelLink.addEventListener('click', function (e) {
      e.preventDefault();
      adminModal.style.display = 'flex';
    });
    closeAdminModal.addEventListener('click', function () {
      adminModal.style.display = 'none';
    });
    window.addEventListener('click', function (e) {
      if (e.target === adminModal) adminModal.style.display = 'none';
    });
    adminLoginBtn.addEventListener('click', function () {
      // Use the same login logic as handleLogin but with admin credentials
      fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: 'admin@novapay.com', password: 'demo123' })
      })
        .then(r => r.json())
        .then(data => {
          if (data.success) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            showToast('Welcome Admin!', 'success');
            setTimeout(() => {
              window.location.href = 'admin-dashboard.html';
            }, 1200);
          } else {
            showToast(data.message || 'Admin login failed', 'error');
          }
        })
        .catch(() => {
          // Demo mode fallback
          localStorage.setItem('token', 'demo-token-' + Date.now());
          localStorage.setItem('user', JSON.stringify({ name: 'Admin', role: 'admin', email: 'admin@novapay.com' }));
          showToast('Demo: Logged in as Admin', 'success');
          setTimeout(() => window.location.href = 'admin-dashboard.html', 1200);
        });
    });
  }
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const adminLink = document.getElementById('adminPanelLink');
  if (adminLink) {
    if (user.role === 'admin' && user.email === 'admin@novapay.com') {
      adminLink.style.display = 'inline-block';
    } else {
      adminLink.style.display = 'none';
    }
  }
  // Also handle footer and login page links
  const adminLinkFooter = document.getElementById('adminPanelLinkFooter');
  if (adminLinkFooter) {
    if (user.role === 'admin') {
      adminLinkFooter.style.display = 'inline-block';
    } else {
      adminLinkFooter.style.display = 'none';
    }
  }
  // Always show Admin Panel link on login page
  // (Visibility handled by modal logic above)
});
// ===== TOAST =====
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  if (!t) return;
  const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️';
  t.innerHTML = `${icon} ${msg}`;
  t.className = `toast ${type} show`;
  setTimeout(() => t.classList.remove('show'), 3800);
}

// ===== NAVBAR SCROLL =====
// ===== LOGIN CHECKS FOR TRANSFER/FUND TRANSFER/SEND MONEY =====
document.addEventListener('DOMContentLoaded', () => {
  // Check for transfer, fund transfer, send money buttons/links
  function requireLogin(e) {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!user || !user.email) {
      e.preventDefault();
      showToast('Please register or log in to your account.', 'error');
      return false;
    }
    return true;
  }
  // Navbar links
  document.querySelectorAll('a[href="transfer.html"], a[href="#transfer"], a.transfer-btn, .qa-btn, .send-money-btn').forEach(link => {
    link.addEventListener('click', function (e) {
      requireLogin(e);
    });
  });
  // Transfer/Fund Transfer/Send Money forms
  if (window.location.pathname.includes('transfer.html')) {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!user || !user.email) {
      showToast('Please register or log in to your account.', 'error');
      setTimeout(() => window.location.href = 'login.html', 1800);
    }
  }
  // Dashboard
  if (window.location.pathname.includes('dashboard.html')) {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!user || !user.email) {
      showToast('Please register or log in to your account.', 'error');
      setTimeout(() => window.location.href = 'login.html', 1800);
    }
  }
});
const nb = document.getElementById('navbar');
if (nb) window.addEventListener('scroll', () => nb.classList.toggle('scrolled', window.scrollY > 40));

// ===== LOGIN =====
function handleLogin() {
  const id = document.getElementById('loginId')?.value.trim();
  const pw = document.getElementById('loginPass')?.value;
  fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: id, password: pw })
  })
    .then(r => r.json())
    .then(data => {
      if (data.success) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        showToast('Welcome back, ' + data.user.name + '!', 'success');
        setTimeout(() => {
          window.location.href = data.user.role === 'admin' ? 'admin-dashboard.html' : 'dashboard.html';
        }, 1200);
      } else {
        showToast(data.message || 'Login failed', 'error');
      }
    })
    .catch(() => {
      // Demo mode
      localStorage.setItem('token', 'demo-token-' + Date.now());
      if (id.includes('admin')) {
        localStorage.setItem('user', JSON.stringify({ name: 'Admin', role: 'admin', email: id }));
        showToast('Demo: Logged in as Admin', 'success');
        setTimeout(() => window.location.href = 'admin-dashboard.html', 1200);
      } else {
        // Use email prefix as name if not admin
        let name = id;
        if (id.includes('@')) {
          name = id.split('@')[0].replace(/[^a-zA-Z0-9]/g, ' ');
          name = name.charAt(0).toUpperCase() + name.slice(1);
        }
        // Get or create persistent demo account number for this email
        let demoAccNo = getOrCreateDemoAccountNumber(id);
        localStorage.setItem('user', JSON.stringify({ name: name, role: 'customer', email: id, accountNumber: demoAccNo }));
        localStorage.setItem('demoAccountNumber', demoAccNo);
        showToast('Demo: Logged in as ' + name, 'success');
        setTimeout(() => window.location.href = 'dashboard.html', 1200);
      }
    });
}

// ===== REGISTER =====
function handleRegister() {
  const first = document.getElementById('reg_first')?.value.trim();
  const last = document.getElementById('reg_last')?.value.trim();
  const email = document.getElementById('reg_email')?.value.trim();
  const phone = document.getElementById('reg_phone')?.value.trim();
  const type = document.getElementById('reg_type')?.value;
  const pin = document.getElementById('reg_pin')?.value;
  const pass = document.getElementById('reg_pass')?.value;
  const cpass = document.getElementById('reg_cpass')?.value;

  if (!first || !last || !email || !phone || !type || !pin || !pass || !cpass) {
    showToast('Please fill all fields', 'error'); return;
  }
  if (!/^\d{10}$/.test(phone)) {
    showToast('Mobile number must be exactly 10 digits', 'error'); return;
  }
  if (pin.length !== 4) { showToast('PIN must be 4 digits', 'error'); return; }
  if (pass !== cpass) { showToast('Passwords do not match', 'error'); return; }
  // Password: min 8 chars, 1 upper, 1 lower, 1 digit, 1 special
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(pass)) {
    showToast('Password must be at least 8 characters, include uppercase, lowercase, number, and special character.', 'error'); return;
  }

  fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ firstName: first, lastName: last, email, phone, accountType: type, pin, password: pass })
  })
    .then(r => r.json())
    .then(data => {
      if (data.success) {
        const regBtn = document.querySelector('.btn-primary.btn-full[onclick="handleRegister()"]');
        if (regBtn) regBtn.disabled = true;
        // Use persistent demo account number for this email
        // let demoAccNo = getOrCreateDemoAccountNumber(email);
        // Do not display account number after registration
        // Do not show in main info area
        const info = document.getElementById('regAccountInfo');
        if (info) {
          info.style.display = 'block';
          info.innerHTML = `
            <div style='font-size:20px;margin-bottom:10px;color:#ffd700;'>
              <b>Registration Successful!</b>
            </div>
            <div style='font-size:17px;margin-bottom:10px;'>
              <span style='color:#aaa;'>IFSC Code:</span> <b>${data.ifscCode}</b>
            </div>
            <div style='font-size:15px;color:#8f8;margin-bottom:4px;'>You can log in using your account number or email.</div>
            <div style='font-size:14px;color:#ccc;margin-top:8px;'>Redirecting to login page in 8 seconds...</div>
          `;
        }
        showToast('Account created! Please wait for staff activation.', 'success');
        setTimeout(() => window.location.href = 'login.html', 8000);
      } else {
        showToast(data.message || 'Registration failed', 'error');
      }
    })
    .catch(() => {
      showToast('Account registered! Staff will activate within 24 hours.', 'success');
      setTimeout(() => window.location.href = 'login.html', 2000);
    });
}

// ===== DEMO MODE: PERSIST ACCOUNT NUMBER PER USER =====
function getOrCreateDemoAccountNumber(email) {
  if (!email) return '';
  let demoAccounts = {};
  try { demoAccounts = JSON.parse(localStorage.getItem('demoAccounts') || '{}'); } catch { demoAccounts = {}; }
  if (demoAccounts[email]) return demoAccounts[email];
  // Generate new 10-digit account number starting with 6
  const newAccNo = '6' + Math.floor(100000000 + Math.random() * 900000000).toString();
  demoAccounts[email] = newAccNo;
  localStorage.setItem('demoAccounts', JSON.stringify(demoAccounts));
  return newAccNo;
}

// Patch login demo mode
const originalHandleLogin = handleLogin;
handleLogin = function () {
  const id = document.getElementById('loginId')?.value.trim();
  const pw = document.getElementById('loginPass')?.value;
  fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: id, password: pw })
  })
    .then(r => r.json())
    .then(data => {
      if (data.success) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        showToast('Welcome back, ' + data.user.name + '!', 'success');
        setTimeout(() => {
          window.location.href = data.user.role === 'admin' ? 'admin-dashboard.html' : 'dashboard.html';
        }, 1200);
      } else {
        showToast(data.message || 'Login failed', 'error');
      }
    })
    .catch(() => {
      // Demo mode
      localStorage.setItem('token', 'demo-token-' + Date.now());
      if (id.includes('admin')) {
        localStorage.setItem('user', JSON.stringify({ name: 'Admin', role: 'admin', email: id }));
        showToast('Demo: Logged in as Admin', 'success');
        setTimeout(() => window.location.href = 'admin-dashboard.html', 1200);
      } else {
        // Use email prefix as name if not admin
        let name = id;
        if (id.includes('@')) {
          name = id.split('@')[0].replace(/[^a-zA-Z0-9]/g, ' ');
          name = name.charAt(0).toUpperCase() + name.slice(1);
        }
        // Get or create persistent demo account number for this email
        let demoAccNo = getOrCreateDemoAccountNumber(id);
        localStorage.setItem('user', JSON.stringify({ name: name, role: 'customer', email: id, accountNumber: demoAccNo }));
        localStorage.setItem('demoAccountNumber', demoAccNo);
        showToast('Demo: Logged in as ' + name, 'success');
        setTimeout(() => window.location.href = 'dashboard.html', 1200);
      }
    });
};

// Patch registration demo mode
const originalHandleRegister = handleRegister;
handleRegister = function () {
  const first = document.getElementById('reg_first')?.value.trim();
  const last = document.getElementById('reg_last')?.value.trim();
  const email = document.getElementById('reg_email')?.value.trim();
  const phone = document.getElementById('reg_phone')?.value.trim();
  const type = document.getElementById('reg_type')?.value;
  const pin = document.getElementById('reg_pin')?.value;
  const pass = document.getElementById('reg_pass')?.value;
  const cpass = document.getElementById('reg_cpass')?.value;

  if (!first || !last || !email || !phone || !type || !pin || !pass || !cpass) {
    showToast('Please fill all fields', 'error'); return;
  }
  if (!/^\d{10}$/.test(phone)) {
    showToast('Mobile number must be exactly 10 digits', 'error'); return;
  }
  if (pin.length !== 4) { showToast('PIN must be 4 digits', 'error'); return; }
  if (pass !== cpass) { showToast('Passwords do not match', 'error'); return; }
  // Password: min 8 chars, 1 upper, 1 lower, 1 digit, 1 special
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(pass)) {
    showToast('Password must be at least 8 characters, include uppercase, lowercase, number, and special character.', 'error'); return;
  }

  fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ firstName: first, lastName: last, email, phone, accountType: type, pin, password: pass })
  })
    .then(r => r.json())
    .then(data => {
      if (data.success) {
        const regBtn = document.querySelector('.btn-primary.btn-full[onclick="handleRegister()"]');
        if (regBtn) regBtn.disabled = true;
        // Use persistent demo account number for this email
        let demoAccNo = getOrCreateDemoAccountNumber(email);
        if (data.accountNumber && data.ifscCode) {
          // Show top-left account number box
          const accBox = document.getElementById('accountNumberBox');
          const accNoSpan = document.getElementById('generatedAccNo');
          if (accBox && accNoSpan) {
            accNoSpan.textContent = demoAccNo;
            accBox.style.display = 'block';
          }
          // Also show in main info area
          const info = document.getElementById('regAccountInfo');
          if (info) {
            info.style.display = 'block';
            info.innerHTML = `
              <div style='font-size:20px;margin-bottom:10px;color:#ffd700;'>
                <b>Registration Successful!</b>
              </div>
              <div style='font-size:18px;margin-bottom:8px;'>
                <span style='color:#aaa;'>Your Bank Account Number:</span><br><b style='font-size:26px;letter-spacing:2px;'>${demoAccNo}</b>
              </div>
              <div style='font-size:17px;margin-bottom:10px;'>
                <span style='color:#aaa;'>IFSC Code:</span> <b>${data.ifscCode}</b>
              </div>
              <div style='font-size:15px;color:#8f8;margin-bottom:4px;'>You can log in using your account number or email.</div>
              <div style='font-size:14px;color:#ccc;margin-top:8px;'>Redirecting to login page in 8 seconds...</div>
            `;
          }
        }
        showToast('Account created! Please wait for staff activation.', 'success');
        setTimeout(() => window.location.href = 'login.html', 8000);
      } else {
        showToast(data.message || 'Registration failed', 'error');
      }
    })
    .catch(() => {
      showToast('Account registered! Staff will activate within 24 hours.', 'success');
      setTimeout(() => window.location.href = 'login.html', 2000);
    });
}

// ===== TRANSFER =====
let pendingTxn = null;

// ===== BYPASS OTP FOR DEMO: DIRECT TRANSFER ON SEND MONEY =====
function initiateTransfer() {
  const from = document.getElementById('fromAcc')?.value;
  const to = document.getElementById('toAcc')?.value.trim();
  const ifsc = document.getElementById('ifscCode')?.value.trim();
  const amt = document.getElementById('txnAmt')?.value;
  const remark = document.getElementById('txnRemark')?.value.trim();
  const pin = document.getElementById('txnPin')?.value;

  if (!to || !ifsc || !amt || !pin) { showToast('Please fill all required fields', 'error'); return; }
  if (to.length < 10) { showToast('Account number must be 10 digits', 'error'); return; }
  if (parseFloat(amt) <= 0) { showToast('Enter a valid amount', 'error'); return; }
  if (pin.length !== 4) { showToast('PIN must be 4 digits', 'error'); return; }
  // Directly process transfer
  const txn = {
    ref: 'NOVA' + Math.random().toString(36).substring(2, 8).toUpperCase(),
    remark: remark,
    date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    type: 'Debit',
    amount: amt
  };
  updateDemoBalance(-parseFloat(amt));
  addDemoTransaction(txn);
  showToast(`₹${amt} transferred! Ref: ${txn.ref}`, 'success');
  clearTransferForm();
}

// On login/register, initialize dashboard
if (window.location.pathname.includes('dashboard.html')) {
  document.addEventListener('DOMContentLoaded', renderDemoDashboard);
}

// ===== DEMO: PER-USER BALANCE & TRANSACTIONS =====
function getDemoUserKey() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  return user.email || user.accountNumber || 'demo';
}

function getDemoUserData() {
  const key = getDemoUserKey();
  let all = {};
  try { all = JSON.parse(localStorage.getItem('demoUserData') || '{}'); } catch { all = {}; }
  if (!all[key]) {
    all[key] = {
      balance: 100000,
      transactions: [],
      hasCurrent: false
    };
    localStorage.setItem('demoUserData', JSON.stringify(all));
  }
  return all[key];
}

function setDemoUserData(data) {
  const key = getDemoUserKey();
  let all = {};
  try { all = JSON.parse(localStorage.getItem('demoUserData') || '{}'); } catch { all = {}; }
  all[key] = data;
  localStorage.setItem('demoUserData', JSON.stringify(all));
}

function updateDemoBalance(delta) {
  const data = getDemoUserData();
  data.balance += delta;
  if (data.balance < 0) data.balance = 0;
  setDemoUserData(data);
  renderDemoDashboard();
}

function addDemoTransaction(txn) {
  const data = getDemoUserData();
  data.transactions.unshift(txn);
  setDemoUserData(data);
  renderDemoDashboard();
  renderDemoHistory();
}

function renderDemoDashboard() {
  const data = getDemoUserData();
  // Masked balance: show first and last 3 digits
  let balStr = data.balance.toLocaleString('en-IN');
  let masked = balStr.length > 6 ? balStr.slice(0, 1) + '**' + balStr.slice(-3) : balStr;

  // Show only the account type the user has
  // Total balance: show masked if any account exists
  if (document.querySelector('.bc-amount')) document.querySelector('.bc-amount').textContent = `₹${masked}`;

  // Savings Account
  if (document.querySelector('.bc2 .bc-amount')) {
    if (!data.hasCurrent) {
      document.querySelector('.bc2 .bc-amount').textContent = `₹${masked}`;
      if (document.querySelector('.bc2 .bc-change'))
        document.querySelector('.bc2 .bc-change').textContent = data.accountNumber ? 'ACC •••• ' + (data.accountNumber.slice(-4)) : 'AC number: NA';
    } else {
      document.querySelector('.bc2 .bc-amount').textContent = 'NULL';
      if (document.querySelector('.bc2 .bc-change'))
        document.querySelector('.bc2 .bc-change').textContent = 'AC number: NA';
    }
  }

  // Current Account
  if (document.querySelector('.bc3 .bc-amount')) {
    if (data.hasCurrent) {
      let curBal = data.currentBalance ? data.currentBalance.toLocaleString('en-IN') : '0';
      let curMasked = curBal.length > 6 ? curBal.slice(0, 1) + '**' + curBal.slice(-3) : curBal;
      document.querySelector('.bc3 .bc-amount').textContent = `₹${curMasked}`;
      if (document.querySelector('.bc3 .bc-change'))
        document.querySelector('.bc3 .bc-change').textContent = data.currentAccNo ? 'ACC •••• ' + (data.currentAccNo.slice(-4)) : 'AC number: NA';
    } else {
      document.querySelector('.bc3 .bc-amount').textContent = 'NULL';
      if (document.querySelector('.bc3 .bc-change'))
        document.querySelector('.bc3 .bc-change').textContent = 'AC number: NA';
    }
  }
  // Update transactions
  const txns = data.transactions || [];
  const tbody = document.querySelector('.txn-table tbody');
  if (tbody) {
    tbody.innerHTML = '';
    txns.slice(0, 5).forEach(txn => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${txn.ref}</td>
        <td>${txn.remark || 'Fund Transfer'}</td>
        <td>${txn.date}</td>
        <td><span class="badge ${txn.type === 'Credit' ? 'cr-badge' : 'db-badge'}">${txn.type}</span></td>
        <td class="${txn.type === 'Credit' ? 'cr-amt' : 'db-amt'}">${txn.type === 'Credit' ? '+' : '-'}₹${parseFloat(txn.amount).toLocaleString('en-IN')}</td>
        <td><span class="status-badge success">Success</span></td>`;
      tbody.appendChild(tr);
    });
  }
}

// ===== RENDER FULL TRANSACTION HISTORY FOR DEMO USER =====
function renderDemoHistory() {
  const data = getDemoUserData();
  const txns = data.transactions || [];
  const tbody = document.querySelector('#sec-history .txn-table tbody');
  if (tbody) {
    tbody.innerHTML = '';
    let runningBalance = 100000;
    txns.slice().reverse().forEach((txn, idx) => {
      // Calculate running balance after each transaction
      if (txn.type === 'Debit') runningBalance -= parseFloat(txn.amount);
      if (txn.type === 'Credit') runningBalance += parseFloat(txn.amount);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${txn.ref}</td>
        <td>${txn.remark || 'Fund Transfer'}</td>
        <td>${txn.date}</td>
        <td><span class="badge ${txn.type === 'Credit' ? 'cr-badge' : 'db-badge'}">${txn.type}</span></td>
        <td class="${txn.type === 'Credit' ? 'cr-amt' : 'db-amt'}">${txn.type === 'Credit' ? '+' : '-'}₹${parseFloat(txn.amount).toLocaleString('en-IN')}</td>
        <td>₹${runningBalance.toLocaleString('en-IN')}</td>
        <td><span class="status-badge success">Success</span></td>`;
      tbody.insertBefore(tr, tbody.firstChild);
    });
  }
}

// Patch: also call renderDemoHistory on dashboard load and after transfer
if (window.location.pathname.includes('dashboard.html')) {
  document.addEventListener('DOMContentLoaded', function () {
    renderDemoDashboard();
    renderDemoHistory();
  });
}
// After transfer, update history
function addDemoTransaction(txn) {
  const data = getDemoUserData();
  data.transactions.unshift(txn);
  setDemoUserData(data);
  renderDemoDashboard();
  renderDemoHistory();
}

// Patch transfer to use per-user data
function initiateTransfer() {
  const from = document.getElementById('fromAcc')?.value;
  const to = document.getElementById('toAcc')?.value.trim();
  const ifsc = document.getElementById('ifscCode')?.value.trim();
  const amt = document.getElementById('txnAmt')?.value;
  const remark = document.getElementById('txnRemark')?.value.trim();
  const pin = document.getElementById('txnPin')?.value;
  if (!to || !ifsc || !amt || !pin) { showToast('Please fill all required fields', 'error'); return; }
  if (to.length < 10) { showToast('Account number must be 10 digits', 'error'); return; }
  if (parseFloat(amt) <= 0) { showToast('Enter a valid amount', 'error'); return; }
  if (pin.length !== 4) { showToast('PIN must be 4 digits', 'error'); return; }
  // Directly process transfer
  const txn = {
    ref: 'NOVA' + Math.random().toString(36).substring(2, 8).toUpperCase(),
    remark: remark,
    date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    type: 'Debit',
    amount: amt
  };
  updateDemoBalance(-parseFloat(amt));
  addDemoTransaction(txn);
  showToast(`₹${amt} transferred! Ref: ${txn.ref}`, 'success');
  clearTransferForm();
}

// ===== CONTACT =====
function submitContact() {
  showToast('Message sent! We will reply within 24 hours.', 'success');
  document.querySelectorAll('#contact .fi, .contact-sec .fi').forEach(i => i.value = '');
}

// ===== COUNTER ANIMATION on hero =====
function animateCounter(el, target, prefix = '', suffix = '') {
  if (!el) return;
  let start = 0;
  const duration = 2000;
  let startTime = null;
  const step = (ts) => {
    if (!startTime) startTime = ts;
    const progress = Math.min((ts - startTime) / duration, 1);
    const val = Math.floor(progress * target);
    el.textContent = prefix + val.toLocaleString() + suffix;
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const heroStats = document.querySelector('.hero-stats');
if (heroStats) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        animateCounter(document.getElementById('s1'), 2400000, '₹', '+');
        animateCounter(document.getElementById('s2'), 18000, '', 'K+');
        if (document.getElementById('s3')) document.getElementById('s3').textContent = '99.9%';
        io.disconnect();
      }
    });
  }, { threshold: 0.5 });
  io.observe(heroStats);
}

// ===== SCROLL REVEAL =====
const scrollObserver = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.style.opacity = '1';
      e.target.style.transform = 'translateY(0)';
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.svc-card, .step-card, .img-svc-card, .adm-stat-card').forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(18px)';
  el.style.transition = 'opacity .5s ease, transform .5s ease';
  scrollObserver.observe(el);
});

// ===== KEYBOARD ESC to close modal =====
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeOtp();
});

// ===== DYNAMIC FROM ACCOUNT POPULATION FOR TRANSFER PAGE =====
document.addEventListener('DOMContentLoaded', () => {
  if (window.location.pathname.includes('transfer.html')) {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const fromAccSelect = document.getElementById('fromAcc');
    const balElem = document.getElementById('availableBalance');
    const infoElem = document.getElementById('fromAccInfo');
    // Only show the user's single account (demo mode)
    if (user && user.accountNumber) {
      fromAccSelect.innerHTML = '';
      const opt = document.createElement('option');
      opt.value = user.accountNumber;
      opt.setAttribute('data-balance', '100000'); // Demo: fixed balance
      opt.setAttribute('data-type', 'Savings'); // Demo: fixed type
      opt.textContent = `Savings — ACC ${user.accountNumber} (₹1,00,000)`;
      fromAccSelect.appendChild(opt);
      if (balElem) balElem.textContent = '₹1,00,000';
      if (infoElem) infoElem.textContent = `Savings — ACC ${user.accountNumber}`;
    } else {
      // fallback to API for real backend
      const token = localStorage.getItem('token');
      fetch('/api/accounts/my', {
        headers: { 'Authorization': 'Bearer ' + (token || '') }
      })
        .then(r => r.json())
        .then(data => {
          if (data.success && data.accounts && data.accounts.length > 0) {
            fromAccSelect.innerHTML = '';
            data.accounts.forEach((acc, idx) => {
              const opt = document.createElement('option');
              opt.value = acc.account_number;
              opt.setAttribute('data-balance', acc.balance);
              opt.setAttribute('data-type', acc.account_type);
              opt.textContent = `${acc.account_type} — ACC ${acc.account_number} (₹${acc.balance.toLocaleString('en-IN')})`;
              fromAccSelect.appendChild(opt);
            });
            // Set initial display
            const setDisplay = () => {
              const sel = fromAccSelect.options[fromAccSelect.selectedIndex];
              if (!sel) return;
              const bal = sel.getAttribute('data-balance');
              const type = sel.getAttribute('data-type');
              const accNo = sel.value;
              if (balElem) balElem.textContent = `₹${parseFloat(bal).toLocaleString('en-IN')}`;
              if (infoElem) infoElem.textContent = `${type} — ACC ${accNo}`;
            };
            fromAccSelect.addEventListener('change', setDisplay);
            setDisplay();
          }
        });
    }
  }
});
