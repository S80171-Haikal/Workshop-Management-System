// Starter data shown the first time the page opens
const defaultCustomers = [
  { id: "cust-1", name: "Haikal", phone: "1688062510" }
];

const defaultVehicles = [
  { id: "veh-1", customerId: "cust-1", regNo: "TCQ3641", year: 2023, makeModel: "Ferrari" }
];

let deleteVehicleId = null;

// Read saved array from localStorage (or save starter data if empty)
function getList(key, fallback) {
  const saved = localStorage.getItem(key);
  if (!saved) {
    localStorage.setItem(key, JSON.stringify(fallback));
    return fallback;
  }
  return JSON.parse(saved);
}

// Save array back to localStorage
function saveList(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
}

// Make sure user text does not break HTML tags
function cleanText(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Find one customer by id
function findCustomerById(customerId, customers) {
  for (let i = 0; i < customers.length; i++) {
    if (customers[i].id === customerId) {
      return customers[i];
    }
  }
  return null;
}

// Find one vehicle by id
function findVehicleById(vehicleId, vehicles) {
  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].id === vehicleId) {
      return vehicles[i];
    }
  }
  return null;
}

// Show a small popup message in the bottom-right corner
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

function comingSoon(pageName) {
  closeMenu();
  showToast(pageName + " page has not been added yet.");
}

// Mobile sidebar menu controls
function toggleMenu() {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("backdrop").classList.toggle("open");
}

function closeMenu() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("backdrop").classList.remove("open");
}

function showError(message) {
  const box = document.getElementById("vehicleError");
  box.textContent = message;
  box.classList.add("show");
}

function clearError() {
  const box = document.getElementById("vehicleError");
  box.textContent = "";
  box.classList.remove("show");
}

// Load registered customers from Customer page into the Owner dropdown
function fillOwnerDropdown() {
  const customers = getList("cwm_customers", defaultCustomers);
  const select = document.getElementById("ownerSelect");

  if (customers.length === 0) {
    select.innerHTML = '<option value="">No customers registered yet</option>';
    return;
  }

  let options = "";
  for (let i = 0; i < customers.length; i++) {
    const c = customers[i];
    options += `<option value="${cleanText(c.id)}">${cleanText(c.name)} (${cleanText(c.phone)})</option>`;
  }
  select.innerHTML = options;
}

