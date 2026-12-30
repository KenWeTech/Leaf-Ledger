  document.addEventListener("DOMContentLoaded", async () => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const messageArea = document.getElementById("message-area");
    const detailsDiv = document.getElementById("strainDetails");

    function displayMessage(msg, type = "success") {
      messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${escapeHtml(msg)}</div>`;
      setTimeout(() => messageArea.innerHTML = "", 5000);
    }

    if (!id) {
      displayMessage("No strain ID provided.", "error");
      return;
    }

    try {
      const res = await fetch(`/api/strains/${id}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to fetch strain.");
      }
      const strain = await res.json();

      const sessionRes = await fetch(`/api/sessions?strain_id=${id}`);
      if (!sessionRes.ok) {
        const err = await sessionRes.json();
        throw new Error(err.error || "Failed to fetch sessions.");
      }
      const sessions = await sessionRes.json();

      const effectSet = new Set();
      sessions.forEach(session => {
        if (typeof session.effects === "string") {
          session.effects.split(",").forEach(effect => {
            const trimmed = effect.trim();
            if (trimmed) effectSet.add(trimmed);
          });
        }
      });
      const uniqueEffects = Array.from(effectSet)
	    .map((effect, i) => `<span class="tag tag-${i % 5}">${escapeHtml(effect) }</span>`)
	    .join(" ") || '<span class="tag tag-0">None</span>';

      detailsDiv.innerHTML = `
        <div class="strain-card">
          <h2>${escapeHtml(strain.name || "Unnamed Strain")}</h2>
          <p><strong>Type:</strong> ${escapeHtml(strain.type || "Unknown")}</p>
          <p><strong>THC %:</strong> ${strain.thc_percent !== null ? escapeHtml(strain.thc_percent) : "0.0"}%</p>
          <p><strong>CBD %:</strong> ${strain.cbd_percent !== null ? escapeHtml(strain.cbd_percent) : "0.0"}%</p>
          <p><strong>Effects:</strong> ${uniqueEffects}</p>
          <p><strong>Storage Location:</strong> ${escapeHtml(strain.storage_location || "N/A")}</p>
          <p><strong>Favorite:</strong> ${strain.favorite ? ledgerIcon('heart', 'favorite-icon') + ' Yes' : 'No'}</p>
          <p><strong>Brand:</strong> ${escapeHtml(strain.brand || "N/A")}</p>
          <p><strong>Total Quantity:</strong> ${escapeHtml(formatQuantities(strain.quantities))}</p>
          <p><strong>Remaining Value:</strong> ${escapeHtml(formatValue(strain))}</p>
        </div>
      `;
    } catch (err) {
      console.error("Error fetching strain:", err);
      displayMessage(`Error: ${err.message}`, "error");
    }
  });