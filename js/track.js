// Starter fallbacks matching the exact localStorage keys used across all admin pages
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

let activeBoardFilter = "All";
let currentQuery = "";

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

function normalizeCode(text) {
  return String(text || "").replace(/[\s-]+/g, "").toUpperCase();
}

function normalizePhone(text) {
  return String(text || "").replace(/\D/g, "");
}

function formatMoney(amount) {
  return "RM " + Number(amount || 0).toFixed(2);
}

function formatDate(dateString) {
  if (!dateString) return "—";
  const parts = dateString.split("-");
  if (parts.length !== 3) return dateString;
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

function getStatusClass(status) {
  return String(status || "").toLowerCase().replace(/\s+/g, "-");
}

function findById(list, id) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) return list[i];
  }
  return null;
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

function getRecordItems(recordId, details) {
  const items = [];
  for (let i = 0; i < details.length; i++) {
    if (details[i].jobcardId === recordId) {
      items.push(details[i]);
    }
  }
  return items;
}

function isRecordActive(record) {
  return record.jobStatus !== "Completed";
}

function getCalloutMessage(status, paymentStatus) {
  if (status === "Queued") {
    return "Your car is checked in and queued for service. Work has not started yet.";
  }
  if (status === "In progress") {
    return "Your car is currently in progress. Our mechanic is working on it now.";
  }
  if (status === "Waiting for parts") {
    return "Repair is temporarily paused while we wait for replacement parts.";
  }
  if (status === "Completed") {
    return paymentStatus === "Paid"
      ? "Your car is completed and fully paid. Ready for pickup!"
      : "Your car is completed and ready for pickup. Please settle any remaining balance at the counter.";
  }
  return "Your car is currently not in progress.";
}

function buildStepperHtml(jobStatus) {
  let step1Class = "track-step";
  let step2Class = "track-step";
  let step3Class = "track-step";
  let step2Label = "In progress";
  let step2Note = "Inspection & repair";

  if (jobStatus === "Queued") {
    step1Class += " current";
  } else if (jobStatus === "In progress") {
    step1Class += " done";
    step2Class += " current";
  } else if (jobStatus === "Waiting for parts") {
    step1Class += " done";
    step2Class += " paused";
    step2Label = "Waiting for parts";
    step2Note = "Paused for parts";
  } else if (jobStatus === "Completed") {
    step1Class += " all-done";
    step2Class += " all-done";
    step3Class += " all-done";
  }

  return `
    <div class="progress-track">
      <div class="${step1Class}">
        <div class="step-dot">${jobStatus === "Queued" ? "1" : "✓"}</div>
        <div class="step-label">Queued</div>
        <div class="step-note">Checked in</div>
      </div>
      <div class="${step2Class}">
        <div class="step-dot">${jobStatus === "Completed" ? "✓" : "2"}</div>
        <div class="step-label">${cleanText(step2Label)}</div>
        <div class="step-note">${cleanText(step2Note)}</div>
      </div>
      <div class="${step3Class}">
        <div class="step-dot">${jobStatus === "Completed" ? "✓" : "3"}</div>
        <div class="step-label">Completed</div>
        <div class="step-note">Ready for pickup</div>
      </div>
    </div>
  `;
}

