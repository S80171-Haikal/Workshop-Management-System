// Starter data shown the first time the page opens
const defaultCustomers = [
  { id: "cust-1", name: "Haikal", phone: "1688062510" }
];

const defaultVehicles = [
  { id: "veh-1", customerId: "cust-1", regNo: "TCQ3641", year: 2023, makeModel: "Ferrari" }
];

// All start empty so Dashboard shows 0 / RM 0.00 until records are added
const defaultAppointments = [];
const defaultRepairRecords = [];
const defaultServiceDetails = [];
const defaultPayments = [];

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
  return parseInt(parts[2], 10) + " " + months[parseInt(parts[1], 10) - 1] + " " + parts[0];
}

function formatTime(timeString) {
  if (!timeString) return "";
  const parts = timeString.split(":");
  let hour = parseInt(parts[0], 10);
  const period = hour >= 12 ? "pm" : "am";
  if (hour === 0) hour = 12;
  else if (hour > 12) hour = hour - 12;
  return hour + ":" + parts[1] + " " + period;
}

function getCustomerVehicles(customerId, vehicles) {
  const result = [];
  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].customerId === customerId) {
      result.push(vehicles[i]);
    }
  }
  return result;
}

function getRecordTotal(recordId, details) {
  let total = 0;
  for (let i = 0; i < details.length; i++) {
    if (details[i].jobcardId === recordId) {
      total += details[i].quantity * details[i].unitPrice;
    }
  }
  return total;
}

function getPaidTotal(recordId, payments) {
  let sum = 0;
  for (let i = 0; i < payments.length; i++) {
    if (payments[i].jobcardId === recordId && payments[i].paymentStatus === "Paid") {
      sum += Number(payments[i].amount || 0);
    }
  }
  return sum;
}

