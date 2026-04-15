// ===== CARDS PAGE LOGIC =====
document.addEventListener('DOMContentLoaded', function () {
    if (window.location.pathname.includes('dashboard.html')) {
        // Show cards section logic here if needed
    }
    if (window.location.pathname.includes('cards.html')) {
        const token = localStorage.getItem('token');
        const accSelect = document.getElementById('cardAccountSelect');
        const typeSelect = document.getElementById('cardType');
        const holderInput = document.getElementById('cardHolder');
        const form = document.getElementById('cardForm');
        const msgDiv = document.getElementById('cardMsg');
        const cardsList = document.getElementById('myCardsList');

        // Populate accounts
        fetch('/api/accounts/my', { headers: { 'Authorization': 'Bearer ' + (token || '') } })
            .then(r => r.json()).then(data => {
                if (data.success && data.accounts && data.accounts.length > 0) {
                    accSelect.innerHTML = data.accounts.map(a => `<option value="${a.id}">${a.account_number} (${a.account_type})</option>`).join('');
                    if (data.accounts.length === 1) {
                        accSelect.selectedIndex = 0;
                        accSelect.disabled = true;
                    }
                }
            });

        // Autofill card holder name
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user && user.name) holderInput.value = user.name;

        // Handle card form submit
        form.addEventListener('submit', function () {
            msgDiv.textContent = '';
            const account_id = accSelect.value;
            const card_type = typeSelect.value;
            const card_holder = holderInput.value.trim();
            if (!account_id || !card_type || !card_holder) {
                msgDiv.textContent = 'Please fill all fields';
                return;
            }
            fetch('/api/cards/apply', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (token || '') },
                body: JSON.stringify({ account_id, card_type, card_holder })
            })
                .then(r => r.json())
                .then(data => {
                    if (data.success) {
                        msgDiv.textContent = 'Card application submitted!';
                        form.reset();
                        loadMyCards();
                    } else {
                        msgDiv.textContent = data.message || 'Card application failed';
                    }
                });
        });

        // Load user's cards
        function loadMyCards() {
            cardsList.innerHTML = '<em>Loading...</em>';
            fetch('/api/cards/my', { headers: { 'Authorization': 'Bearer ' + (token || '') } })
                .then(r => r.json())
                .then(data => {
                    if (data.success && data.cards && data.cards.length > 0) {
                        cardsList.innerHTML = data.cards.map(card => `
                            <div class='card-visual'>
                                <div class='card-brand'>NovaPay</div>
                                <div class='card-number'>${card.card_number.replace(/(\d{4})(?=\d)/g, '$1 ')} </div>
                                <div class='card-details'>
                                    <span>${card.account_number}</span>
                                    <span>${card.card_type.toUpperCase()}</span>
                                </div>
                                <div class='card-holder'>${card.card_holder || ''}</div>
                                <div class='card-expiry'>${card.expiry_date ? card.expiry_date.slice(2, 7).replace('-', '/') : ''}</div>
                            </div>
                        `).join('');
                    } else {
                        cardsList.innerHTML = '<em>No cards found.</em>';
                    }
                });
        }
        loadMyCards();
    }
});
