document.addEventListener("DOMContentLoaded", () => {
  const inventorySelect = document.getElementById("inventory_id");
  const addSessionForm = document.getElementById("addSessionForm");
  const messageArea = document.getElementById("message-area");

  function displayMessage(text, type = "success") {
    if (!messageArea) return;
    messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${text}</div>`;
    setTimeout(() => { messageArea.innerHTML = ""; }, 5000);
  }

  if (inventorySelect) {
    fetch("/api/inventory")
      .then(res => {
        if (!res.ok) throw new Error("Failed to load inventory");
        return res.json();
      })
      .then(inventoryItems => {
        inventorySelect.innerHTML = '<option value="">Select from inventory</option>';
        inventoryItems.forEach(item => {
          const option = document.createElement("option");
          option.value = item.id;
          option.textContent = `${item.strain_name} (${item.current_quantity}g available)` || `Item #${item.id}`;
          inventorySelect.appendChild(option);
        });
      })
      .catch(err => {
        console.error("Error loading inventory:", err);
        inventorySelect.innerHTML = '<option value="">Unable to load inventory</option>';
        const errorMsg = document.createElement("div");
        errorMsg.className = "alert-error";
        errorMsg.textContent = "Error loading inventory.";
        inventorySelect.parentNode.insertBefore(errorMsg, inventorySelect.nextSibling);
      });
  }

  if (addSessionForm) {
    addSessionForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const formData = new FormData(addSessionForm);
      const data = Object.fromEntries(formData.entries());

      if (data.effects) {
        data.effects = data.effects.split(",").map(t => t.trim()).filter(Boolean).join(",");
      }

      if (!data.inventory_id || !data.date_time || !data.amount_used || !data.method) {
        displayMessage("Please fill out all required fields.", "error");
        return;
      }

      try {
        const response = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Failed to log session");
        }

        displayMessage("Session logged successfully.");
        addSessionForm.reset();
		setTimeout(() => {
        window.location.href = "/sessions.html";
      }, 1000);
      } catch (error) {
        console.error("Error submitting session:", error);
        displayMessage(`Error: ${error.message}`, "error");
      }
    });
  }
});
