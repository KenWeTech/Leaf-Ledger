document.addEventListener('DOMContentLoaded', () => {
	const params = new URLSearchParams(window.location.search);
	const message = params.get('message');
	const messageType = params.get('messageType');
	const messageArea = document.getElementById('message-area');

	if (message && messageArea) {
		const alertDiv = document.createElement('div');
		alertDiv.className = `alert ${messageType === 'error' ? 'alert-error' : 'alert-success'}`;
		alertDiv.textContent = message;
		messageArea.appendChild(alertDiv);
		window.history.replaceState({}, document.title, window.location.pathname);
	}
});

fetch('/api/dashboard-summary')
	.then(res => {if(!res.ok)throw Error("Dashboard failed");return res.json();})
	.then(data => {
		document.getElementById('total-strains').textContent = data.strains ?? 0;
		document.getElementById('total-inventory').textContent = data.inventory ?? 0;
		document.getElementById('total-sessions').textContent = data.sessions ?? 0;
		document.getElementById('quantity-subtotal').textContent = formatQuantities(data.quantities);
		document.getElementById('low-stock').textContent = data.lowStock ?? 0;
		document.getElementById('inventory-subtotal').textContent = formatValue(data);
	})
	.catch(err => {
		console.error('Failed to load dashboard summary:', err);
		document.getElementById('dashboard-summary').innerHTML += '<li class="alert-error">Error loading dashboard.</li>';
	});