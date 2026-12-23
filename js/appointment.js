// Starter data shown if localStorage is empty
const defaultCustomers = [
  { id: "cust-1", name: "Haikal", phone: "1688062510" }
];

const defaultVehicles = [
  { id: "veh-1", customerId: "cust-1", regNo: "TCQ3641", year: 2023, makeModel: "Ferrari" }
];

// Starts empty so Dashboard stays at 0 until you create an appointment
const defaultAppointments = [];

let deleteAppointmentId = null;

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

function findCustomerById(customerId, customers) {
  for (let i = 0; i < customers.length; i++) {
    if (customers[i].id === customerId) return customers[i];
  }
  return null;
}

function findVehicleById(vehicleId, vehicles) {
  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].id === vehicleId) return vehicles[i];
  }
  return null;
}

function findAppointmentById(aptId, appointments) {
  for (let i = 0; i < appointments.length; i++) {
    if (appointments[i].id === aptId) return appointments[i];
  }
  return null;
}

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function formatDate(dateString) {
  if (!dateString) return "";
  const parts = dateString.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const year = parts[0];
  const monthName = months[parseInt(parts[1], 10) - 1];
  const day = parseInt(parts[2], 10);
  return day + " " + monthName + " " + year;
}

function formatTime(timeString) {
  if (!timeString) return "";
  const parts = timeString.split(":");
  let hour = parseInt(parts[0], 10);
  const minute = parts[1];
  const period = hour >= 12 ? "pm" : "am";
  if (hour === 0) hour = 12;
  else if (hour > 12) hour = hour - 12;
  return hour + ":" + minute + " " + period;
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
  const box = document.getElementById("formError");
  box.textContent = message;
  box.classList.add("show");
}

function clearError() {
  const box = document.getElementById("formError");
  box.textContent = "";
  box.classList.remove("show");
}

function fillVehicleDropdown(selectedVehicleId) {
  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const select = document.getElementById("vehicleSelect");

  if (vehicles.length === 0) {
    select.innerHTML = '<option value="">No vehicles registered yet</option>';
    return;
  }

  let options = "";
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const owner = findCustomerById(v.customerId, customers);
    const ownerName = owner ? owner.name : "Unknown";
    const selected = v.id === selectedVehicleId ? "selected" : "";
    options += `<option value="${cleanText(v.id)}" ${selected}>${cleanText(v.regNo)} - ${cleanText(v.makeModel)} (${cleanText(ownerName)})</option>`;
  }
  select.innerHTML = options;
}

function buildStatusDropdown(aptId, currentStatus) {
  const statuses = ["Booked", "Arrived", "Completed", "Cancelled"];
  let options = "";
  for (let i = 0; i < statuses.length; i++) {
    const selected = statuses[i] === currentStatus ? "selected" : "";
    options += `<option value="${statuses[i]}" ${selected}>${statuses[i]}</option>`;
  }
  return `<select class="status-select" onchange="updateStatus('${cleanText(aptId)}', this.value)">${options}</select>`;
}

