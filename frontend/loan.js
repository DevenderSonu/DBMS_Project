// ===== LOAN PAGE LOGIC =====
document.addEventListener('DOMContentLoaded', function () {
    if (window.location.pathname.includes('loan.html')) {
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
                    // If only one account, auto-select and make read-only
                    if (data.accounts.length === 1) {
                        accSelect.selectedIndex = 0;
                        accSelect.disabled = true;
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