// Draw the vehicles table (with owner details and search filter)
function showVehicles() {
  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const highlightId = localStorage.getItem("cwm_highlight_vehicle");

  let rows = "";

  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const owner = findCustomerById(v.customerId, customers);
    const ownerName = owner ? owner.name : "Unknown";
    const ownerPhone = owner ? owner.phone : "";

    // Check if vehicle or owner matches search box
    if (search !== "") {
      const matches =
        v.regNo.toLowerCase().includes(search) ||
        v.makeModel.toLowerCase().includes(search) ||
        String(v.year).includes(search) ||
        ownerName.toLowerCase().includes(search) ||
        ownerPhone.toLowerCase().includes(search);

      if (!matches) continue;
    }

    const rowClass = v.id === highlightId ? "new-row" : "";
    rows += `
      <tr class="${rowClass}">
        <td><span class="plate-badge">${cleanText(v.regNo)}</span></td>
        <td>${cleanText(v.makeModel)}</td>
        <td>${cleanText(v.year)}</td>
        <td>
          <div class="owner-name">${cleanText(ownerName)}</div>
          <div class="owner-phone">${cleanText(ownerPhone)}</div>
        </td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-book btn-sm" onclick="bookVehicle('${v.id}')">Book</button>
            <button type="button" class="btn btn-danger-outline btn-sm" onclick="openDeleteModal('${v.id}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }

  if (rows === "") {
    rows = '<tr><td colspan="5" class="empty-cell">No matching vehicles found.</td></tr>';
  }

  document.getElementById("vehiclesBody").innerHTML = rows;
  localStorage.removeItem("cwm_highlight_vehicle");
}

// Add Vehicle Modal
function openAddVehicleModal() {
  document.getElementById("addVehicleForm").reset();
  clearError();
  fillOwnerDropdown();
  document.getElementById("addVehicleModal").classList.add("open");
  document.getElementById("ownerSelect").focus();
}

function closeAddVehicleModal() {
  document.getElementById("addVehicleModal").classList.remove("open");
}

function saveVehicle(event) {
  event.preventDefault();
  clearError();

  const customerId = document.getElementById("ownerSelect").value;
  const regNo = document.getElementById("vehPlate").value.trim().toUpperCase();
  const year = parseInt(document.getElementById("vehYear").value, 10);
  const makeModel = document.getElementById("vehModel").value.trim();

  if (!customerId) {
    showError("Please register a customer first on the Customers page.");
    return;
  }

  if (!regNo || !makeModel || isNaN(year)) {
    showError("Please fill in all vehicle fields.");
    return;
  }

  if (year < 1950 || year > 2027) {
    showError("Please enter a valid vehicle year (1950-2027).");
    return;
  }

  const vehicles = getList("cwm_vehicles", defaultVehicles);
  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].regNo.toUpperCase() === regNo) {
      showError("Vehicle " + regNo + " is already registered.");
      return;
    }
  }

  const vehicleId = "veh-" + Date.now();
  vehicles.unshift({
    id: vehicleId,
    customerId: customerId,
    regNo: regNo,
    year: year,
    makeModel: makeModel
  });

  saveList("cwm_vehicles", vehicles);
  localStorage.setItem("cwm_highlight_vehicle", vehicleId);

  closeAddVehicleModal();
  showVehicles();
  showToast("Added vehicle " + regNo + ".");
}

// Book button opens Appointment page with this vehicle selected
function bookVehicle(vehicleId) {
  window.location.href = "appointment.html?vehicleId=" + vehicleId;
}

// Delete Vehicle Modal
function openDeleteModal(vehicleId) {
  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const vehicle = findVehicleById(vehicleId, vehicles);
  if (!vehicle) return;

  const owner = findCustomerById(vehicle.customerId, customers);
  const ownerName = owner ? owner.name : "this customer";

  deleteVehicleId = vehicle.id;
  document.getElementById("deleteMessage").textContent =
    "Are you sure you want to delete " + vehicle.makeModel + " (" + vehicle.regNo + ") owned by " + ownerName + "?";
  document.getElementById("deleteModal").classList.add("open");
}

function closeDeleteModal() {
  document.getElementById("deleteModal").classList.remove("open");
}

function confirmDelete() {
  if (!deleteVehicleId) return;

  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const target = findVehicleById(deleteVehicleId, vehicles);

  const newVehicles = [];
  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].id !== deleteVehicleId) {
      newVehicles.push(vehicles[i]);
    }
  }

  saveList("cwm_vehicles", newVehicles);
  deleteVehicleId = null;

  closeDeleteModal();
  showVehicles();
  showToast(target ? "Deleted vehicle " + target.regNo + "." : "Vehicle deleted.");
}

// Connect buttons when page finishes loading
document.getElementById("menuBtn").addEventListener("click", toggleMenu);
document.getElementById("backdrop").addEventListener("click", closeMenu);
document.getElementById("openAddVehicleBtn").addEventListener("click", openAddVehicleModal);
document.getElementById("cancelVehicleBtn").addEventListener("click", closeAddVehicleModal);
document.getElementById("addVehicleForm").addEventListener("submit", saveVehicle);
document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeleteModal);
document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);
document.getElementById("searchInput").addEventListener("input", showVehicles);

document.getElementById("vehPlate").addEventListener("input", function () {
  this.value = this.value.toUpperCase();
});

// Close modals when clicking the dark background
document.getElementById("addVehicleModal").addEventListener("click", function (e) {
  if (e.target === this) closeAddVehicleModal();
});
document.getElementById("deleteModal").addEventListener("click", function (e) {
  if (e.target === this) closeDeleteModal();
});

// Close modals or sidebar when pressing Escape
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closeAddVehicleModal();
    closeDeleteModal();
    closeMenu();
  }
});

// Draw vehicles table right away
showVehicles();