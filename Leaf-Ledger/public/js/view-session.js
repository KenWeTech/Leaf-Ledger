async function loadSessionDetails() {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get("id");
  const sessionDetails = document.getElementById("sessionDetails");
  const editLink = document.getElementById("editLink");

  if (!sessionId) {
	sessionDetails.innerHTML = "<p>Session ID not provided.</p>";
	editLink.style.display = "none";
	return;
  }

  try {
	const res = await fetch(`/api/sessions/${sessionId}`);
	if (!res.ok) throw new Error("Failed to load session");
	const session = await res.json();

	const formattedDate = new Date(session.date_time).toLocaleString();
	const effects = session.effects
	  ? session.effects.split(',').map((e, i) => `<span class="tag tag-${i % 5}">${escapeHtml(e.trim()) }</span>`).join(' ')
	  : '<span class="tag tag-0">None</span>';

	sessionDetails.innerHTML = `
	  <div class="session-card">
		<p><strong>Date/Time:</strong> ${formattedDate}</p>
		<p><strong>Strain:</strong> ${escapeHtml(session.strain_name || "N/A")} ${session.type ? `(${escapeHtml(session.type)})` : ""}</p>
		<p><strong>Amount Used:</strong> ${escapeHtml(session.amount_used ?? "N/A")} ${escapeHtml(unitLabel(session.unit,session.amount_used))}</p>
		<p><strong>Method:</strong> ${escapeHtml(session.method || "N/A")}</p>
		<p><strong>Duration:</strong> ${escapeHtml(session.duration_minutes != null ? session.duration_minutes + " minutes" : "N/A")}</p>
		<p><strong>Effects:</strong> ${effects}</p>
		<p><strong>Notes:</strong> ${escapeHtml(session.notes || "None")}</p>
	  </div>
	`;

	editLink.href = `/edit-session.html?id=${session.id}`;
  } catch (err) {
	sessionDetails.innerHTML = "<p>Error loading session details.</p>";
	console.error(err);
  }
}

loadSessionDetails();