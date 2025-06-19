document.addEventListener('DOMContentLoaded', () => {
	const importForm = document.getElementById('db-import-form');
	const fileInput = document.getElementById('db-file-input');
	const exportButton = document.getElementById('db-export-button');
	const messageArea = document.getElementById('message-area');
	const toggleIcon = document.getElementById('db-management-toggle');
	const managementPanel = document.getElementById('db-management-panel');

	toggleIcon.addEventListener('click', () => {
		const isVisible = managementPanel.style.display === 'block';
		managementPanel.style.display = isVisible ? 'none' : 'block';
	});

	exportButton.addEventListener('click', () => {
		window.location.href = '/api/database/export';
	});

	importForm.addEventListener('submit', async (e) => {
		e.preventDefault();

		if (!fileInput.files || fileInput.files.length === 0) {
			alert('Please select a database file to import.');
			return;
		}
		
		const fileName = fileInput.files[0].name;
		if (fileName !== 'leaf-ledger-db.sqlite') {
			if (!confirm(`The selected file is named "${fileName}". For best results, it should be named "leaf-ledger-db.sqlite". Are you sure you want to proceed?`)) {
				return;
			}
		}

		if (!confirm('DANGER: Are you absolutely sure you want to overwrite the current database? This cannot be undone.')) {
			return;
		}

		const formData = new FormData();
		formData.append('db_import', fileInput.files[0]);

		try {
			const response = await fetch('/api/database/import', {
				method: 'POST',
				body: formData,
			});

			const result = await response.json();

			if (response.ok) {
				messageArea.innerHTML = `<div class="message success">${result.message} The server is restarting... Please refresh the page in a moment.</div>`;
				alert('Import successful! The server is restarting. Please refresh the page in a moment.');
			} else {
				throw new Error(result.error || 'An unknown error occurred.');
			}
		} catch (error) {
			console.error('Import failed:', error);
			messageArea.innerHTML = `<div class="message error">Import failed: ${error.message}</div>`;
			alert(`Import failed: ${error.message}`);
		}
	});
});