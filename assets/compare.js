// Custom chip comparison. Loaded as a module so it shares its table
// rendering with worker/index.js, which renders the same table into the HTML
// of a shared ?chips= link before it reaches the browser.
import { chipLabel, escapeHtml, renderCompareTable } from "./compare-render.js";

let allChips = [];
const picker = document.getElementById("chip-picker");
const addBtn = document.getElementById("chip-add");
const tableArea = document.getElementById("compare-output");
const pillsArea = document.getElementById("compare-pills");

function getSelectedIds() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("chips");
  return raw ? raw.split(",").filter(Boolean) : [];
}

function setSelectedIds(ids) {
  const params = new URLSearchParams(window.location.search);
  if (ids.length) {
    params.set("chips", ids.join(","));
  } else {
    params.delete("chips");
  }
  const qs = params.toString();
  const url = window.location.pathname + (qs ? "?" + qs : "");
  window.history.replaceState(null, "", url);
}

function chipById(id) {
  return allChips.find((c) => c.id === id);
}

function renderPills(ids) {
  pillsArea.innerHTML = "";
  ids.forEach((id) => {
    const chip = chipById(id);
    if (!chip) return;
    const pill = document.createElement("span");
    pill.className = "compare-pill";
    pill.innerHTML =
      '<span class="compare-pill-label">' +
      escapeHtml(chipLabel(chip)) +
      '</span><button class="compare-pill-remove" data-id="' +
      escapeHtml(id) +
      '" title="Remove">&times;</button>';
    pillsArea.appendChild(pill);
  });
  pillsArea.querySelectorAll(".compare-pill-remove").forEach((btn) => {
    btn.addEventListener("click", () => removeChip(btn.dataset.id));
  });
}

function renderTable(ids) {
  tableArea.innerHTML = renderCompareTable(ids.map(chipById).filter(Boolean));

  /* Activate sorting & highlighting from table-sort.js */
  const tbl = tableArea.querySelector(".compare-table");
  if (tbl && window.initTableEnhancements) {
    window.initTableEnhancements(tbl);
  }
}

function update() {
  const ids = getSelectedIds();
  renderPills(ids);
  renderTable(ids);
  updatePickerOptions(ids);
}

function updatePickerOptions(selectedIds) {
  picker.innerHTML = '<option value="">Add a chip…</option>';
  allChips.forEach((chip) => {
    if (selectedIds.indexOf(chip.id) !== -1) return;
    if (!chip.cpu || !chip.gpu) return;
    const opt = document.createElement("option");
    opt.value = chip.id;
    opt.textContent =
      chip.name + " (" + chip.cpu + "-core CPU / " + chip.gpu + "-core GPU)";
    picker.appendChild(opt);
  });
}

function addChip(id) {
  if (!id) return;
  const ids = getSelectedIds();
  if (ids.indexOf(id) === -1) {
    ids.push(id);
  }
  setSelectedIds(ids);
  update();
}

function removeChip(id) {
  setSelectedIds(getSelectedIds().filter((i) => i !== id));
  update();
}

addBtn.addEventListener("click", () => {
  addChip(picker.value);
  picker.value = "";
});

picker.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addChip(picker.value);
    picker.value = "";
  }
});

// Load chip data and initialise
fetch("/api/chips.json")
  .then((r) => r.json())
  .then((data) => {
    allChips = data;
    update();
  })
  .catch((err) => {
    console.error("Failed to load chip data:", err);
    tableArea.innerHTML =
      "<p>Error loading chip data. Please try refreshing.</p>";
  });
