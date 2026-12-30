document.addEventListener('DOMContentLoaded', () => {
	const importForm = document.getElementById('db-import-form');
	const fileInput = document.getElementById('db-file-input');
	const exportButton = document.getElementById('db-export-button');
	const messageArea = document.getElementById('message-area');
	const toggleIcon = document.getElementById('db-management-toggle');
	const managementPanel = document.getElementById('db-management-panel');

    function setSettings(open) {
        managementPanel.style.display = open ? 'block' : 'none';
        toggleIcon.setAttribute('aria-expanded', String(open));
        if (open) requestAnimationFrame(() => managementPanel.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
    }
    toggleIcon.addEventListener('click', () => setSettings(toggleIcon.getAttribute('aria-expanded') !== 'true'));
    if (location.hash === '#settings') setSettings(true);
    fetch('/version').then(r=>r.ok?r.json():null).then(data=>{if(data)document.getElementById('settings-version').textContent='Leaf Ledger · v'+data.version;}).catch(()=>{});

	exportButton.addEventListener('click', () => {
		window.location.href = '/api/database/export';
	});

	importForm.addEventListener('submit', async (e) => {
		e.preventDefault();

		if (!fileInput.files || fileInput.files.length === 0) {
			await ledgerAlert('Please select a database file to import.');
			return;
		}
        if (!await ledgerConfirm('DANGER: Are you absolutely sure you want to overwrite the current database? A recovery backup will be saved.')) {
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
				messageArea.innerHTML = `<div class="message success">${escapeHtml(result.message)}</div>`;
				fileInput.value=''; setTimeout(()=>location.reload(),1000);
			} else {
				throw new Error(result.error || 'An unknown error occurred.');
			}
		} catch (error) {
			console.error('Import failed:', error);
			messageArea.innerHTML = `<div class="message error">Import failed: ${escapeHtml(error.message)}</div>`;
			await ledgerAlert(`Import failed: ${error.message}`);
		}
	});
});