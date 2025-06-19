// public/js/strains.js
document.addEventListener('DOMContentLoaded', () => {
    const strainsTableBody = document.querySelector('#strainsTable tbody');
    const noStrainsMessage = document.getElementById('noStrainsMessage');
    const filterSortForm = document.getElementById('filterSortForm');
    const clearFiltersButton = document.getElementById('clearFiltersButton');
    const messageArea = document.getElementById('message-area');

    function displayMessage(text, type = 'success') {
        messageArea.innerHTML = `<div class="alert ${type === 'error' ? 'alert-error' : 'alert-success'}">${text}</div>`;
        setTimeout(() => messageArea.innerHTML = '', 5000);
    }

    const params = new URLSearchParams(window.location.search);
    const redirectedMessage = params.get('message');
    const redirectedMessageType = params.get('messageType');
    if (redirectedMessage) {
        displayMessage(decodeURIComponent(redirectedMessage), redirectedMessageType || 'success');
        window.history.replaceState({}, document.title, "/strains.html");
    }


    async function fetchAndDisplayStrains(queryParams = '') {
        try {
            const response = await fetch(`/api/strains${queryParams}`);
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }
            const strains = await response.json();
            renderStrains(strains);
        } catch (error) {
            console.error('Error fetching strains:', error);
            displayMessage(`Error fetching strains: ${error.message}`, 'error');
            strainsTableBody.innerHTML = '';
            noStrainsMessage.textContent = `Error loading strains. ${error.message}`;
            noStrainsMessage.style.display = 'block';
        }
    }

    function renderStrains(strains) {
        strainsTableBody.innerHTML = '';
        if (strains.length === 0) {
            noStrainsMessage.textContent = 'No strains found matching your criteria, or no strains added yet.';
            noStrainsMessage.style.display = 'block';
            return;
        }
        noStrainsMessage.style.display = 'none';

        strains.forEach(strain => {
            const row = strainsTableBody.insertRow();
            row.innerHTML = `
                <td><a href="/view-strain.html?id=${strain.id}">${strain.name || 'N/A'}</a></td>
                <td>${strain.type || 'N/A'}</td>
                <td>${strain.thc_percent !== null ? strain.thc_percent.toFixed(1) : '0.0'}%</td>
                <td>${strain.cbd_percent !== null ? strain.cbd_percent.toFixed(1) : '0.0'}%</td>
                <td>${strain.storage_location || 'N/A'}</td>
                <td>${strain.favorite ? '❤️ Yes' : 'No'}</td>
                <td>${(strain.total_current_quantity || 0).toFixed(2)}</td>
                <td>
                    <a href="/edit-strain.html?id=${strain.id}" class="button-link edit">Edit</a>
                    <button class="delete" data-id="${strain.id}">Delete</button>
                </td>
            `;
            const deleteButton = row.querySelector('.delete');
            deleteButton.addEventListener('click', async () => {
                if (confirm(`Are you sure you want to delete strain "${strain.name}"? This action cannot be undone.`)) {
                    try {
                        const deleteResponse = await fetch(`/api/strains/${strain.id}`, { method: 'DELETE' });
                        const result = await deleteResponse.json();
                        if (!deleteResponse.ok) {
                            throw new Error(result.error || 'Failed to delete strain.');
                        }
                        displayMessage(result.message || 'Strain deleted successfully!');
                        fetchAndDisplayStrains(getCurrentFilters());
                    } catch (error) {
                        console.error('Error deleting strain:', error);
                        displayMessage(`Error deleting strain: ${error.message}`, 'error');
                    }
                }
            });
        });
    }

    function getCurrentFilters() {
        const formData = new FormData(filterSortForm);
        const params = new URLSearchParams();
        for (const [key, value] of formData.entries()) {
            if (value) {
                params.append(key, value);
            }
        }
        return `?${params.toString()}`;
    }

    if (filterSortForm) {
        filterSortForm.addEventListener('submit', (event) => {
            event.preventDefault();
            fetchAndDisplayStrains(getCurrentFilters());
        });
    }

    if (clearFiltersButton) {
        clearFiltersButton.addEventListener('click', () => {
            filterSortForm.reset();
            fetchAndDisplayStrains();
        });
    }

  const toggle = document.getElementById("toggleFilter");
  const form = document.getElementById("filterSortForm");

  if (toggle && form) {
    toggle.addEventListener("click", () => {
      const isVisible = form.style.display === "block";
      form.style.display = isVisible ? "none" : "block";
      toggle.textContent = (isVisible ? "▶" : "▼") + " Filter & Sort Strains";
    });
  }

    fetchAndDisplayStrains();
});