function buildRecordDetailHtml(record, details, payments, mechanics) {
  const mechanic = findById(mechanics, record.mechanicId);
  const mechanicName = mechanic ? mechanic.name : (record.mechanicName || "Unassigned");
  const items = getRecordItems(record.id, details);
  const total = getRecordTotal(record.id, details);
  const paid = getPaidTotal(record.id, payments);
  const balance = Math.max(0, total - paid);
  const statusClass = getStatusClass(record.jobStatus);
  const payClass =
    record.paymentStatus === "Paid" ? "paid" : (record.paymentStatus === "Partial" ? "partial" : "pending");

  let itemRows = "";
  if (items.length === 0) {
    itemRows = '<tr><td colspan="4" class="empty-cell">No service items added yet.</td></tr>';
  } else {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const lineTotal = Number(item.quantity || 0) * Number(item.unitPrice || 0);
      itemRows += `
        <tr>
          <td>${cleanText(item.serviceName)}</td>
          <td>${cleanText(item.quantity)}</td>
          <td>${formatMoney(item.unitPrice)}</td>
          <td class="text-right cell-strong">${formatMoney(lineTotal)}</td>
        </tr>
      `;
    }
  }

  return `
    <div class="record-block">
      <div class="record-block-head">
        <span class="record-id-tag">Repair Record ${cleanText(record.id)}</span>
        <span class="status-badge ${statusClass}">${cleanText(record.jobStatus)}</span>
      </div>

      ${buildStepperHtml(record.jobStatus)}

      <div class="status-callout ${statusClass}">
        ${cleanText(getCalloutMessage(record.jobStatus, record.paymentStatus))}
      </div>

      <div class="info-grid">
        <div class="info-box">
          <div class="info-label">Record ID</div>
          <div class="info-value">${cleanText(record.id)}</div>
        </div>
        <div class="info-box">
          <div class="info-label">Mechanic</div>
          <div class="info-value">${cleanText(mechanicName)}</div>
        </div>
        <div class="info-box">
          <div class="info-label">Open date</div>
          <div class="info-value">${cleanText(formatDate(record.openDate))}</div>
        </div>
        <div class="info-box">
          <div class="info-label">Completion date</div>
          <div class="info-value">${cleanText(record.completionDate ? formatDate(record.completionDate) : "—")}</div>
        </div>
      </div>

      <div class="notes-grid">
        <div class="note-box">
          <div class="note-title">Diagnosis</div>
          <div class="note-text">${cleanText(record.diagnosis || "No diagnosis recorded yet.")}</div>
        </div>
        <div class="note-box">
          <div class="note-title">Repair notes</div>
          <div class="note-text">${cleanText(record.repairNotes || "No repair notes yet.")}</div>
        </div>
      </div>

      <div class="subsection-title">Service items</div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Service</th>
              <th>Qty</th>
              <th>Unit price</th>
              <th class="text-right">Total</th>
            </tr>
          </thead>
          <tbody>${itemRows}</tbody>
        </table>
      </div>

      <div class="payment-summary">
        <div class="payment-metrics">
          <div>
            <div class="metric-label">Total billed</div>
            <div class="metric-val">${formatMoney(total)}</div>
          </div>
          <div>
            <div class="metric-label">Paid</div>
            <div class="metric-val">${formatMoney(paid)}</div>
          </div>
          <div>
            <div class="metric-label">Balance</div>
            <div class="metric-val ${balance > 0 ? "balance" : "clear"}">${formatMoney(balance)}</div>
          </div>
        </div>
        <span class="status-badge ${payClass}">Payment: ${cleanText(record.paymentStatus)}</span>
      </div>
    </div>
  `;
}

