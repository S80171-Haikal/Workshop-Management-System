// Starter mechanics matching the Mechanic table (mechanic_id, mechanic_name, phone_number, specialization)
const defaultMechanics = [
  { id: "mech-1", name: "Azman", phone: "013-2214450", specialization: "Engine & General" },
  { id: "mech-2", name: "Hafiz", phone: "019-7741289", specialization: "Brakes & Suspension" },
  { id: "mech-3", name: "Kumar", phone: "012-6653391", specialization: "Aircond & Electrical" },
  { id: "mech-4", name: "Lim Wei", phone: "016-8892044", specialization: "Transmission & Diagnostics" }
];

const defaultRepairRecords = [];

let editingMechanicId = null;
let deleteMechanicId = null;

function getList(key, fallback) {
  const saved = localStorage.getItem(key);
  if (!saved) {
    localStorage.setItem(key, JSON.stringify(fallback));
    return fallback;
  }
  return JSON.parse(saved);
}

function saveList(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
}

function cleanText(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizePhone(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function findById(list, id) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) return list[i];
  }
  return null;
}

// Generate next readable Mechanic ID (e.g. mech-5, mech-6)
function generateMechanicId(mechanics) {
  let maxNum = 0;
  for (let i = 0; i < mechanics.length; i++) {
    const match = /^mech-(\d+)$/i.exec(mechanics[i].id);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return "mech-" + (maxNum + 1);
}

// Count repair records linked to this mechanic
function countMechanicUsage(mechanicId, records) {
  let total = 0;
  let active = 0;
  for (let i = 0; i < records.length; i++) {
    if (records[i].mechanicId === mechanicId) {
      total++;
      if (records[i].jobStatus !== "Completed") {
        active++;
      }
    }
  }
  return { total: total, active: active };
}

function showToast(message) {
  const box = document.getElementById("toastBox");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  box.appendChild(toast);

  setTimeout(function () {
    toast.remove();
  }, 3000);
}

function toggleMenu() {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("backdrop").classList.toggle("open");
}

function closeMenu() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("backdrop").classList.remove("open");
}

function showError(message) {
  const box = document.getElementById("mechanicError");
  box.textContent = message;
  box.classList.add("show");
}

function clearError() {
  const box = document.getElementById("mechanicError");
  box.textContent = "";
  box.classList.remove("show");
}

// Build specialization filter dropdown dynamically from saved mechanics
function fillSpecFilter() {
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const select = document.getElementById("specFilter");
  const currentVal = select.value || "All";
  const seen = {};
  const specs = [];

  for (let i = 0; i < mechanics.length; i++) {
    const spec = String(mechanics[i].specialization || "").trim();
    const key = spec.toLowerCase();
    if (spec && !seen[key]) {
      seen[key] = true;
      specs.push(spec);
    }
  }

  specs.sort();

  let options = '<option value="All">All specializations</option>';
  let stillExists = false;
  for (let i = 0; i < specs.length; i++) {
    const isSelected = specs[i].toLowerCase() === currentVal.toLowerCase();
    if (isSelected) stillExists = true;
    options += `<option value="${cleanText(specs[i])}" ${isSelected ? "selected" : ""}>${cleanText(specs[i])}</option>`;
  }

  select.innerHTML = options;
  if (!stillExists) {
    select.value = "All";
  }
}

