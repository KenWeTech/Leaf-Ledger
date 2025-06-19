document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("addStrainForm");
  const messageArea = document.getElementById("message-area");

  function showMessage(text, type = "success") {
    messageArea.innerHTML = `<div class="alert ${type === "error" ? "alert-error" : "alert-success"}">${text}</div>`;
    setTimeout(() => {
      messageArea.innerHTML = "";
    }, 4000);
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    data.favorite = formData.has("favorite");

    try {
      const res = await fetch("/api/strains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (!res.ok) throw new Error(result.error || "Failed to add strain");

      showMessage(`Strain "${result.name}" added successfully!`);
      form.reset();
    } catch (err) {
      console.error("Add strain error:", err);
      showMessage(`Error: ${err.message}`, "error");
    }
  });
});