function buildVehicleCardHtml(vehicle, owner, records, appointments, details, payments, mechanics, focusedRecordId) {
  // Gather records belonging to this vehicle
  const vehicleRecords = [];
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const matchById = vehicle.id && r.vehicleId === vehicle.id;
    const matchByPlate = normalizeCode(r.regNo) === normalizeCode(vehicle.regNo);
    if (matchById || matchByPlate) {
      vehicleRecords.push(r);
    }
  }

  // Sort active records first, then newest open date
  vehicleRecords.sort(function (a, b) {
    const aActive = isRecordActive(a) ? 0 : 1;
    const bActive = isRecordActive(b) ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    return String(b.openDate || "").localeCompare(String(a.openDate || ""));
  });

  // Determine the main repair record to expand
  let primaryRecord = null;
  if (focusedRecordId) {
    primaryRecord = findById(vehicleRecords, focusedRecordId);
  }
  if (!primaryRecord && vehicleRecords.length > 0) {
    primaryRecord = vehicleRecords[0];
  }

  // Gather active (non-opened, non-completed, non-cancelled) appointments
  const upcomingAppointments = [];
  for (let i = 0; i < appointments.length; i++) {
    const a = appointments[i];
    const sameVehicle = (vehicle.id && a.vehicleId === vehicle.id) || normalizeCode(a.regNo) === normalizeCode(vehicle.regNo);
    if (sameVehicle && !a.jobOpened && (a.status === "Booked" || a.status === "Arrived")) {
      upcomingAppointments.push(a);
    }
  }

  // Top-right badge summarizing current state
  let badgeClass = "idle";
  let badgeLabel = "Not in progress";
  if (primaryRecord && isRecordActive(primaryRecord)) {
    badgeClass = getStatusClass(primaryRecord.jobStatus);
    badgeLabel = primaryRecord.jobStatus;
  } else if (upcomingAppointments.length > 0) {
    badgeClass = getStatusClass(upcomingAppointments[0].status);
    badgeLabel = upcomingAppointments[0].status;
  } else if (primaryRecord && primaryRecord.jobStatus === "Completed") {
    badgeClass = "completed";
    badgeLabel = "Completed";
  }

  const ownerLine = owner ? owner.name : (primaryRecord ? primaryRecord.customerName : "Customer");
  const yearText = vehicle.year ? vehicle.year + " " : "";

  let bodyHtml = "";

  // Case 1: Has a primary repair record (in progress OR completed)
  if (primaryRecord) {
    bodyHtml += buildRecordDetailHtml(primaryRecord, details, payments, mechanics);
  }

  // Upcoming appointments (shown whether there is no repair yet or a past completed job)
  if (upcomingAppointments.length > 0) {
    bodyHtml += '<div class="subsection-title">Upcoming appointment</div>';
    for (let i = 0; i < upcomingAppointments.length; i++) {
      const a = upcomingAppointments[i];
      const aptClass = getStatusClass(a.status);
      bodyHtml += `
        <div class="appointment-box">
          <div>
            <div class="cell-strong">${cleanText(formatDate(a.date))} at ${cleanText(formatTime(a.time))}</div>
            <div class="cell-sub">Complaint: ${cleanText(a.complaint)}</div>
          </div>
          <span class="status-badge ${aptClass}">${cleanText(a.status)}</span>
        </div>
      `;
    }
  }

  // Case 2: No repair record AND no upcoming appointment
  if (!primaryRecord && upcomingAppointments.length === 0) {
    bodyHtml += `
      <div class="status-callout idle">
        Your vehicle is registered with us and is <strong>not currently in progress</strong>. Book an appointment or visit the workshop if you need a service.
      </div>
    `;
  }

  // Past/additional repair records (compact list)
  if (vehicleRecords.length > 1) {
    bodyHtml += '<div class="subsection-title">Other repair records</div>';
    for (let i = 0; i < vehicleRecords.length; i++) {
      const r = vehicleRecords[i];
      if (primaryRecord && r.id === primaryRecord.id) continue;
      const rTotal = getRecordTotal(r.id, details);
      const rClass = getStatusClass(r.jobStatus);
      bodyHtml += `
        <div class="history-item">
          <div>
            <div class="history-main">${cleanText(r.id)} — ${formatMoney(rTotal)}</div>
            <div class="history-sub">Opened ${cleanText(formatDate(r.openDate))}${r.completionDate ? " · Completed " + cleanText(formatDate(r.completionDate)) : ""}</div>
          </div>
          <span class="status-badge ${rClass}">${cleanText(r.jobStatus)}</span>
        </div>
      `;
    }
  }

  return `
    <article class="card">
      <div class="vehicle-card-head">
        <div>
          <span class="plate-badge">${cleanText(vehicle.regNo)}</span>
          <h2 class="vehicle-title">${cleanText(yearText + (vehicle.makeModel || "Vehicle"))}</h2>
          <p class="vehicle-meta">Owner: ${cleanText(ownerLine)}</p>
        </div>
        <span class="status-badge ${badgeClass}">${cleanText(badgeLabel)}</span>
      </div>
      ${bodyHtml}
    </article>
  `;
}

function showLookupError(message) {
  const box = document.getElementById("lookupError");
  box.textContent = message;
  box.classList.add("show");
}

function clearLookupError() {
  const box = document.getElementById("lookupError");
  box.textContent = "";
  box.classList.remove("show");
}