// Draw the mechanics table
function showMechanics() {
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const specFilter = document.getElementById("specFilter").value.toLowerCase();
  const highlightId = localStorage.getItem("cwm_highlight_mechanic");

  let rows = "";

  for (let i = 0; i < mechanics.length; i++) {
    const m = mechanics[i];
    const spec = m.specialization || "General";

    if (specFilter !== "all" && spec.toLowerCase() !== specFilter) {
      continue;
    }

    if (search !== "") {
      const matches =
        m.id.toLowerCase().includes(search) ||
        m.name.toLowerCase().includes(search) ||
        (m.phone || "").toLowerCase().includes(search) ||
        spec.toLowerCase().includes(search);

      if (!matches) continue;
    }

    const usage = countMechanicUsage(m.id, records);
    let jobsHtml = "";
    if (usage.total === 0) {
      jobsHtml = '<span class="cell-sub">No jobs</span>';
    } else {
      const label = usage.active > 0
        ? usage.active + " active / " + usage.total + " total"
        : usage.total + " completed";
      jobsHtml = `<a href="repair-record.html?search=${encodeURIComponent(m.name)}" class="job-link">${cleanText(label)}</a>`;
    }

    const rowClass = m.id === highlightId ? "new-row" : "";
    rows += `
      <tr class="${rowClass}">
        <td><span class="id-badge">${cleanText(m.id.toUpperCase())}</span></td>
        <td class="cell-strong">${cleanText(m.name)}</td>
        <td>${cleanText(m.phone)}</td>
        <td><span class="spec-badge">${cleanText(spec)}</span></td>
        <td>${jobsHtml}</td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-edit btn-sm" onclick="openEditModal('${cleanText(m.id)}')">Edit</button>
            <button type="button" class="btn btn-danger-outline btn-sm" onclick="openDeleteModal('${cleanText(m.id)}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }

  if (rows === "") {
    rows = '<tr><td colspan="6" class="empty-cell">No matching mechanics found.</td></tr>';
  }

  document.getElementById("mechanicsBody").innerHTML = rows;
  localStorage.removeItem("cwm_highlight_mechanic");
}

// Add Mechanic Modal
function openAddModal() {
  editingMechanicId = null;
  document.getElementById("mechanicForm").reset();
  clearError();
  document.getElementById("mechanicModalTitle").textContent = "Add mechanic";
  document.getElementById("saveMechanicBtn").textContent = "Save mechanic";
  document.getElementById("mechanicModal").classList.add("open");
  document.getElementById("mechName").focus();
}

// Edit Mechanic Modal
function openEditModal(mechanicId) {
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const mechanic = findById(mechanics, mechanicId);
  if (!mechanic) return;

  editingMechanicId = mechanic.id;
  clearError();
  document.getElementById("mechanicModalTitle").textContent = "Edit mechanic " + mechanic.id.toUpperCase();
  document.getElementById("saveMechanicBtn").textContent = "Save changes";
  document.getElementById("mechName").value = mechanic.name;
  document.getElementById("mechPhone").value = mechanic.phone;
  document.getElementById("mechSpec").value = mechanic.specialization || "";
  document.getElementById("mechanicModal").classList.add("open");
  document.getElementById("mechName").focus();
}

function closeMechanicModal() {
  editingMechanicId = null;
  document.getElementById("mechanicModal").classList.remove("open");
}

function saveMechanic(event) {
  event.preventDefault();
  clearError();

  const name = document.getElementById("mechName").value.trim();
  const phone = document.getElementById("mechPhone").value.trim();
  const specialization = document.getElementById("mechSpec").value.trim();

  if (!name || !phone || !specialization) {
    showError("Please fill in the mechanic name, phone number, and specialization.");
    return;
  }

  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const phoneDigits = normalizePhone(phone);

  // Prevent duplicate mechanic phone numbers
  if (phoneDigits.length >= 7) {
    for (let i = 0; i < mechanics.length; i++) {
      if (
        normalizePhone(mechanics[i].phone) === phoneDigits &&
        mechanics[i].id !== editingMechanicId
      ) {
        showError("Phone number \"" + phone + "\" is already registered to " + mechanics[i].name + ".");
        return;
      }
    }
  }

  if (editingMechanicId) {
    const target = findById(mechanics, editingMechanicId);
    if (!target) return;

    target.name = name;
    target.phone = phone;
    target.specialization = specialization;

    saveList("cwm_mechanics", mechanics);
    localStorage.setItem("cwm_highlight_mechanic", target.id);
    closeMechanicModal();
    fillSpecFilter();
    showMechanics();
    showToast("Updated mechanic " + name + ".");
  } else {
    const newId = generateMechanicId(mechanics);
    mechanics.push({
      id: newId,
      name: name,
      phone: phone,
      specialization: specialization
    });

    saveList("cwm_mechanics", mechanics);
    localStorage.setItem("cwm_highlight_mechanic", newId);
    closeMechanicModal();
    fillSpecFilter();
    showMechanics();
    showToast("Added mechanic " + name + " (" + specialization + ").");
  }
}

// Delete Mechanic Modal (blocks delete if assigned to any RepairRecord)
function openDeleteModal(mechanicId) {
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const mechanic = findById(mechanics, mechanicId);
  if (!mechanic) return;

  const usage = countMechanicUsage(mechanic.id, records);
  if (usage.total > 0) {
    showToast("Cannot delete " + mechanic.name + " — assigned to " + usage.total + " repair record(s).");
    return;
  }

  deleteMechanicId = mechanic.id;
  document.getElementById("deleteMessage").textContent =
    "Are you sure you want to delete mechanic " + mechanic.name + " (" + mechanic.specialization + ")?";
  document.getElementById("deleteModal").classList.add("open");
}

function closeDeleteModal() {
  document.getElementById("deleteModal").classList.remove("open");
}

function confirmDelete() {
  if (!deleteMechanicId) return;

  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const target = findById(mechanics, deleteMechanicId);

  const remaining = [];
  for (let i = 0; i < mechanics.length; i++) {
    if (mechanics[i].id !== deleteMechanicId) remaining.push(mechanics[i]);
  }

  saveList("cwm_mechanics", remaining);
  deleteMechanicId = null;
  closeDeleteModal();
  fillSpecFilter();
  showMechanics();
  showToast(target ? "Deleted mechanic " + target.name + "." : "Mechanic deleted.");
}

// Connect buttons
document.getElementById("menuBtn").addEventListener("click", toggleMenu);
document.getElementById("backdrop").addEventListener("click", closeMenu);
document.getElementById("openAddBtn").addEventListener("click", openAddModal);
document.getElementById("cancelMechanicBtn").addEventListener("click", closeMechanicModal);
document.getElementById("mechanicForm").addEventListener("submit", saveMechanic);
document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeleteModal);
document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);
document.getElementById("searchInput").addEventListener("input", showMechanics);
document.getElementById("specFilter").addEventListener("change", showMechanics);

document.getElementById("mechanicModal").addEventListener("click", function (e) {
  if (e.target === this) closeMechanicModal();
});
document.getElementById("deleteModal").addEventListener("click", function (e) {
  if (e.target === this) closeDeleteModal();
});

document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closeMechanicModal();
    closeDeleteModal();
    closeMenu();
  }
});

// Keep job counts synced if Repair Records change in another tab
window.addEventListener("storage", function (e) {
  if (e.key && (e.key === "cwm_mechanics" || e.key === "cwm_repair_records")) {
    fillSpecFilter();
    showMechanics();
  }
});

fillSpecFilter();
showMechanics();