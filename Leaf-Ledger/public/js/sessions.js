document.addEventListener("DOMContentLoaded", () => {
  const sessionsTableBody = document.querySelector("#sessionsTable tbody");
  const filterForm = document.getElementById("filterSortSessionsForm");
  const clearFiltersButton = document.getElementById("clearSessionsFiltersButton");
  const noSessionsMessage = document.getElementById("noSessionsMessage");
  const messageArea = document.getElementById("message-area");

  function displayMessage(text, type = "success") {
    if (!messageArea) return;
    messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${text}</div>`;
    setTimeout(() => { messageArea.innerHTML = ""; }, 5000);
  }

  async function fetchSessions(filters = {}) {
    if (!sessionsTableBody) return;
    try {
      if (filters.effects) {
        filters.effects = filters.effects.split(",").map(t => t.trim()).filter(Boolean).join(",");
      }

      const queryParams = new URLSearchParams(filters).toString();
      const response = await fetch(`/api/sessions?${queryParams}`);
      if (!response.ok) throw new Error("Failed to fetch sessions");

      const data = await response.json();

      if (data.length === 0) {
        noSessionsMessage.style.display = "block";
        sessionsTableBody.innerHTML = "";
      } else {
        noSessionsMessage.style.display = "none";
        renderSessionsTable(data);
      }
    } catch (error) {
      console.error("Error fetching sessions:", error);
      displayMessage(`Error fetching sessions: ${error.message}`, "error");
      noSessionsMessage.style.display = "block";
      noSessionsMessage.textContent = "Error loading sessions.";
    }
  }

  function renderSessionsTable(sessions) {
    sessionsTableBody.innerHTML = "";
    sessions.forEach(session => {
      const row = document.createElement("tr");
		row.innerHTML = `
		  <td><a href="/view-session.html?id=${session.id}">${new Date(session.date_time).toLocaleString()}</a></td>
		  <td>${session.strain_name || "N/A"}</td>
		  <td>${session.amount_used != null ? session.amount_used : "N/A"}</td>
		  <td>${session.unit || "N/A"}</td>
		  <td>${session.method || "N/A"}</td>
		  <td>
			<a href="/edit-session.html?id=${session.id}" class="button-link edit">Edit</a>
			<button class="button-link delete" data-id="${session.id}">Delete</button>
		  </td>
		`;
      sessionsTableBody.appendChild(row);
    });

    document.querySelectorAll(".button-link.delete").forEach(button => {
      button.addEventListener("click", async (e) => {
        const id = e.target.dataset.id;
        if (confirm("Are you sure you want to delete this session?")) {
          await deleteSession(id);
        }
      });
    });
  }

  async function deleteSession(id) {
    try {
      const response = await fetch(`/api/sessions/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to delete session");
      }
      displayMessage("Session deleted successfully.");
      fetchSessions(getFilterValues());
    } catch (error) {
      console.error("Error deleting session:", error);
      displayMessage(`Error deleting session: ${error.message}`, "error");
    }
  }

  function getFilterValues() {
    const formData = new FormData(filterForm);
    const filters = {};
    formData.forEach((value, key) => {
      if (value) filters[key] = value;
    });
    const sortBy = filterForm.querySelector("#filterSortBySession")?.value;
    if (sortBy) filters.sort_by = sortBy;
    return filters;
  }

  filterForm.addEventListener("submit", e => {
    e.preventDefault();
    fetchSessions(getFilterValues());
  });

  clearFiltersButton.addEventListener("click", () => {
    filterForm.reset();
    fetchSessions();
  });

  const toggle = document.getElementById("toggleFilter");
  const form = document.getElementById("filterSortSessionsForm");

  if (toggle && form) {
    toggle.addEventListener("click", () => {
      const isVisible = form.style.display === "block";
      form.style.display = isVisible ? "none" : "block";
      toggle.textContent = (isVisible ? "▶" : "▼") + " Filter & Sort Inventory";
    });
  }
  
  fetchSessions();
});