function runLookup(rawQuery, showFeedback) {
  const query = String(rawQuery || "").trim();
  const normCode = normalizeCode(query);
  const normDigits = normalizePhone(query);
  const resultsEl = document.getElementById("resultsSection");
  const guideEl = document.getElementById("guideSection");
  const clearBtn = document.getElementById("clearSearchBtn");

  clearLookupError();

  if (!query || (!normCode && !normDigits)) {
    currentQuery = "";
    resultsEl.hidden = true;
    resultsEl.innerHTML = "";
    guideEl.hidden = false;
    clearBtn.hidden = true;
    if (showFeedback) {
      showLookupError("Please enter your vehicle registration number, phone number, or repair record ID.");
    }
    return;
  }

  currentQuery = query;
  clearBtn.hidden = false;

  const customers = getList("cwm_customers", defaultCustomers);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const appointments = getList("cwm_appointments", defaultAppointments);
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const details = getList("cwm_service_details", defaultServiceDetails);
  const payments = getList("cwm_payments", defaultPayments);

  const matchedVehicles = [];
  const seenKeys = {};
  let focusedRecordId = null;

  function addUniqueVehicle(v, owner) {
    const key = v.id || normalizeCode(v.regNo);
    if (seenKeys[key]) return;
    seenKeys[key] = true;
    matchedVehicles.push({ vehicle: v, owner: owner });
  }

  // 1. Exact match by Repair Record ID (e.g. RR-3483)
  if (normCode) {
    for (let i = 0; i < records.length; i++) {
      if (normalizeCode(records[i].id) === normCode) {
        focusedRecordId = records[i].id;
        let veh = findById(vehicles, records[i].vehicleId);
        if (!veh) {
          veh = {
            id: records[i].vehicleId,
            regNo: records[i].regNo,
            year: "",
            makeModel: records[i].makeModel,
            customerId: records[i].customerId
          };
        }
        const owner = findById(customers, veh.customerId) || { name: records[i].customerName };
        addUniqueVehicle(veh, owner);
      }
    }
  }

  // 2. Exact match by Vehicle Registration Number (e.g. TCQ3641)
  if (matchedVehicles.length === 0 && normCode) {
    for (let i = 0; i < vehicles.length; i++) {
      if (normalizeCode(vehicles[i].regNo) === normCode) {
        const owner = findById(customers, vehicles[i].customerId);
        addUniqueVehicle(vehicles[i], owner);
      }
    }
  }

  // 3. Exact match by Customer Phone Number (shows all cars owned by that customer)
  if (matchedVehicles.length === 0 && normDigits.length >= 7) {
    for (let i = 0; i < customers.length; i++) {
      if (normalizePhone(customers[i].phone) === normDigits) {
        for (let j = 0; j < vehicles.length; j++) {
          if (vehicles[j].customerId === customers[i].id) {
            addUniqueVehicle(vehicles[j], customers[i]);
          }
        }
      }
    }
  }

  if (matchedVehicles.length === 0) {
    resultsEl.hidden = true;
    resultsEl.innerHTML = "";
    guideEl.hidden = false;
    showLookupError(
      'No vehicle found for "' + query + '". Please enter your full registration number (e.g. TCQ3641), phone number, or repair record ID.'
    );
    return;
  }

  let html = `
    <div class="result-summary-bar">
      <span>Showing ${matchedVehicles.length} vehicle${matchedVehicles.length > 1 ? "s" : ""} matching "${cleanText(query)}"</span>
    </div>
  `;

  for (let i = 0; i < matchedVehicles.length; i++) {
    html += buildVehicleCardHtml(
      matchedVehicles[i].vehicle,
      matchedVehicles[i].owner,
      records,
      appointments,
      details,
      payments,
      mechanics,
      focusedRecordId
    );
  }

  resultsEl.innerHTML = html;
  resultsEl.hidden = false;
  guideEl.hidden = true;
}

