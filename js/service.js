// Starter services matching the Service class (service_id, service_name, description, standard_price)
const defaultServices = [
  { id: "srv-1", name: "Aircond service", description: "Aircond check and basic service", standardPrice: 40.00 },
  { id: "srv-2", name: "Engine oil service", description: "Engine oil and filter replacement", standardPrice: 120.00 },
  { id: "srv-3", name: "Brake inspection", description: "Front and rear brake inspection", standardPrice: 60.00 },
  { id: "srv-4", name: "General inspection", description: "Safety and fluid check", standardPrice: 35.00 }
];

const defaultServiceDetails = [];

let editingServiceId = null;
let deleteServiceId = null;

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
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMoney(amount) {
  return "RM " + Number(amount || 0).toFixed(2);
}

function findById(list, id) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) return list[i];
  }
  return null;
}

// Generate next readable Service ID (e.g. srv-5, srv-6)
function generateServiceId(services) {
  let maxNum = 0;
  for (let i = 0; i < services.length; i++) {
    const match = /^srv-(\d+)$/i.exec(services[i].id);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return "srv-" + (maxNum + 1);
}

// Count how many ServiceDetails rows reference this service
function countServiceUsage(serviceId, details) {
  let count = 0;
  for (let i = 0; i < details.length; i++) {
    if (details[i].serviceId === serviceId) count++;
  }
  return count;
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
  const box = document.getElementById("serviceError");
  box.textContent = message;
  box.classList.add("show");
}

function clearError() {
  const box = document.getElementById("serviceError");
  box.textContent = "";
  box.classList.remove("show");
}

// Draw the services table
function showServices() {
  const services = getList("cwm_services", defaultServices);
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const highlightId = localStorage.getItem("cwm_highlight_service");

  let rows = "";

  for (let i = 0; i < services.length; i++) {
    const s = services[i];

    if (search !== "") {
      const matches =
        s.id.toLowerCase().includes(search) ||
        s.name.toLowerCase().includes(search) ||
        (s.description || "").toLowerCase().includes(search);

      if (!matches) continue;
    }

    const rowClass = s.id === highlightId ? "new-row" : "";
    rows += `
      <tr class="${rowClass}">
        <td><span class="id-badge">${cleanText(s.id.toUpperCase())}</span></td>
        <td class="cell-strong">${cleanText(s.name)}</td>
        <td class="cell-desc">${cleanText(s.description || "—")}</td>
        <td class="price-cell">${formatMoney(s.standardPrice)}</td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-edit btn-sm" onclick="openEditModal('${cleanText(s.id)}')">Edit</button>
            <button type="button" class="btn btn-danger-outline btn-sm" onclick="openDeleteModal('${cleanText(s.id)}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }

  if (rows === "") {
    rows = '<tr><td colspan="5" class="empty-cell">No matching services found.</td></tr>';
  }

  document.getElementById("servicesBody").innerHTML = rows;
  localStorage.removeItem("cwm_highlight_service");
}

// Add Service Modal
function openAddModal() {
  editingServiceId = null;
  document.getElementById("serviceForm").reset();
  clearError();
  document.getElementById("serviceModalTitle").textContent = "Add service";
  document.getElementById("saveServiceBtn").textContent = "Save service";
  document.getElementById("serviceModal").classList.add("open");
  document.getElementById("srvName").focus();
}

// Edit Service Modal
function openEditModal(serviceId) {
  const services = getList("cwm_services", defaultServices);
  const service = findById(services, serviceId);
  if (!service) return;

  editingServiceId = service.id;
  clearError();
  document.getElementById("serviceModalTitle").textContent = "Edit service";
  document.getElementById("saveServiceBtn").textContent = "Save changes";
  document.getElementById("srvName").value = service.name;
  document.getElementById("srvDesc").value = service.description || "";
  document.getElementById("srvPrice").value = Number(service.standardPrice).toFixed(2);
  document.getElementById("serviceModal").classList.add("open");
  document.getElementById("srvName").focus();
}

function closeServiceModal() {
  editingServiceId = null;
  document.getElementById("serviceModal").classList.remove("open");
}

function saveService(event) {
  event.preventDefault();
  clearError();

  const name = document.getElementById("srvName").value.trim();
  const description = document.getElementById("srvDesc").value.trim();
  const standardPrice = parseFloat(document.getElementById("srvPrice").value);

  if (!name) {
    showError("Please enter a service name.");
    return;
  }

  if (isNaN(standardPrice) || standardPrice < 0) {
    showError("Please enter a valid standard price (0 or higher).");
    return;
  }

  const services = getList("cwm_services", defaultServices);

  // Prevent duplicate service names
  for (let i = 0; i < services.length; i++) {
    if (
      services[i].name.toLowerCase() === name.toLowerCase() &&
      services[i].id !== editingServiceId
    ) {
      showError("Service \"" + name + "\" already exists.");
      return;
    }
  }

  if (editingServiceId) {
    const target = findById(services, editingServiceId);
    if (!target) return;

    target.name = name;
    target.description = description;
    target.standardPrice = Math.round(standardPrice * 100) / 100;

    saveList("cwm_services", services);
    localStorage.setItem("cwm_highlight_service", target.id);
    closeServiceModal();
    showServices();
    showToast("Updated service \"" + name + "\".");
  } else {
    const newId = generateServiceId(services);
    services.push({
      id: newId,
      name: name,
      description: description,
      standardPrice: Math.round(standardPrice * 100) / 100
    });

    saveList("cwm_services", services);
    localStorage.setItem("cwm_highlight_service", newId);
    closeServiceModal();
    showServices();
    showToast("Added service \"" + name + "\".");
  }
}

// Delete Service Modal (checks ServiceDetails usage first)
function openDeleteModal(serviceId) {
  const services = getList("cwm_services", defaultServices);
  const details = getList("cwm_service_details", defaultServiceDetails);
  const service = findById(services, serviceId);
  if (!service) return;

  const usageCount = countServiceUsage(service.id, details);
  if (usageCount > 0) {
    showToast("Cannot delete \"" + service.name + "\" — used in " + usageCount + " repair record item(s).");
    return;
  }

  deleteServiceId = service.id;
  document.getElementById("deleteMessage").textContent =
    "Are you sure you want to delete \"" + service.name + "\" (" + formatMoney(service.standardPrice) + ")?";
  document.getElementById("deleteModal").classList.add("open");
}

function closeDeleteModal() {
  document.getElementById("deleteModal").classList.remove("open");
}

function confirmDelete() {
  if (!deleteServiceId) return;

  const services = getList("cwm_services", defaultServices);
  const target = findById(services, deleteServiceId);

  const remaining = [];
  for (let i = 0; i < services.length; i++) {
    if (services[i].id !== deleteServiceId) remaining.push(services[i]);
  }

  saveList("cwm_services", remaining);
  deleteServiceId = null;
  closeDeleteModal();
  showServices();
  showToast(target ? "Deleted \"" + target.name + "\"." : "Service deleted.");
}

// Connect buttons
document.getElementById("menuBtn").addEventListener("click", toggleMenu);
document.getElementById("backdrop").addEventListener("click", closeMenu);
document.getElementById("openAddBtn").addEventListener("click", openAddModal);
document.getElementById("cancelServiceBtn").addEventListener("click", closeServiceModal);
document.getElementById("serviceForm").addEventListener("submit", saveService);
document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeleteModal);
document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);
document.getElementById("searchInput").addEventListener("input", showServices);

// Close modals on backdrop click
document.getElementById("serviceModal").addEventListener("click", function (e) {
  if (e.target === this) closeServiceModal();
});
document.getElementById("deleteModal").addEventListener("click", function (e) {
  if (e.target === this) closeDeleteModal();
});

// Close modals or sidebar on Escape
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closeServiceModal();
    closeDeleteModal();
    closeMenu();
  }
});

// Render table immediately
showServices();