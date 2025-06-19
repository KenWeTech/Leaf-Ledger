document.addEventListener("DOMContentLoaded", () => {
  const sessionId = new URLSearchParams(window.location.search).get("id");
  const form = document.getElementById("editSessionForm");
  const messageArea = document.getElementById("message-area");
  const inventorySelect = document.getElementById("inventory_id");

  function displayMessage(text, type = "success") {
    if (!messageArea) return;
    messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${text}</div>`;
    setTimeout(() => { messageArea.innerHTML = ""; }, 5000);
  }

  async function loadInventory(selectedId = null) {
    try {
      const res = await fetch("/api/inventory");
      if (!res.ok) throw new Error("Failed to load inventory");
      const inventory = await res.json();
      inventorySelect.innerHTML = '<option value="">Select from inventory</option>';
      inventory.forEach(item => {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = item.strain_name || `Item #${item.id}`;
        if (item.id === selectedId) option.selected = true;
        inventorySelect.appendChild(option);
      });
    } catch (err) {
      console.error("Error loading inventory:", err);
      inventorySelect.innerHTML = '<option value="">Unable to load inventory</option>';
    }
  }

  async function loadSessionData() {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      if (!res.ok) throw new Error("Failed to load session");
      const session = await res.json();

      await loadInventory(session.inventory_id);

      form.date_time.value = session.date_time ? new Date(session.date_time).toISOString().slice(0, 16) : "";
      form.amount_used.value = session.amount_used ?? "";
      form.method.value = session.method ?? "";
      form.effects.value = session.effects ?? "";
      form.duration_minutes.value = session.duration_minutes ?? "";
      form.notes.value = session.notes ?? "";
    } catch (err) {
      console.error("Error loading session:", err);
      displayMessage("Error loading session data.", "error");
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    if (data.effects) {
      data.effects = data.effects.split(",").map(t => t.trim()).filter(Boolean).join(",");
    }

    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to update session");
      }

      displayMessage("Session updated successfully.");
	  setTimeout(() => {
        window.location.href = "/sessions.html";
      }, 1000);
    } catch (err) {
      console.error("Error updating session:", err);
      displayMessage(`Error: ${err.message}`, "error");
    }
  });

  if (sessionId) {
    loadSessionData();
  } else {
    displayMessage("No session ID provided.", "error");
  }
});