function getPendingLoggedTotal(recordId, payments) {
  let sum = 0;
  for (let i = 0; i < payments.length; i++) {
    if (payments[i].jobcardId === recordId && payments[i].paymentStatus === "Pending") {
      sum += Number(payments[i].amount || 0);
    }
  }
  return sum;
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

// Fill KPI cards and all 3 tables on Dashboard
function showDashboard() {
  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const appointments = getList("cwm_appointments", defaultAppointments);
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const details = getList("cwm_service_details", defaultServiceDetails);
  const payments = getList("cwm_payments", defaultPayments);
  const highlightId = localStorage.getItem("cwm_highlight");

  // Count today's non-cancelled appointments
  const today = getTodayDate();
  let todayCount = 0;
  for (let i = 0; i < appointments.length; i++) {
    if (appointments[i].date === today && appointments[i].status !== "Cancelled") {
      todayCount++;
    }
  }

  // Count active (non-completed) repair records and calculate pending balance
  const activeRecords = [];
  let pendingTotal = 0;
  for (let i = 0; i < records.length; i++) {
    if (records[i].jobStatus !== "Completed") {
      activeRecords.push(records[i]);
    }
    const recTotal = getRecordTotal(records[i].id, details);
    const paid = getPaidTotal(records[i].id, payments);
    const pendingLogged = getPendingLoggedTotal(records[i].id, payments);
    pendingTotal += Math.max(Math.max(0, recTotal - paid), pendingLogged);
  }

  document.getElementById("kpiAppointments").textContent = todayCount;
  document.getElementById("kpiJobs").textContent = activeRecords.length;
  document.getElementById("kpiPending").textContent = "RM " + pendingTotal.toFixed(2);

  // 1. Recent appointments table
  if (appointments.length === 0) {
    document.getElementById("appointmentsBody").innerHTML =
      '<tr><td colspan="5" class="empty-cell">No appointments yet.</td></tr>';
  } else {
    let aptRows = "";
    for (let i = 0; i < appointments.length; i++) {
      const a = appointments[i];
      const statusClass = a.status.toLowerCase();
      aptRows += `
        <tr>
          <td>${cleanText(formatDate(a.date))}</td>
          <td>${cleanText(formatTime(a.time))}</td>
          <td><span class="plate-badge">${cleanText(a.regNo)}</span></td>
          <td>${cleanText(a.customerName)}</td>
          <td><span class="status-badge ${statusClass}">${cleanText(a.status)}</span></td>
        </tr>
      `;
    }
    document.getElementById("appointmentsBody").innerHTML = aptRows;
  }

  // 2. Active repair records table
  if (activeRecords.length === 0) {
    document.getElementById("jobCardsBody").innerHTML =
      '<tr><td colspan="4" class="empty-cell">No active repair records yet.</td></tr>';
  } else {
    let recRows = "";
    for (let i = 0; i < activeRecords.length; i++) {
      const r = activeRecords[i];
      const statusClass = r.jobStatus.toLowerCase().replace(/\s+/g, "-");
      recRows += `
        <tr>
          <td class="cell-strong">${cleanText(r.id)}</td>
          <td>
            <div>${cleanText(r.makeModel)}</div>
            <div class="cell-sub">${cleanText(r.regNo)}</div>
          </td>
          <td>${cleanText(r.mechanicName)}</td>
          <td><span class="status-badge ${statusClass}">${cleanText(r.jobStatus)}</span></td>
        </tr>
      `;
    }
    document.getElementById("jobCardsBody").innerHTML = recRows;
  }

  // 3. Recent customers table
  if (customers.length === 0) {
    document.getElementById("recentCustomersBody").innerHTML =
      '<tr><td colspan="3" class="empty-cell">No customers registered yet.</td></tr>';
    return;
  }

  let custRows = "";
  for (let i = 0; i < customers.length; i++) {
    const c = customers[i];
    const cars = getCustomerVehicles(c.id, vehicles);

    let badges = "";
    if (cars.length === 0) {
      badges = '<span class="cell-sub">No vehicle</span>';
    } else {
      for (let k = 0; k < cars.length; k++) {
        badges += `<span class="plate-badge" title="${cleanText(cars[k].year)} ${cleanText(cars[k].makeModel)}">${cleanText(cars[k].regNo)}</span>`;
      }
    }

    const rowClass = c.id === highlightId ? "new-row" : "";
    custRows += `
      <tr class="${rowClass}">
        <td class="cell-strong">${cleanText(c.name)}</td>
        <td>${cleanText(c.phone)}</td>
        <td><div class="plate-list">${badges}</div></td>
      </tr>
    `;
  }

  document.getElementById("recentCustomersBody").innerHTML = custRows;
  localStorage.removeItem("cwm_highlight");
}

function openRegisterModal() {
  document.getElementById("registerForm").reset();
  const errorBox = document.getElementById("registerError");
  errorBox.textContent = "";
  errorBox.classList.remove("show");
  document.getElementById("registerModal").classList.add("open");
  document.getElementById("custName").focus();
}

function closeRegisterModal() {
  document.getElementById("registerModal").classList.remove("open");
}

function showError(message) {
  const errorBox = document.getElementById("registerError");
  errorBox.textContent = message;
  errorBox.classList.add("show");
}

function saveCustomer(event) {
  event.preventDefault();

  const name = document.getElementById("custName").value.trim();
  const phone = document.getElementById("custPhone").value.trim();
  const regNo = document.getElementById("vehPlate").value.trim().toUpperCase();
  const year = parseInt(document.getElementById("vehYear").value, 10);
  const makeModel = document.getElementById("vehModel").value.trim();

  if (!name || !phone || !regNo || !makeModel || isNaN(year)) {
    showError("Please fill in all customer and vehicle fields.");
    return;
  }

  if (year < 1950 || year > 2027) {
    showError("Please enter a valid vehicle year (1950-2027).");
    return;
  }

  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);

  for (let i = 0; i < vehicles.length; i++) {
    if (vehicles[i].regNo.toUpperCase() === regNo) {
      showError("Vehicle " + regNo + " is already registered.");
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
  showDashboard();
  showToast("Registered " + name + " with vehicle " + regNo + ".");
}

document.getElementById("menuBtn").addEventListener("click", toggleMenu);
document.getElementById("backdrop").addEventListener("click", closeMenu);
document.getElementById("openRegisterBtn").addEventListener("click", openRegisterModal);
document.getElementById("cancelRegisterBtn").addEventListener("click", closeRegisterModal);
document.getElementById("registerForm").addEventListener("submit", saveCustomer);

document.getElementById("vehPlate").addEventListener("input", function () {
  this.value = this.value.toUpperCase();
});

document.getElementById("registerModal").addEventListener("click", function (event) {
  if (event.target === this) closeRegisterModal();
});

document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    closeRegisterModal();
    closeMenu();
  }
});

showDashboard();