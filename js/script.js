// Starter fallbacks matching the exact localStorage keys used across all pages
const defaultCustomers = [
  { id: "cust-1", name: "Haikal", phone: "1688062510" }
];

const defaultVehicles = [
  { id: "veh-1", customerId: "cust-1", regNo: "TCQ3641", year: 2023, makeModel: "Ferrari" }
];

const defaultMechanics = [
  { id: "mech-1", name: "Azman", phone: "013-2214450", specialization: "Engine & General" },
  { id: "mech-2", name: "Hafiz", phone: "019-7741289", specialization: "Brakes & Suspension" },
  { id: "mech-3", name: "Kumar", phone: "012-6653391", specialization: "Aircond & Electrical" },
  { id: "mech-4", name: "Lim Wei", phone: "016-8892044", specialization: "Transmission & Diagnostics" }
];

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

function cleanText(text) {
  return String(text || "")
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

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function formatHeroDate() {
  const now = new Date();
  const days = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const months = [
    "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
    "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
  ];
  return days[now.getDay()] + ", " + now.getDate() + " " + months[now.getMonth()] + " " + now.getFullYear();
}

function formatDate(dateString) {
  if (!dateString) return "—";
  const parts = dateString.split("-");
  if (parts.length !== 3) return dateString;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return parseInt(parts[2], 10) + " " + months[parseInt(parts[1], 10) - 1] + " " + parts[0];
}

function formatTime(timeString) {
  if (!timeString) return "—";
  const parts = timeString.split(":");
  let hour = parseInt(parts[0], 10);
  const period = hour >= 12 ? "pm" : "am";
  if (hour === 0) hour = 12;
  else if (hour > 12) hour = hour - 12;
  return hour + ":" + parts[1] + " " + period;
}

function getStatusClass(status) {
  return String(status || "").toLowerCase().replace(/\s+/g, "-");
}

function getRecordTotal(recordId, details) {
  let total = 0;
  for (let i = 0; i < details.length; i++) {
    if (details[i].jobcardId === recordId) {
      total += Number(details[i].quantity || 0) * Number(details[i].unitPrice || 0);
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

function renderDashboard() {
  document.getElementById("heroDate").textContent = formatHeroDate();

  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const appointments = getList("cwm_appointments", defaultAppointments);
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const details = getList("cwm_service_details", defaultServiceDetails);
  const payments = getList("cwm_payments", defaultPayments);

  const today = getTodayDate();

  // 1. Stat cards
  let todayCount = 0;
  for (let i = 0; i < appointments.length; i++) {
    if (appointments[i].date === today && appointments[i].status !== "Cancelled") {
      todayCount++;
    }
  }

  let activeCount = 0;
  let pendingTotal = 0;
  for (let i = 0; i < records.length; i++) {
    if (records[i].jobStatus !== "Completed") {
      activeCount++;
    }
    const billed = getRecordTotal(records[i].id, details);
    const paid = getPaidTotal(records[i].id, payments);
    pendingTotal += Math.max(0, billed - paid);
  }

  document.getElementById("todayAppointmentsCount").textContent = todayCount;
  document.getElementById("activeRepairsCount").textContent = activeCount;
  document.getElementById("pendingPaymentsTotal").textContent = formatMoney(pendingTotal);

  // 2. Recent appointments (newest 5)
  const sortedAppointments = appointments.slice().sort(function (a, b) {
    const dateDiff = String(b.date || "").localeCompare(String(a.date || ""));
    if (dateDiff !== 0) return dateDiff;
    return String(b.time || "").localeCompare(String(a.time || ""));
  });

  let aptRows = "";
  const aptLimit = Math.min(5, sortedAppointments.length);
  for (let i = 0; i < aptLimit; i++) {
    const a = sortedAppointments[i];
    const vehicle = findById(vehicles, a.vehicleId);
    const owner = vehicle ? findById(customers, vehicle.customerId) : null;
    const regNo = vehicle ? vehicle.regNo : a.regNo;
    const customerName = owner ? owner.name : a.customerName;
    const statusClass = getStatusClass(a.status);

    aptRows += `
      <tr>
        <td>${cleanText(formatDate(a.date))}</td>
        <td>${cleanText(formatTime(a.time))}</td>
        <td><span class="plate-badge">${cleanText(regNo)}</span></td>
        <td>${cleanText(customerName)}</td>
        <td><span class="status-badge ${statusClass}">${cleanText(a.status)}</span></td>
      </tr>
    `;
  }

  if (aptRows === "") {
    aptRows = '<tr><td colspan="5" class="empty-cell">No appointments yet.</td></tr>';
  }
  document.getElementById("recentAppointmentsBody").innerHTML = aptRows;

  // 3. Active repair records (up to 5 non-completed records)
  const activeRecords = [];
  for (let i = 0; i < records.length; i++) {
    if (records[i].jobStatus !== "Completed") {
      activeRecords.push(records[i]);
    }
  }

  let repairRows = "";
  const repairLimit = Math.min(5, activeRecords.length);
  for (let i = 0; i < repairLimit; i++) {
    const r = activeRecords[i];
    const vehicle = findById(vehicles, r.vehicleId);
    const mechanic = findById(mechanics, r.mechanicId);
    const regNo = vehicle ? vehicle.regNo : r.regNo;
    const makeModel = vehicle ? vehicle.makeModel : r.makeModel;
    const mechanicName = mechanic ? mechanic.name : (r.mechanicName || "Unassigned");
    const statusClass = getStatusClass(r.jobStatus);

    repairRows += `
      <tr>
        <td class="cell-strong">${cleanText(r.id)}</td>
        <td>
          <div>${cleanText(makeModel)}</div>
          <div class="cell-sub">${cleanText(regNo)}</div>
        </td>
        <td>${cleanText(mechanicName)}</td>
        <td><span class="status-badge ${statusClass}">${cleanText(r.jobStatus)}</span></td>
      </tr>
    `;
  }

  if (repairRows === "") {
    repairRows = '<tr><td colspan="4" class="empty-cell">No active repair records.</td></tr>';
  }
  document.getElementById("activeRepairsBody").innerHTML = repairRows;

  // 4. Recent customers (up to 5)
  let customerRows = "";
  const custLimit = Math.min(5, customers.length);
  for (let i = 0; i < custLimit; i++) {
    const c = customers[i];
    const plates = [];
    for (let j = 0; j < vehicles.length; j++) {
      if (vehicles[j].customerId === c.id) {
        plates.push(`<span class="plate-badge">${cleanText(vehicles[j].regNo)}</span>`);
      }
    }
    const platesHtml = plates.length > 0
      ? `<div class="plate-list">${plates.join("")}</div>`
      : '<span class="cell-sub">No vehicle</span>';

    customerRows += `
      <tr>
        <td class="cell-strong">${cleanText(c.name)}</td>
        <td>${cleanText(c.phone)}</td>
        <td>${platesHtml}</td>
      </tr>
    `;
  }

  if (customerRows === "") {
    customerRows = '<tr><td colspan="3" class="empty-cell">No customers registered yet.</td></tr>';
  }
  document.getElementById("recentCustomersBody").innerHTML = customerRows;
}

// Mobile sidebar toggle
function toggleMenu() {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("backdrop").classList.toggle("open");
}

function closeMenu() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("backdrop").classList.remove("open");
}

document.getElementById("menuBtn").addEventListener("click", toggleMenu);
document.getElementById("backdrop").addEventListener("click", closeMenu);

document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closeMenu();
  }
});

// Auto-update when Appointments, Repair Records, Customers, or Payments change in another tab
window.addEventListener("storage", function (e) {
  if (e.key && e.key.indexOf("cwm_") === 0) {
    renderDashboard();
  }
});

renderDashboard();