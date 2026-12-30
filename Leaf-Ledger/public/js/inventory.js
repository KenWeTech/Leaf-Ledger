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
    messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${escapeHtml(text)}</div>`;
    setTimeout(() => {
      if (messageArea) messageArea.innerHTML = "";
    }, 5000);
  }

  async function fetchInventoryData(filters = {}) {
    if (!inventoryTableBody) return;

    try {
      const queryParams = new URLSearchParams(filters).toString();
      const response = await fetch(`/api/inventory?${queryParams}`);
      if (!response.ok) throw new Error("Failed to fetch stash data");
      const data = await response.json();

      if (data.length === 0) {
        noInventoryMessage.textContent=filters.stock_status==='low_stock'?'Nothing to Releaf right now.':'No stash items match.';
        noInventoryMessage.style.display = "block";
        inventoryTableBody.innerHTML = "";
      } else {
        noInventoryMessage.style.display = "none";
        renderInventoryTable(data);
      }
    } catch (error) {
      console.error("Error fetching stash data:", error);
      displayMessage(`Error fetching stash: ${error.message}`, "error");
      if (inventoryTableBody) inventoryTableBody.innerHTML = "";
      if (noInventoryMessage) {
        noInventoryMessage.textContent = `Error loading stash. ${error.message}`;
        noInventoryMessage.style.display = "block";
      }
    }
  }

  function renderInventoryTable(items) {
    inventoryTableBody.innerHTML = "";
    items.forEach((item) => {
      const row = document.createElement("tr");
      if(item.needs_releaf)row.classList.add("low-stock-row");
      row.innerHTML = `
        <td>${escapeHtml(item.strain_name)}</td>
        <td>${escapeHtml(item.total_quantity)}</td>
        <td>${escapeHtml(item.current_quantity)}${item.needs_releaf?'<span class="low-stock-tag">Need To Releaf</span>':''}</td>
        <td>${escapeHtml(unitLabel(item.unit,1))}</td>
        <td>${item.amount_paid==null?"Unknown":"$"+escapeHtml(item.amount_paid)}</td>
        <td>${item.unpricedInventory?"Unknown":"$"+escapeHtml(item.inventoryValue)}</td>
        <td>${escapeHtml(item.low_stock_threshold !== null ? item.low_stock_threshold : "")}</td>
        <td>${new Date(item.last_updated).toLocaleString()}</td>
        <td class="row-actions">
          <a href="/edit-inventory.html?id=${escapeHtml(item.id)}" class="button-link edit">Edit</a>
          <button class="button-link delete" data-id="${escapeHtml(item.id)}">Delete</button>
        </td>
      `;
      inventoryTableBody.appendChild(row);
    });

    document.querySelectorAll(".button-link.delete").forEach((button) => {
      button.addEventListener("click", async (e) => {
        const itemId = e.target.dataset.id;
        if (await ledgerConfirm("Are you sure you want to delete this item?")) {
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
      displayMessage("Stash item deleted successfully.");
      fetchInventoryData(getFilterValues());
    } catch (error) {
      console.error("Error deleting stash item:", error);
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
    const query=new URLSearchParams(location.search);
    for(const key of ['strain_name','stock_status','unit','sort_by']){const field=filterForm.elements[key];if(query.has(key)&&field)field.value=query.get(key);}
    fetchInventoryData(getFilterValues());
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

  const quantityForm=addInventoryForm||editInventoryForm;
  let syncUnits;
  if(quantityForm){
    const selector=quantityForm.elements.unit, keys=editInventoryForm?['total_quantity','current_quantity','low_stock_threshold']:['total_quantity','low_stock_threshold'];
    const sync=quantityInputs(quantityForm,keys,selector);
    let loadedUnit=selector.value;
    syncUnits=()=>{const mixed=sync();document.getElementById('quantity-conversion-note').hidden=!mixed;loadedUnit=selector.value;};
    selector.addEventListener('change',()=>{
      const old=loadedUnit, next=selector.value;
      if(old==='grams'&&next==='ounces_grams'){
        syncUnits();for(const key of keys){quantityForm.elements[key+'_grams'].value=quantityForm.elements[key].value;quantityForm.elements[key].value='';}
      } else if(old==='ounces_grams'&&next==='grams'&&keys.every(key=>!quantityForm.elements[key].value||Number(quantityForm.elements[key].value)===0)){
        for(const key of keys)quantityForm.elements[key].value=quantityForm.elements[key+'_grams'].value;syncUnits();
      } else {for(const key of keys){quantityForm.elements[key].value='';quantityForm.elements[key+'_grams'].value='';}syncUnits();}
    });
    syncUnits();quantityForm.addEventListener('reset',()=>setTimeout(syncUnits,0));
  }
  if (addInventoryForm) {
	  loadStrains();

	  addInventoryForm.addEventListener("submit", async (e) => {
		e.preventDefault();
		const formData = new FormData(addInventoryForm);
		const data = Object.fromEntries(formData.entries());

		try {
		  const inventoryRes = await fetch("/api/inventory", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(data),
		  });

		  if (!inventoryRes.ok) {
			const errorData = await inventoryRes.json();
			throw new Error(errorData.error || "Failed to add stash item");
		  }

		  displayMessage("Stash item added successfully!");
		  addInventoryForm.reset();
		} catch (error) {
		  console.error("Error adding stash item:", error);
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
        if (!res.ok) throw new Error("Failed to fetch stash item");
        const item = await res.json();

        await loadStrains(item.strain_id);

        document.getElementById("inventory_id").value = item.id;
        document.getElementById("total_quantity").value = item.total_quantity;
        document.getElementById("amount_paid").value = item.amount_paid ?? "";
        document.getElementById("current_quantity").value = item.current_quantity ?? "";
        document.getElementById("unit").value = item.unit;
        document.getElementById("low_stock_threshold").value = item.low_stock_threshold ?? "";
        syncUnits();
      } catch (error) {
        console.error("Error loading stash item:", error);
        displayMessage(`Error loading stash item: ${error.message}`, "error");
      }
    }

    if (inventoryId) {
      loadInventoryItem(inventoryId);
    }

	editInventoryForm.addEventListener("submit", async (e) => {
	  e.preventDefault();

	  const formData = new FormData(editInventoryForm);
	  const data = Object.fromEntries(formData.entries());

	  try {
		const response = await fetch(`/api/inventory/${data.id}`, {
		  method: "PUT",
		  headers: { "Content-Type": "application/json" },
		  body: JSON.stringify(data),
		});

		if (!response.ok) {
		  const errorData = await response.json();
		  throw new Error(errorData.error || "Failed to update stash item");
		}

		displayMessage("Stash item updated successfully!");
		setTimeout(() => {
		  window.location.href = "/inventory.html";
		}, 1000);
	  } catch (error) {
		console.error("Error updating stash item:", error);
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
      toggle.setAttribute("aria-expanded",String(!isVisible));
    });
  }
});
