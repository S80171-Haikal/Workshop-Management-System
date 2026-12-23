// Starter data shown the first time the page opens
const defaultCustomers = [
  { id: "cust-1", name: "Haikal", phone: "1688062510" }
];

const defaultVehicles = [
  { id: "veh-1", customerId: "cust-1", regNo: "TCQ3641", year: 2022, makeModel: "Ferrari" }
];

let deleteCustomerId = null;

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
    .replace(/"/g, "&quot;");
}

// Find all cars belonging to one customer
function getCustomerVehicles(customerId, vehicles) {
  const result = [];
  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].customerId === customerId) {
      result.push(vehicles[i]);
    }
  }
  return result;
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

function showError(boxId, message) {
  const box = document.getElementById(boxId);
  box.textContent = message;
  box.classList.add("show");
}

function clearError(boxId) {
  const box = document.getElementById(boxId);
  box.textContent = "";
  box.classList.remove("show");
}

// Draw the customers table (with search filter)
function showCustomers() {
  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const highlightId = localStorage.getItem("cwm_highlight");

  let rows = "";

  for (let i = 0; i < customers.length; i++) {
    const c = customers[i];
    const cars = getCustomerVehicles(c.id, vehicles);

    // Check if customer matches search box
    let isMatch = true;
    if (search !== "") {
      isMatch =
        c.name.toLowerCase().includes(search) ||
        c.phone.toLowerCase().includes(search);

      for (let k = 0; k < cars.length; k++) {
        if (
          cars[k].regNo.toLowerCase().includes(search) ||
          cars[k].makeModel.toLowerCase().includes(search)
        ) {
          isMatch = true;
        }
      }
    }

    if (!isMatch) continue;

    // Build plate badges for this customer
    let badges = "";
    if (cars.length === 0) {
      badges = '<span class="cell-sub">No vehicle</span>';
    } else {
      for (let k = 0; k < cars.length; k++) {
        badges += `<span class="plate-badge" title="${cleanText(cars[k].year)} ${cleanText(cars[k].makeModel)}">${cleanText(cars[k].regNo)}</span>`;
      }
    }

    const rowClass = c.id === highlightId ? "new-row" : "";
    rows += `
      <tr class="${rowClass}">
        <td class="cell-strong">${cleanText(c.name)}</td>
        <td>${cleanText(c.phone)}</td>
        <td><div class="plate-list">${badges}</div></td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-outline btn-sm" onclick="openVehicleModal('${c.id}')">+ Vehicle</button>
            <button type="button" class="btn btn-danger-outline btn-sm" onclick="openDeleteModal('${c.id}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }

  if (rows === "") {
    rows = '<tr><td colspan="4" class="empty-cell">No matching customers found.</td></tr>';
  }

  document.getElementById("customersBody").innerHTML = rows;
  localStorage.removeItem("cwm_highlight");
}

// Register Customer Modal
function openRegisterModal() {
  document.getElementById("registerForm").reset();
  clearError("registerError");
  document.getElementById("registerModal").classList.add("open");
  document.getElementById("custName").focus();
}

function closeRegisterModal() {
  document.getElementById("registerModal").classList.remove("open");
}

function saveCustomer(event) {
  event.preventDefault();
  clearError("registerError");

  const name = document.getElementById("custName").value.trim();
  const phone = document.getElementById("custPhone").value.trim();
  const regNo = document.getElementById("vehPlate").value.trim().toUpperCase();
  const year = parseInt(document.getElementById("vehYear").value, 10);
  const makeModel = document.getElementById("vehModel").value.trim();

  if (!name || !phone || !regNo || !makeModel || isNaN(year)) {
    showError("registerError", "Please fill in all customer and vehicle fields.");
    return;
  }

  if (year < 1950 || year > 2027) {
    showError("registerError", "Please enter a valid vehicle year (1950-2027).");
    return;
  }

  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);

  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].regNo.toUpperCase() === regNo) {
      showError("registerError", "Vehicle " + regNo + " is already registered.");
      return;
    }
  }

  const customerId = "cust-" + Date.now();
  const vehicleId = "veh-" + Date.now();

  customers.unshift({ id: customerId, name: name, phone: phone });
  vehicles.unshift({ id: vehicleId, customerId: customerId, regNo: regNo, year: year, makeModel: makeModel });

  saveList("cwm_customers", customers);
  saveList("cwm_vehicles", vehicles);
  localStorage.setItem("cwm_highlight", customerId);

  closeRegisterModal();
  showCustomers();
  showToast("Registered " + name + " with vehicle " + regNo + ".");
}

// Add Extra Vehicle Modal
function openVehicleModal(customerId) {
  const customers = getList("cwm_customers", defaultCustomers);
  const customer = findCustomerById(customerId, customers);
  if (!customer) return;

  document.getElementById("vehicleForm").reset();
  clearError("vehicleError");
  document.getElementById("targetCustomerId").value = customer.id;
  document.getElementById("targetCustomerName").textContent = customer.name;
  document.getElementById("vehicleModal").classList.add("open");
  document.getElementById("extraPlate").focus();
}

function closeVehicleModal() {
  document.getElementById("vehicleModal").classList.remove("open");
}

function saveExtraVehicle(event) {
  event.preventDefault();
  clearError("vehicleError");

  const customerId = document.getElementById("targetCustomerId").value;
  const regNo = document.getElementById("extraPlate").value.trim().toUpperCase();
  const year = parseInt(document.getElementById("extraYear").value, 10);
  const makeModel = document.getElementById("extraModel").value.trim();

  if (!regNo || !makeModel || isNaN(year)) {
    showError("vehicleError", "Please complete all vehicle fields.");
    return;
  }

  if (year < 1950 || year > 2027) {
    showError("vehicleError", "Please enter a valid vehicle year (1950-2027).");
    return;
  }

  const vehicles = getList("cwm_vehicles", defaultVehicles);
  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].regNo.toUpperCase() === regNo) {
      showError("vehicleError", "Vehicle " + regNo + " is already registered.");
      return;
    }
  }

  vehicles.unshift({
    id: "veh-" + Date.now(),
    customerId: customerId,
    regNo: regNo,
    year: year,
    makeModel: makeModel
  });

  saveList("cwm_vehicles", vehicles);
  localStorage.setItem("cwm_highlight", customerId);

  closeVehicleModal();
  showCustomers();
  showToast("Added vehicle " + regNo + ".");
}

// Delete Customer Modal
function openDeleteModal(customerId) {
  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const customer = findCustomerById(customerId, customers);
  if (!customer) return;

  deleteCustomerId = customer.id;
  const carCount = getCustomerVehicles(customer.id, vehicles).length;
  const carText = carCount === 1 ? "1 linked vehicle" : carCount + " linked vehicles";

  document.getElementById("deleteMessage").textContent =
    "Are you sure you want to delete " + customer.name + " and " + carText + "?";
  document.getElementById("deleteModal").classList.add("open");
}

function closeDeleteModal() {
  document.getElementById("deleteModal").classList.remove("open");
}

function confirmDelete() {
  if (!deleteCustomerId) return;

  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const target = findCustomerById(deleteCustomerId, customers);

  // Keep every customer and vehicle that does NOT match deleteCustomerId
  const newCustomers = [];
  for (let i = 0; i < customers.length; i++) {
    if (customers[i].id !== deleteCustomerId) {
      newCustomers.push(customers[i]);
    }
  }

  const newVehicles = [];
  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].customerId !== deleteCustomerId) {
      newVehicles.push(vehicles[i]);
    }
  }

  saveList("cwm_customers", newCustomers);
  saveList("cwm_vehicles", newVehicles);

  deleteCustomerId = null;
  closeDeleteModal();
  showCustomers();
  showToast(target ? "Deleted " + target.name + "." : "Customer deleted.");
}

// Connect buttons when page finishes loading
document.getElementById("menuBtn").addEventListener("click", toggleMenu);
document.getElementById("backdrop").addEventListener("click", closeMenu);
document.getElementById("openRegisterBtn").addEventListener("click", openRegisterModal);
document.getElementById("cancelRegisterBtn").addEventListener("click", closeRegisterModal);
document.getElementById("registerForm").addEventListener("submit", saveCustomer);
document.getElementById("cancelVehicleBtn").addEventListener("click", closeVehicleModal);
document.getElementById("vehicleForm").addEventListener("submit", saveExtraVehicle);
document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeleteModal);
document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);
document.getElementById("searchInput").addEventListener("input", showCustomers);

document.getElementById("vehPlate").addEventListener("input", function () {
  this.value = this.value.toUpperCase();
});
document.getElementById("extraPlate").addEventListener("input", function () {
  this.value = this.value.toUpperCase();
});

// Close modals when clicking the dark background
document.getElementById("registerModal").addEventListener("click", function (e) {
  if (e.target === this) closeRegisterModal();
});
document.getElementById("vehicleModal").addEventListener("click", function (e) {
  if (e.target === this) closeVehicleModal();
});
document.getElementById("deleteModal").addEventListener("click", function (e) {
  if (e.target === this) closeDeleteModal();
});

// Close modals or sidebar when pressing Escape
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closeRegisterModal();
    closeVehicleModal();
    closeDeleteModal();
    closeMenu();
  }
});

// Draw customers table right away
showCustomers();