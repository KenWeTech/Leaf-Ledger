document.addEventListener("DOMContentLoaded", () => {
  const sessionId = new URLSearchParams(window.location.search).get("id");
  const form = document.getElementById("editSessionForm");
  const inventorySelect = document.getElementById("inventory_id");
  const updateUnit=sessionUnitControls(form,inventorySelect);
  inventorySelect.addEventListener("change",()=>{form.amount_used.value="";form.elements.amount_used_grams.value="";updateUnit();});
  const messageArea = document.getElementById("message-area");

  function displayMessage(text, type = "success") {
    if (!messageArea) return;
    messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${escapeHtml(text)}</div>`;
    setTimeout(() => { messageArea.innerHTML = ""; }, 5000);
  }

  async function loadInventory(selectedId = null) {
    try {
      const res = await fetch("/api/inventory");
      if (!res.ok) throw new Error("Failed to load inventory");
      const inventory = await res.json();
      inventorySelect.innerHTML = '<option value="">Select from stash</option>';
      inventory.forEach(item => {
        const option = document.createElement("option");
        option.value = item.id;
        option.dataset.unit=item.unit;
        option.textContent = `${item.strain_name} (#${item.id}, ${item.current_quantity} ${unitLabel(item.unit,item.current_quantity)} available)`;
        if (item.id === selectedId) option.selected = true;
        inventorySelect.appendChild(option);
      });
    } catch (err) {
      console.error("Error loading stash:", err);
      inventorySelect.innerHTML = '<option value="">Unable to load stash</option>';
    }
  }

  async function loadSessionData() {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      if (!res.ok) throw new Error("Failed to load session");
      const session = await res.json();

      await loadInventory(session.inventory_id);
      updateUnit();

      form.date_time.value = session.date_time ? new Date(new Date(session.date_time).getTime() - new Date(session.date_time).getTimezoneOffset()*60000).toISOString().slice(0,23) : "";
      form.amount_used.value = session.amount_used ?? "";
      form.method.value = (session.method || "").toLowerCase().replace(/^./,c=>c.toUpperCase());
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
    if(data.date_time) data.date_time = new Date(data.date_time).toISOString();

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
