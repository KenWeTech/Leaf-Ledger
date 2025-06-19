  document.addEventListener("DOMContentLoaded", async () => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const messageArea = document.getElementById("message-area");
    const detailsDiv = document.getElementById("strainDetails");

    function displayMessage(msg, type = "success") {
      messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${msg}</div>`;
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
	    .map((effect, i) => `<span class="tag tag-${i % 5}">${effect}</span>`)
	    .join(" ") || '<span class="tag tag-0">None</span>';

      const totalPrice = (strain.total_current_quantity || 0) * (strain.price_per_unit || 0);

      detailsDiv.innerHTML = `
        <div class="strain-card">
          <h2>${strain.name || "Unnamed Strain"}</h2>
          <p><strong>Type:</strong> ${strain.type || "N/A"}</p>
          <p><strong>THC %:</strong> ${strain.thc_percent !== null ? strain.thc_percent.toFixed(1) : "0.0"}%</p>
          <p><strong>CBD %:</strong> ${strain.cbd_percent !== null ? strain.cbd_percent.toFixed(1) : "0.0"}%</p>
          <p><strong>Effects:</strong> ${uniqueEffects}</p>
          <p><strong>Storage Location:</strong> ${strain.storage_location || "N/A"}</p>
          <p><strong>Favorite:</strong> ${strain.favorite ? "❤️ Yes" : "No"}</p>
          <p><strong>Brand:</strong> ${strain.brand || "N/A"}</p>
          <p><strong>Total Quantity:</strong> ${(strain.total_current_quantity || 0).toFixed(2)}g</p>
          <p><strong>Price per Unit:</strong> $${(strain.price_per_unit || 0).toFixed(2)}</p>
          <p><strong>Total Value:</strong> $${totalPrice.toFixed(2)}</p>
        </div>
      `;
    } catch (err) {
      console.error("Error fetching strain:", err);
      displayMessage(`Error: ${err.message}`, "error");
    }
  });