fetch('/api/favorites')
	.then(res => res.json())
	.then(strains => {
		const container = document.getElementById('favorites-container');
		container.innerHTML = '';

		
		if (!strains.length) {
			container.innerHTML = '<p>No favorite strains found.</p>';
			return;
		}

		strains.forEach(strain => {
			  const card = document.createElement('div');
			  card.className = 'strain-card';

			  const effectsHTML = (strain.effects || '')
				.split(',')
				.map(e => e.trim())
				.filter(Boolean)
				.map((e, i) => `<span class="tag tag-${i % 5}">${e}</span>`)
				.join(' ') || '<span class="tag tag-0">None</span>';
			card.innerHTML = `
				<h2>${strain.name}</h2>
				<p><strong>Type:</strong> ${strain.type}</p>
				<p><strong>THC:</strong> ${strain.thc_percent}% | <strong>CBD:</strong> ${strain.cbd_percent}%</p>
				<p><strong>Storage:</strong> ${strain.storage_location || 'Unknown'}</p>
				<p><strong>Inventory Total:</strong> ${strain.total_current_quantity ?? 0}g</p>
				<p><strong>Effects:</strong> ${effectsHTML}</p>

			`;
			container.appendChild(card);
		});
	})
	.catch(err => {
		console.error('Error loading favorites:', err);
		document.getElementById('favorites-container').innerHTML = '<p class="alert-error">Failed to load favorites.</p>';
	});