// Privacy-safe Live Workshop Board (plate, model, ref, mechanic, date, status ONLY)
function renderBoard() {
  const appointments = getList("cwm_appointments", defaultAppointments);
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const vehicles = getList("cwm_vehicles", defaultVehicles);

  const items = [];

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const vehicle = findById(vehicles, r.vehicleId);
    const mechanic = findById(mechanics, r.mechanicId);

    items.push({
      kind: "record",
      regNo: vehicle ? vehicle.regNo : r.regNo,
      makeModel: vehicle ? vehicle.makeModel : r.makeModel,
      ref: r.id,
      mechanic: mechanic ? mechanic.name : (r.mechanicName || "Unassigned"),
      dateText: formatDate(r.jobStatus === "Completed" && r.completionDate ? r.completionDate : r.openDate),
      sortDate: r.openDate || "",
      status: r.jobStatus,
      priority: r.jobStatus === "In progress" ? 1 : (r.jobStatus === "Waiting for parts" ? 2 : (r.jobStatus === "Queued" ? 3 : 5))
    });
  }

  for (let i = 0; i < appointments.length; i++) {
    const a = appointments[i];
    if (a.jobOpened || a.status === "Completed" || a.status === "Cancelled") continue;
    const vehicle = findById(vehicles, a.vehicleId);

    items.push({
      kind: "appointment",
      regNo: vehicle ? vehicle.regNo : a.regNo,
      makeModel: vehicle ? vehicle.makeModel : a.makeModel,
      ref: "Appointment",
      mechanic: "—",
      dateText: formatDate(a.date) + " " + formatTime(a.time),
      sortDate: a.date || "",
      status: a.status,
      priority: 4
    });
  }

  items.sort(function (a, b) {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return b.sortDate.localeCompare(a.sortDate);
  });

  let rows = "";
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (activeBoardFilter === "Appointments" && item.kind !== "appointment") continue;
    if (
      activeBoardFilter !== "All" &&
      activeBoardFilter !== "Appointments" &&
      item.status !== activeBoardFilter
    ) {
      continue;
    }

    const statusClass = getStatusClass(item.status);
    rows += `
      <tr>
        <td>
          <span class="plate-badge">${cleanText(item.regNo)}</span>
          <div class="cell-sub">${cleanText(item.makeModel)}</div>
        </td>
        <td class="cell-strong">${cleanText(item.ref)}</td>
        <td>${cleanText(item.mechanic)}</td>
        <td>${cleanText(item.dateText)}</td>
        <td><span class="status-badge ${statusClass}">${cleanText(item.status)}</span></td>
      </tr>
    `;
  }

  if (rows === "") {
    const msg =
      activeBoardFilter === "All"
        ? "No vehicles currently in the workshop. Use the search bar above to check any registered plate."
        : "No vehicles with status \"" + cleanText(activeBoardFilter) + "\".";
    rows = `<tr><td colspan="5" class="empty-cell">${msg}</td></tr>`;
  }

  document.getElementById("boardBody").innerHTML = rows;

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  document.getElementById("lastUpdated").textContent = "Updated " + hh + ":" + mm + ":" + ss;
}

function refreshAll(showNotice) {
  renderBoard();
  if (currentQuery) {
    runLookup(currentQuery, false);
  }
  if (showNotice) {
    showToast("Status refreshed.");
  }
}

function showToast(message) {
  const box = document.getElementById("toastBox");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  box.appendChild(toast);

  setTimeout(function () {
    toast.remove();
  }, 2600);
}

// Form events
document.getElementById("lookupForm").addEventListener("submit", function (event) {
  event.preventDefault();
  runLookup(document.getElementById("lookupInput").value, true);
});

document.getElementById("clearSearchBtn").addEventListener("click", function () {
  document.getElementById("lookupInput").value = "";
  runLookup("", false);
  document.getElementById("lookupInput").focus();
});

document.getElementById("refreshBtn").addEventListener("click", function () {
  refreshAll(true);
});

// Board filter tabs
const filterButtons = document.querySelectorAll("#boardFilters .filter-tab");
for (let i = 0; i < filterButtons.length; i++) {
  filterButtons[i].addEventListener("click", function () {
    for (let j = 0; j < filterButtons.length; j++) {
      filterButtons[j].classList.remove("active");
    }
    this.classList.add("active");
    activeBoardFilter = this.getAttribute("data-filter");
    renderBoard();
  });
}

// Auto-update immediately when staff update Repair Records, Appointments, or Payments in another tab
window.addEventListener("storage", function (event) {
  if (event.key && event.key.indexOf("cwm_") === 0) {
    refreshAll(false);
  }
});

// Initial render
renderBoard();

// Optional URL lookup support: track.html?q=TCQ3641
const params = new URLSearchParams(window.location.search);
const preset = params.get("q") || params.get("plate") || params.get("recordId");
if (preset) {
  document.getElementById("lookupInput").value = preset;
  runLookup(preset, false);
}