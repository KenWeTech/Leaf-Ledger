document.addEventListener("DOMContentLoaded", () => {
  const inventoryTableBody = document.querySelector("#inventoryTable tbody");
  const filterForm = document.getElementById("filterSortInventoryForm");
  const clearFiltersButton = document.getElementById("clearInventoryFiltersButton");
  const noInventoryMessage = document.getElementById("noInventoryMessage");
  const messageArea = document.getElementById("message-area");
  const addInventoryForm = document.getElementById("addInventoryForm");
  const editInventoryForm = document.getElementById("editInventoryForm");
  const strainSelect = document.getElementById("strain_id");

  function displayMessage(text, type = "success") {
    if (!messageArea) return;
    messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${text}</div>`;
    setTimeout(() => {
      if (messageArea) messageArea.innerHTML = "";
    }, 5000);
  }

  async function fetchInventoryData(filters = {}) {
    if (!inventoryTableBody) return;

    try {
      const queryParams = new URLSearchParams(filters).toString();
      const response = await fetch(`/api/inventory?${queryParams}`);
      if (!response.ok) throw new Error("Failed to fetch inventory data");
      const data = await response.json();

      if (data.length === 0) {
        noInventoryMessage.style.display = "block";
        inventoryTableBody.innerHTML = "";
      } else {
        noInventoryMessage.style.display = "none";
        renderInventoryTable(data);
      }
    } catch (error) {
      console.error("Error fetching inventory data:", error);
      displayMessage(`Error fetching inventory: ${error.message}`, "error");
      if (inventoryTableBody) inventoryTableBody.innerHTML = "";
      if (noInventoryMessage) {
        noInventoryMessage.textContent = `Error loading inventory. ${error.message}`;
        noInventoryMessage.style.display = "block";
      }
    }
  }

  function renderInventoryTable(items) {
    inventoryTableBody.innerHTML = "";
    items.forEach((item) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${item.strain_name}</td>
        <td>${item.original_quantity}</td>
        <td>${item.current_quantity}</td>
        <td>${item.unit}</td>
        <td>${item.low_stock_threshold !== null ? item.low_stock_threshold : ""}</td>
        <td>${new Date(item.last_updated).toLocaleString()}</td>
        <td>
          <a href="/edit-inventory.html?id=${item.id}" class="button-link edit">Edit</a>
          <button class="button-link delete" data-id="${item.id}">Delete</button>
        </td>
      `;
      inventoryTableBody.appendChild(row);
    });

    document.querySelectorAll(".button-link.delete").forEach((button) => {
      button.addEventListener("click", async (e) => {
        const itemId = e.target.dataset.id;
        if (confirm("Are you sure you want to delete this item?")) {
          await deleteInventoryItem(itemId);
        }
      });
    });
  }

  async function deleteInventoryItem(id) {
    try {
      const response = await fetch(`/api/inventory/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to delete item.");
      }
      displayMessage("Inventory item deleted successfully.");
      fetchInventoryData(getFilterValues());
    } catch (error) {
      console.error("Error deleting inventory item:", error);
      displayMessage(`Error deleting item: ${error.message}`, "error");
    }
  }

  function getFilterValues() {
    if (!filterForm) return {};
    const formData = new FormData(filterForm);
    const filters = {};
    formData.forEach((value, key) => {
      if (value) filters[key] = value;
    });
    const sortBy = filterForm.querySelector("#filterSortBy")?.value;
    if (sortBy) filters.sort_by = sortBy;
    return filters;
  }

  if (filterForm) {
    filterForm.addEventListener("submit", (e) => {
      e.preventDefault();
      fetchInventoryData(getFilterValues());
    });
  }

  if (clearFiltersButton) {
    clearFiltersButton.addEventListener("click", () => {
      filterForm.reset();
      fetchInventoryData();
    });
  }

  if (inventoryTableBody) {
    fetchInventoryData();
  }

  async function loadStrains(selectedId = null) {
    if (!strainSelect) return;
    try {
      const res = await fetch("/api/strains");
      if (!res.ok) throw new Error("Failed to load strains");
      const strains = await res.json();
      strainSelect.innerHTML = '<option value="">Select a strain</option>';
      strains.forEach((strain) => {
        const option = document.createElement("option");
        option.value = strain.id;
        option.textContent = strain.name;
        if (selectedId && Number(strain.id) === Number(selectedId)) {
          option.selected = true;
        }
        strainSelect.appendChild(option);
      });
    } catch (error) {
      console.error("Error loading strains:", error);
      strainSelect.innerHTML = '<option value="">Error loading strains</option>';
    }
  }

	if (addInventoryForm) {
	  loadStrains();

	  addInventoryForm.addEventListener("submit", async (e) => {
		e.preventDefault();
		const formData = new FormData(addInventoryForm);
		const data = Object.fromEntries(formData.entries());

		if (!data.current_quantity) {
		  data.current_quantity = data.total_quantity;
		}

		data.original_quantity = data.total_quantity;

		const strainId = data.strain_id;
		const totalQty = parseFloat(data.total_quantity);
		const amountPaid = parseFloat(data.amount_paid);
		const newPricePerUnit = amountPaid / totalQty;

		try {
		  const strainRes = await fetch(`/api/strains/${strainId}`);
		  if (!strainRes.ok) throw new Error("Failed to fetch strain data");
		  const strain = await strainRes.json();

		  const oldPrice = parseFloat(strain.price_per_unit || 0);
		  const averagedPrice =
			oldPrice > 0 ? (oldPrice + newPricePerUnit) / 2 : newPricePerUnit;

		  const updateRes = await fetch(`/api/strains/${strainId}`, {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ ...strain, price_per_unit: averagedPrice }),
		  });

		  if (!updateRes.ok) throw new Error("Failed to update strain price");

		  const inventoryRes = await fetch("/api/inventory", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(data),
		  });

		  if (!inventoryRes.ok) {
			const errorData = await inventoryRes.json();
			throw new Error(errorData.message || "Failed to add inventory item");
		  }

		  displayMessage("Inventory item and price updated successfully!");
		  addInventoryForm.reset();
		} catch (error) {
		  console.error("Error adding inventory item:", error);
		  displayMessage(error.message, "error");
		}
	  });
	}

  if (editInventoryForm) {
    const params = new URLSearchParams(window.location.search);
    const inventoryId = params.get("id");

    async function loadInventoryItem(id) {
      try {
        const res = await fetch(`/api/inventory/${id}`);
        if (!res.ok) throw new Error("Failed to fetch inventory item");
        const item = await res.json();

        await loadStrains(item.strain_id);

        document.getElementById("inventory_id").value = item.id;
        document.getElementById("total_quantity").value = item.total_quantity;
        document.getElementById("current_quantity").value = item.current_quantity ?? "";
        document.getElementById("unit").value = item.unit;
        document.getElementById("low_stock_threshold").value = item.low_stock_threshold ?? "";
      } catch (error) {
        console.error("Error loading inventory item:", error);
        displayMessage(`Error loading inventory item: ${error.message}`, "error");
      }
    }

    if (inventoryId) {
      loadInventoryItem(inventoryId);
    }

	editInventoryForm.addEventListener("submit", async (e) => {
	  e.preventDefault();

	  const formData = new FormData(editInventoryForm);
	  const data = Object.fromEntries(formData.entries());

	  data.total_quantity = parseFloat(data.total_quantity);
	  data.current_quantity = parseFloat(data.current_quantity) || data.total_quantity;
	  data.original_quantity = data.total_quantity;
	  data.low_stock_threshold = data.low_stock_threshold ? parseFloat(data.low_stock_threshold) : null;

	  try {
		const response = await fetch(`/api/inventory/${data.id}`, {
		  method: "PUT",
		  headers: { "Content-Type": "application/json" },
		  body: JSON.stringify(data),
		});

		if (!response.ok) {
		  const errorData = await response.json();
		  throw new Error(errorData.message || "Failed to update inventory item");
		}

		displayMessage("Inventory item updated successfully!");
		setTimeout(() => {
		  window.location.href = "/inventory.html";
		}, 1000);
	  } catch (error) {
		console.error("Error updating inventory item:", error);
		displayMessage(error.message, "error");
	  }
	});
  }


  const toggle = document.getElementById("toggleFilter");
  const form = document.getElementById("filterSortInventoryForm");

  if (toggle && form) {
    toggle.addEventListener("click", () => {
      const isVisible = form.style.display === "block";
      form.style.display = isVisible ? "none" : "block";
      toggle.textContent = (isVisible ? "▶" : "▼") + " Filter & Sort Inventory";
    });
  }
});

