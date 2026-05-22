"use strict";

const state = {
  summary: null,
  selectedId: null,
  risk: "all",
  search: "",
  sortMode: "score",
};

const elements = {
  metricTotal: document.querySelector("#metricTotal"),
  metricUrgent: document.querySelector("#metricUrgent"),
  metricConfidence: document.querySelector("#metricConfidence"),
  metricSaved: document.querySelector("#metricSaved"),
  visibleCount: document.querySelector("#visibleCount"),
  queueList: document.querySelector("#queueList"),
  detailTitle: document.querySelector("#detailTitle"),
  detailRisk: document.querySelector("#detailRisk"),
  detailBody: document.querySelector("#detailBody"),
  ruleGrid: document.querySelector("#ruleGrid"),
  riskFilter: document.querySelector("#riskFilter"),
  searchInput: document.querySelector("#searchInput"),
  sortMode: document.querySelector("#sortMode"),
  refreshButton: document.querySelector("#refreshButton"),
  exportButton: document.querySelector("#exportButton"),
  manualBar: document.querySelector("#manualBar"),
  bridgeBar: document.querySelector("#bridgeBar"),
  manualMinutes: document.querySelector("#manualMinutes"),
  bridgeMinutes: document.querySelector("#bridgeMinutes"),
  impactCopy: document.querySelector("#impactCopy"),
  toast: document.querySelector("#toast"),
};

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  }[char]));
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

async function loadQueue() {
  const [summary, impact] = await Promise.all([
    fetchJson("/api/queue"),
    fetchJson("/api/impact"),
  ]);
  state.summary = summary;
  if (!state.selectedId && summary.items.length) {
    state.selectedId = summary.items[0].id;
  }
  renderMetrics(summary);
  renderRules(summary.rules);
  renderImpact(impact);
  renderQueue();
  await renderDetail();
}

function renderMetrics(summary) {
  elements.metricTotal.textContent = summary.metrics.totalItems;
  elements.metricUrgent.textContent = summary.metrics.urgentCount;
  elements.metricConfidence.textContent = `${summary.metrics.averageConfidence}%`;
  elements.metricSaved.textContent = summary.metrics.minutesSaved;
}

function filteredItems() {
  if (!state.summary) {
    return [];
  }
  const query = state.search.trim().toLowerCase();
  const items = state.summary.items.filter((item) => {
    const riskMatches = state.risk === "all" || item.actionBand === state.risk;
    const haystack = [
      item.subreddit,
      item.author,
      item.title,
      item.body,
      item.action.label,
      ...(item.reports || []),
      ...(item.matchedRules || []).map((rule) => rule.title),
    ].join(" ").toLowerCase();
    return riskMatches && (!query || haystack.includes(query));
  });

  return items.sort((a, b) => {
    if (state.sortMode === "age") {
      return a.ageMinutes - b.ageMinutes;
    }
    if (state.sortMode === "confidence") {
      return b.confidence - a.confidence;
    }
    return b.score - a.score;
  });
}

function renderQueue() {
  const items = filteredItems();
  elements.visibleCount.textContent = `${items.length} shown`;
  elements.queueList.innerHTML = items.map((item) => {
    const rules = (item.matchedRules || []).slice(0, 2).map((rule) => `<span class="tag">${escapeHtml(rule.title)}</span>`).join("");
    const selected = item.id === state.selectedId ? " selected" : "";
    return `
      <button class="queue-item${selected}" type="button" data-item-id="${escapeHtml(item.id)}">
        <span class="item-row">
          <span>
            <span class="item-title">${escapeHtml(item.title)}</span>
            <span class="item-meta">${escapeHtml(item.subreddit)} · ${escapeHtml(item.kind)} · ${item.ageMinutes} min old</span>
          </span>
          <span class="score-pill ${item.actionBand}">${item.score}</span>
        </span>
        <span class="item-tags">
          <span class="tag">${escapeHtml(item.action.label)}</span>
          <span class="tag">${item.confidence}% confidence</span>
          ${rules}
        </span>
      </button>
    `;
  }).join("");
  elements.queueList.querySelectorAll(".queue-item").forEach((button) => {
    button.addEventListener("click", async () => {
      state.selectedId = button.dataset.itemId;
      renderQueue();
      await renderDetail();
    });
  });
}