function showAppointments() {
  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const appointments = getList("cwm_appointments", defaultAppointments);
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const statusFilter = document.getElementById("statusFilter").value;
  const highlightId = localStorage.getItem("cwm_highlight_apt");

  let rows = "";

  for (let i = 0; i < appointments.length; i++) {
    const a = appointments[i];
    const vehicle = findVehicleById(a.vehicleId, vehicles);
    const owner = vehicle ? findCustomerById(vehicle.customerId, customers) : null;

    const regNo = vehicle ? vehicle.regNo : a.regNo;
    const makeModel = vehicle ? vehicle.makeModel : a.makeModel;
    const customerName = owner ? owner.name : a.customerName;

    if (statusFilter !== "All" && a.status !== statusFilter) {
      continue;
    }

    if (search !== "") {
      const matches =
        regNo.toLowerCase().includes(search) ||
        makeModel.toLowerCase().includes(search) ||
        customerName.toLowerCase().includes(search) ||
        a.complaint.toLowerCase().includes(search);

      if (!matches) continue;
    }

    const rowClass = a.id === highlightId ? "new-row" : "";
    const jobAction = a.jobOpened
      ? '<span class="job-opened-text">Job opened</span>'
      : `<button type="button" class="btn btn-outline btn-sm" onclick="openJob('${cleanText(a.id)}')">Open job</button>`;

    rows += `
      <tr class="${rowClass}">
        <td>${cleanText(formatDate(a.date))}</td>
        <td>${cleanText(formatTime(a.time))}</td>
        <td>
          <span class="plate-badge">${cleanText(regNo)}</span>
          <div class="vehicle-model">${cleanText(makeModel)}</div>
        </td>
        <td>${cleanText(customerName)}</td>
        <td>${cleanText(a.complaint)}</td>
        <td>${buildStatusDropdown(a.id, a.status)}</td>
        <td>
          <div class="row-actions">
            ${jobAction}
            <button type="button" class="btn btn-danger-outline btn-sm" onclick="openDeleteModal('${cleanText(a.id)}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }

  if (rows === "") {
    rows = '<tr><td colspan="7" class="empty-cell">No appointments found.</td></tr>';
  }

  document.getElementById("appointmentsBody").innerHTML = rows;
  localStorage.removeItem("cwm_highlight_apt");
}

function updateStatus(aptId, newStatus) {
  const appointments = getList("cwm_appointments", defaultAppointments);
  const apt = findAppointmentById(aptId, appointments);
  if (!apt) return;

  apt.status = newStatus;
  saveList("cwm_appointments", appointments);
  showAppointments();
  showToast("Status updated to " + newStatus + ".");
}

// Jump straight to Repair Records with this appointment selected
function openJob(aptId) {
  window.location.href = "repair-record.html?appointmentId=" + encodeURIComponent(aptId);
}

function openAppointmentModal(preselectedVehicleId) {
  document.getElementById("appointmentForm").reset();
  clearError();
  fillVehicleDropdown(preselectedVehicleId);
  document.getElementById("aptDate").value = getTodayDate();
  document.getElementById("aptTime").value = "10:00";
  document.getElementById("aptStatus").value = "Booked";
  document.getElementById("appointmentModal").classList.add("open");
  document.getElementById("vehicleSelect").focus();
}

function closeAppointmentModal() {
  document.getElementById("appointmentModal").classList.remove("open");
}

function saveAppointment(event) {
  event.preventDefault();
  clearError();

  const vehicleId = document.getElementById("vehicleSelect").value;
  const date = document.getElementById("aptDate").value;
  const time = document.getElementById("aptTime").value;
  const complaint = document.getElementById("aptComplaint").value.trim();
  const status = document.getElementById("aptStatus").value;

  if (!vehicleId) {
    showError("Please register a customer and vehicle first.");
    return;
  }

  if (!date || !time || !complaint) {
    showError("Please fill in the date, time, and customer complaint.");
    return;
  }

  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const appointments = getList("cwm_appointments", defaultAppointments);

  const vehicle = findVehicleById(vehicleId, vehicles);
  const owner = vehicle ? findCustomerById(vehicle.customerId, customers) : null;
  if (!vehicle) {
    showError("Selected vehicle could not be found.");
    return;
  }

  const aptId = "apt-" + Date.now();
  appointments.unshift({
    id: aptId,
    vehicleId: vehicle.id,
    regNo: vehicle.regNo,
    makeModel: vehicle.makeModel,
    customerId: owner ? owner.id : "",
    customerName: owner ? owner.name : "Unknown",
    date: date,
    time: time,
    complaint: complaint,
    status: status,
    jobOpened: false
  });

  saveList("cwm_appointments", appointments);
  localStorage.setItem("cwm_highlight_apt", aptId);

  closeAppointmentModal();
  showAppointments();
  showToast("Saved appointment for " + vehicle.regNo + ".");
}

function openDeleteModal(aptId) {
  const appointments = getList("cwm_appointments", defaultAppointments);
  const apt = findAppointmentById(aptId, appointments);
  if (!apt) return;

  deleteAppointmentId = apt.id;
  document.getElementById("deleteMessage").textContent =
    "Are you sure you want to delete the appointment for " + apt.customerName + " (" + apt.regNo + ") on " + formatDate(apt.date) + "?";
  document.getElementById("deleteModal").classList.add("open");
}

function closeDeleteModal() {
  document.getElementById("deleteModal").classList.remove("open");
}

function confirmDelete() {
  if (!deleteAppointmentId) return;

  const appointments = getList("cwm_appointments", defaultAppointments);
  const newAppointments = [];
  for (let i = 0; i < appointments.length; i++) {
    if (appointments[i].id !== deleteAppointmentId) {
      newAppointments.push(appointments[i]);
    }
  }

  saveList("cwm_appointments", newAppointments);
  deleteAppointmentId = null;

  closeDeleteModal();
  showAppointments();
  showToast("Appointment deleted.");
}

document.getElementById("menuBtn").addEventListener("click", toggleMenu);
document.getElementById("backdrop").addEventListener("click", closeMenu);
document.getElementById("openModalBtn").addEventListener("click", function () {
  openAppointmentModal(null);
});
document.getElementById("cancelModalBtn").addEventListener("click", closeAppointmentModal);
document.getElementById("appointmentForm").addEventListener("submit", saveAppointment);
document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeleteModal);
document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);
document.getElementById("searchInput").addEventListener("input", showAppointments);
document.getElementById("statusFilter").addEventListener("change", showAppointments);

document.getElementById("appointmentModal").addEventListener("click", function (e) {
  if (e.target === this) closeAppointmentModal();
});
document.getElementById("deleteModal").addEventListener("click", function (e) {
  if (e.target === this) closeDeleteModal();
});

document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closeAppointmentModal();
    closeDeleteModal();
    closeMenu();
  }
});

showAppointments();

const params = new URLSearchParams(window.location.search);
if (params.get("new") === "1" || params.get("vehicleId")) {
  openAppointmentModal(params.get("vehicleId"));
}