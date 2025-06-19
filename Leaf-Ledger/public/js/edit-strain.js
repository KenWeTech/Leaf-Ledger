// public/js/edit-strains.js
document.addEventListener("DOMContentLoaded", () => {
  const strainId = new URLSearchParams(window.location.search).get("id");
  const form = document.getElementById("editStrainForm");
  const messageArea = document.getElementById("message-area");

  function displayMessage(text, type = "success") {
    if (!messageArea) return;
    messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${text}</div>`;
    setTimeout(() => {
      messageArea.innerHTML = "";
    }, 5000);
  }

  async function loadStrainData() {
    try {
      const res = await fetch(`/api/strains/${strainId}`);
      if (!res.ok) throw new Error("Failed to load strain data");
      const strain = await res.json();

      form.strain_id.value = strain.id;
      form.name.value = strain.name || "";
      form.type.value = strain.type || "Indica";
      form.thc_percent.value = strain.thc_percent ?? "";
      form.cbd_percent.value = strain.cbd_percent ?? "";
      form.brand.value = strain.brand || "";
      form.batch_number.value = strain.batch_number || "";
      form.source.value = strain.source || "";
      form.purchase_date.value = strain.purchase_date || "";
      form.price_per_unit.value = strain.price_per_unit ?? "";
      form.storage_location.value = strain.storage_location || "";
      form.favorite.checked = strain.favorite === 1 || strain.favorite === true;
    } catch (err) {
      console.error("Error loading strain:", err);
      displayMessage("Error loading strain data.", "error");
    }
  }

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    data.favorite = form.favorite.checked ? 1 : 0;

    try {
      const res = await fetch(`/api/strains/${strainId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to update strain");
      }

      displayMessage("Strain updated successfully.");
      setTimeout(() => {
        window.location.href = "/strains.html";
      }, 1500);
    } catch (err) {
      console.error("Error updating strain:", err);
      displayMessage(`Error: ${err.message}`, "error");
    }
  });

  if (strainId) {
    loadStrainData();
  } else {
    displayMessage("No strain ID provided.", "error");
    if (form) form.style.display = "none";
  }
});
