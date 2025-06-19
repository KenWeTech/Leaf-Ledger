document.addEventListener('DOMContentLoaded', () => {
	const params = new URLSearchParams(window.location.search);
	const message = params.get('message');
	const messageType = params.get('messageType');
	const messageArea = document.getElementById('message-area');

	if (message && messageArea) {
		const alertDiv = document.createElement('div');
		alertDiv.className = `alert ${messageType === 'error' ? 'alert-error' : 'alert-success'}`;
		alertDiv.textContent = decodeURIComponent(message);
		messageArea.appendChild(alertDiv);
		window.history.replaceState({}, document.title, window.location.pathname);
	}
});

fetch('/api/dashboard-summary')
	.then(res => res.json())
	.then(data => {
		document.getElementById('total-strains').textContent = data.strains ?? 0;
		document.getElementById('total-inventory').textContent = data.inventory ?? 0;
		document.getElementById('total-sessions').textContent = data.sessions ?? 0;
		document.getElementById('quantity-subtotal').textContent = data.quantitySubtotal ?? 0;
		document.getElementById('low-stock').textContent = data.lowStock ?? 0;
		document.getElementById('inventory-subtotal').textContent = (data.inventorySubtotal ?? 0).toFixed(2);
	})
	.catch(err => {
		console.error('Failed to load dashboard summary:', err);
		document.getElementById('dashboard-summary').innerHTML += '<li class="alert-error">Error loading dashboard.</li>';
	});