async function renderDetail() {
  const item = state.summary && state.summary.items.find((entry) => entry.id === state.selectedId);
  if (!item) {
    elements.detailTitle.textContent = "Select an item";
    elements.detailRisk.textContent = "Ready";
    elements.detailRisk.className = "risk-pill";
    elements.detailBody.innerHTML = '<p class="empty-state">No matching queue item.</p>';
    return;
  }

  const draft = await fetchJson(`/api/action/${encodeURIComponent(item.id)}`);
  elements.detailTitle.textContent = item.title;
  elements.detailRisk.textContent = item.action.label;
  elements.detailRisk.className = `risk-pill ${item.actionBand}`;
  const snippets = draft.evidence.snippets.length
    ? draft.evidence.snippets.map((entry) => `<li><strong>${escapeHtml(entry.ruleTitle)}:</strong> ${escapeHtml(entry.snippet)}</li>`).join("")
    : "<li>No exact keyword evidence. Manual review recommended.</li>";
  const checklist = draft.auditChecklist.map((entry) => `<li>${escapeHtml(entry)}</li>`).join("");

  elements.detailBody.innerHTML = `
    <div class="evidence-card">
      <div class="evidence-block">
        <h3>Context</h3>
        <p><strong>${escapeHtml(item.subreddit)}</strong> · u/${escapeHtml(item.author)} · ${escapeHtml(item.kind)} · ${item.ageMinutes} minutes old</p>
        <p>${escapeHtml(item.body)}</p>
      </div>
      <div class="evidence-block">
        <h3>Rule evidence</h3>
        <ul>${snippets}</ul>
      </div>
      <div class="draft-grid">
        <div class="draft-box">
          <strong>Mod note draft</strong>
          <p>${escapeHtml(draft.modNote)}</p>
        </div>
        <div class="draft-box">
          <strong>User message draft</strong>
          <p>${escapeHtml(draft.userMessage)}</p>
        </div>
      </div>
      <div class="evidence-block">
        <h3>Approval checklist</h3>
        <ul>${checklist}</ul>
      </div>
      <button class="draft-button" type="button" id="copyDraft">Copy moderation draft</button>
    </div>
  `;

  document.querySelector("#copyDraft").addEventListener("click", () => {
    copyText(`Mod note: ${draft.modNote}\nRemoval reason: ${draft.removalReason}\nUser message: ${draft.userMessage}`);
    showToast("Draft copied. Apply actions only after moderator approval.");
  });
}

function renderRules(rules) {
  elements.ruleGrid.innerHTML = rules.map((rule) => `
    <article class="rule-card">
      <strong>${escapeHtml(rule.title)}</strong>
      <span>${escapeHtml(rule.keywords.join(", "))}</span>
    </article>
  `).join("");
}

function renderImpact(impact) {
  const max = Math.max(impact.manualMinutes, impact.modBridgeMinutes, 1);
  elements.manualBar.style.width = `${Math.round((impact.manualMinutes / max) * 100)}%`;
  elements.bridgeBar.style.width = `${Math.round((impact.modBridgeMinutes / max) * 100)}%`;
  elements.manualMinutes.textContent = `${impact.manualMinutes} min`;
  elements.bridgeMinutes.textContent = `${impact.modBridgeMinutes} min`;
  elements.impactCopy.textContent = `${impact.saved} minutes saved (${impact.savedPercent}%) on this queue snapshot. ${impact.basis}`;
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
  }
}

function buildHandoff() {
  const items = filteredItems().slice(0, 5);
  return [
    "ModBridge Command handoff",
    `Generated: ${state.summary.generatedAt}`,
    `Queue: ${state.summary.metrics.totalItems} total, ${state.summary.metrics.urgentCount} urgent, ${state.summary.metrics.averageConfidence}% avg confidence`,
    ...items.map((item) => `- ${item.subreddit} ${item.id}: ${item.action.label}, score ${item.score}, rules ${item.matchedRules.map((rule) => rule.title).join("; ")}`),
  ].join("\n");
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  window.setTimeout(() => elements.toast.classList.remove("visible"), 2600);
}

elements.riskFilter.addEventListener("change", () => {
  state.risk = elements.riskFilter.value;
  renderQueue();
});

elements.searchInput.addEventListener("input", () => {
  state.search = elements.searchInput.value;
  renderQueue();
});

elements.sortMode.addEventListener("change", () => {
  state.sortMode = elements.sortMode.value;
  renderQueue();
});

elements.refreshButton.addEventListener("click", async () => {
  await loadQueue();
  showToast("Queue refreshed.");
});

elements.exportButton.addEventListener("click", () => {
  copyText(buildHandoff());
  showToast("Handoff copied for the mod team.");
});

loadQueue().catch((error) => {
  elements.queueList.innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`;
});
