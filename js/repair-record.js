// Starter data shown if localStorage is empty
const defaultCustomers = [
  { id: "cust-1", name: "Haikal", phone: "1688062510" }
];

const defaultVehicles = [
  { id: "veh-1", customerId: "cust-1", regNo: "TCQ3641", year: 2023, makeModel: "Ferrari" }
];

const defaultAppointments = [];

// Starter mechanics matching the Mechanic class
const defaultMechanics = [
  { id: "mech-1", name: "Azman", phone: "013-2214450", specialization: "Engine & General" },
  { id: "mech-2", name: "Hafiz", phone: "019-7741289", specialization: "Brakes & Suspension" },
  { id: "mech-3", name: "Kumar", phone: "012-6653391", specialization: "Aircond & Electrical" },
  { id: "mech-4", name: "Lim Wei", phone: "016-8892044", specialization: "Transmission & Diagnostics" }
];

// Starter services matching the Service class
const defaultServices = [
  { id: "srv-1", name: "Aircond service", description: "Aircond check and basic service", standardPrice: 40.00 },
  { id: "srv-2", name: "Engine oil service", description: "Engine oil and filter replacement", standardPrice: 120.00 },
  { id: "srv-3", name: "Brake inspection", description: "Front and rear brake inspection", standardPrice: 60.00 },
  { id: "srv-4", name: "General inspection", description: "Safety and fluid check", standardPrice: 35.00 }
];

// Starts empty so Dashboard stays at 0 / RM 0.00 until records are added
const defaultRepairRecords = [];
const defaultServiceDetails = [];
const defaultPayments = [];

let activeRecordId = null;
let deleteRecordId = null;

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

function getStatusClass(status) {
  return String(status || "").toLowerCase().replace(/\s+/g, "-");
}

// Generate a unique Repair Record ID (e.g. RR-3483)
function generateRecordId(records) {
  let id = "";
  let exists = true;
  while (exists) {
    id = "RR-" + Math.floor(1000 + Math.random() * 9000);
    exists = findById(records, id) !== null;
  }
  return id;
}

// Sum all service items linked to one repair record (ServiceDetails)
function getRecordTotal(recordId, details) {
  let total = 0;
  for (let i = 0; i < details.length; i++) {
    if (details[i].jobcardId === recordId) {
      total += details[i].quantity * details[i].unitPrice;
    }
  }
  return total;
}

// Sum all Paid transactions linked to one repair record
function getPaidTotal(recordId, payments) {
  let sum = 0;
  for (let i = 0; i < payments.length; i++) {
    if (payments[i].jobcardId === recordId && payments[i].paymentStatus === "Paid") {
      sum += Number(payments[i].amount || 0);
    }
  }
  return sum;
}

// Keep RepairRecord.paymentStatus synced whenever ServiceDetails change
function syncRepairRecordPaymentStatus(recordId) {
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const details = getList("cwm_service_details", defaultServiceDetails);
  const payments = getList("cwm_payments", defaultPayments);
  const record = findById(records, recordId);
  if (!record) return;

  const recordTotal = getRecordTotal(recordId, details);
  const paidTotal = getPaidTotal(recordId, payments);

  if ((recordTotal > 0 && paidTotal >= recordTotal) || (recordTotal === 0 && paidTotal > 0)) {
    record.paymentStatus = "Paid";
  } else if (paidTotal > 0) {
    record.paymentStatus = "Partial";
  } else {
    record.paymentStatus = "Pending";
  }

  saveList("cwm_repair_records", records);
}

// Keep linked Appointment status synced when RepairRecord finishes or reopens
function syncAppointmentStatus(appointmentId, jobStatus, previousJobStatus) {
  if (!appointmentId) return;
  const appointments = getList("cwm_appointments", defaultAppointments);
  const apt = findById(appointments, appointmentId);
  if (!apt) return;

  if (jobStatus === "Completed") {
    apt.status = "Completed";
    saveList("cwm_appointments", appointments);
  } else if (previousJobStatus === "Completed" && apt.status === "Completed") {
    apt.status = "Arrived";
    saveList("cwm_appointments", appointments);
  }
}

// Build inline job status dropdown right inside each table row
function buildJobStatusDropdown(recordId, currentStatus) {
  const statuses = ["Queued", "In progress", "Waiting for parts", "Completed"];
  const statusClass = getStatusClass(currentStatus);
  let options = "";

  for (let i = 0; i < statuses.length; i++) {
    const selected = statuses[i] === currentStatus ? "selected" : "";
    options += `<option value="${statuses[i]}" ${selected}>${statuses[i]}</option>`;
  }

  return `<select class="status-select ${statusClass}" aria-label="Job status for ${cleanText(recordId)}" onchange="updateJobStatus('${cleanText(recordId)}', this.value)">${options}</select>`;
}

// Update job status directly from the table row dropdown
function updateJobStatus(recordId, newStatus) {
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const record = findById(records, recordId);
  if (!record) return;

  const previousStatus = record.jobStatus;
  record.jobStatus = newStatus;

  if (newStatus === "Completed" && !record.completionDate) {
    record.completionDate = getTodayDate();
  } else if (newStatus !== "Completed" && previousStatus === "Completed") {
    record.completionDate = "";
  }

  saveList("cwm_repair_records", records);
  syncAppointmentStatus(record.appointmentId, newStatus, previousStatus);

  if (activeRecordId === record.id) {
    document.getElementById("detailStatus").value = newStatus;
    document.getElementById("detailCompletionDate").value = record.completionDate || "";
  }

  localStorage.setItem("cwm_highlight_record", record.id);
  showRecords();
  showToast(record.id + " status updated to " + newStatus + ".");
}

// Jump straight to Payments page with this repair record pre-selected
function goToPayment(recordId) {
  window.location.href = "payment.html?jobcardId=" + encodeURIComponent(recordId);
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

function showError(elementId, message) {
  const box = document.getElementById(elementId);
  box.textContent = message;
  box.classList.add("show");
}

function clearError(elementId) {
  const box = document.getElementById(elementId);
  box.textContent = "";
  box.classList.remove("show");
}

// Load mechanics WITH specialization from cwm_mechanics
function fillMechanicDropdown(selectId, selectedId, includePlaceholder) {
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const select = document.getElementById(selectId);

  if (mechanics.length === 0) {
    select.innerHTML = '<option value="">No mechanics yet (add one on Mechanics page)</option>';
    return;
  }

  let options = includePlaceholder ? '<option value="">Select mechanic</option>' : "";
  for (let i = 0; i < mechanics.length; i++) {
    const m = mechanics[i];
    const selected = m.id === selectedId ? "selected" : "";
    const specText = m.specialization ? " — " + m.specialization : "";
    options += `<option value="${cleanText(m.id)}" ${selected}>${cleanText(m.name)}${cleanText(specText)}</option>`;
  }
  select.innerHTML = options;
}

function fillAppointmentDropdown(preselectedAptId) {
  const appointments = getList("cwm_appointments", defaultAppointments);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const customers = getList("cwm_customers", defaultCustomers);
  const select = document.getElementById("aptSelect");

  let options = "";
  for (let i = 0; i < appointments.length; i++) {
    const a = appointments[i];
    if (a.jobOpened && a.id !== preselectedAptId) continue;

    const vehicle = findById(vehicles, a.vehicleId);
    const owner = vehicle ? findById(customers, vehicle.customerId) : null;
    const regNo = vehicle ? vehicle.regNo : a.regNo;
    const customerName = owner ? owner.name : a.customerName;
    const selected = a.id === preselectedAptId ? "selected" : "";

    options += `<option value="${cleanText(a.id)}" ${selected}>${cleanText(formatDate(a.date))} ${cleanText(formatTime(a.time))} - ${cleanText(regNo)} (${cleanText(customerName)})</option>`;
  }

  if (options === "") {
    options = '<option value="">No available appointments (book one first)</option>';
  }
  select.innerHTML = options;
}

function fillServiceDropdown() {
  const services = getList("cwm_services", defaultServices);
  const select = document.getElementById("serviceSelect");
  let options = "";

  for (let i = 0; i < services.length; i++) {
    const s = services[i];
    options += `<option value="${cleanText(s.id)}">${cleanText(s.name)} — ${formatMoney(s.standardPrice)}</option>`;
  }
  select.innerHTML = options;
}

// Draw the main Repair Records table
function showRecords() {
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const details = getList("cwm_service_details", defaultServiceDetails);
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const customers = getList("cwm_customers", defaultCustomers);
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const statusFilter = document.getElementById("statusFilter").value;
  const highlightId = localStorage.getItem("cwm_highlight_record");

  let rows = "";

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const vehicle = findById(vehicles, r.vehicleId);
    const owner = vehicle ? findById(customers, vehicle.customerId) : null;
    const mechanic = findById(mechanics, r.mechanicId);

    const regNo = vehicle ? vehicle.regNo : r.regNo;
    const makeModel = vehicle ? vehicle.makeModel : r.makeModel;
    const customerName = owner ? owner.name : r.customerName;
    const mechanicName = mechanic ? mechanic.name : (r.mechanicName || "Unassigned");
    const mechanicSpec = mechanic ? (mechanic.specialization || "") : "";
    const total = getRecordTotal(r.id, details);

    if (statusFilter !== "All" && r.jobStatus !== statusFilter) {
      continue;
    }

    if (search !== "") {
      const matches =
        r.id.toLowerCase().includes(search) ||
        regNo.toLowerCase().includes(search) ||
        makeModel.toLowerCase().includes(search) ||
        customerName.toLowerCase().includes(search) ||
        mechanicName.toLowerCase().includes(search) ||
        mechanicSpec.toLowerCase().includes(search);

      if (!matches) continue;
    }

    const rowClass = r.id === highlightId ? "new-row" : "";
    const paymentClass =
      r.paymentStatus === "Paid" ? "paid" : (r.paymentStatus === "Partial" ? "partial" : "pending");

    rows += `
      <tr class="${rowClass}">
        <td class="cell-strong">${cleanText(r.id)}</td>
        <td>
          <div>${cleanText(makeModel)}</div>
          <div class="cell-sub">${cleanText(regNo)}</div>
        </td>
        <td>${cleanText(customerName)}</td>
        <td>
          <div>${cleanText(mechanicName)}</div>
          ${mechanicSpec ? `<div class="cell-sub">${cleanText(mechanicSpec)}</div>` : ""}
        </td>
        <td>${formatMoney(total)}</td>
        <td><span class="status-badge ${paymentClass}">${cleanText(r.paymentStatus)}</span></td>
        <td>${buildJobStatusDropdown(r.id, r.jobStatus)}</td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-open btn-sm" onclick="openDetailModal('${cleanText(r.id)}')">Open</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="goToPayment('${cleanText(r.id)}')">Pay</button>
            <button type="button" class="btn btn-danger-outline btn-sm" onclick="openDeleteModal('${cleanText(r.id)}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }

  if (rows === "") {
    rows = '<tr><td colspan="8" class="empty-cell">No repair records found.</td></tr>';
  }

  document.getElementById("recordsBody").innerHTML = rows;
  localStorage.removeItem("cwm_highlight_record");
}

// New Repair Record Modal
function openNewModal(preselectedAptId) {
  document.getElementById("newRecordForm").reset();
  clearError("newRecordError");
  fillAppointmentDropdown(preselectedAptId);
  fillMechanicDropdown("newMechanicSelect", "", true);
  document.getElementById("newOpenDate").value = getTodayDate();
  document.getElementById("newJobStatus").value = "Queued";
  document.getElementById("newRecordModal").classList.add("open");
  document.getElementById("aptSelect").focus();
}

function closeNewModal() {
  document.getElementById("newRecordModal").classList.remove("open");
}

function saveNewRecord(event) {
  event.preventDefault();
  clearError("newRecordError");

  const aptId = document.getElementById("aptSelect").value;
  const mechanicId = document.getElementById("newMechanicSelect").value;
  const openDate = document.getElementById("newOpenDate").value;
  const jobStatus = document.getElementById("newJobStatus").value;

  if (!aptId) {
    showError("newRecordError", "Please book an appointment first on the Appointments page.");
    return;
  }

  if (!mechanicId) {
    showError("newRecordError", "Please assign a mechanic (add one first on the Mechanics page if empty).");
    return;
  }

  if (!openDate) {
    showError("newRecordError", "Please select an open date.");
    return;
  }

  const appointments = getList("cwm_appointments", defaultAppointments);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const customers = getList("cwm_customers", defaultCustomers);
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const records = getList("cwm_repair_records", defaultRepairRecords);

  const apt = findById(appointments, aptId);
  const mechanic = findById(mechanics, mechanicId);
  if (!apt || !mechanic) {
    showError("newRecordError", "Selected appointment or mechanic could not be found.");
    return;
  }

  if (apt.jobOpened) {
    showError("newRecordError", "This appointment already has an open repair record.");
    return;
  }

  const vehicle = findById(vehicles, apt.vehicleId);
  const owner = vehicle ? findById(customers, vehicle.customerId) : null;
  const recordId = generateRecordId(records);

  records.unshift({
    id: recordId,
    appointmentId: apt.id,
    vehicleId: apt.vehicleId,
    regNo: vehicle ? vehicle.regNo : apt.regNo,
    makeModel: vehicle ? vehicle.makeModel : apt.makeModel,
    customerId: owner ? owner.id : apt.customerId,
    customerName: owner ? owner.name : apt.customerName,
    customerPhone: owner ? owner.phone : "",
    mechanicId: mechanic.id,
    mechanicName: mechanic.name,
    openDate: openDate,
    completionDate: jobStatus === "Completed" ? getTodayDate() : "",
    diagnosis: "",
    repairNotes: "",
    jobStatus: jobStatus,
    paymentStatus: "Pending"
  });

  apt.jobOpened = true;
  if (jobStatus === "Completed") {
    apt.status = "Completed";
  }

  saveList("cwm_repair_records", records);
  saveList("cwm_appointments", appointments);
  localStorage.setItem("cwm_highlight_record", recordId);

  closeNewModal();
  showRecords();
  showToast("Opened repair record " + recordId + " (" + mechanic.name + ").");
}

// Open Repair Record Details Modal
function openDetailModal(recordId) {
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const customers = getList("cwm_customers", defaultCustomers);
  const record = findById(records, recordId);
  if (!record) return;

  activeRecordId = record.id;
  clearError("detailError");

  const vehicle = findById(vehicles, record.vehicleId);
  const owner = vehicle ? findById(customers, vehicle.customerId) : null;
  const regNo = vehicle ? vehicle.regNo : record.regNo;
  const makeModel = vehicle ? vehicle.makeModel : record.makeModel;
  const ownerName = owner ? owner.name : record.customerName;
  const ownerPhone = owner ? owner.phone : record.customerPhone;

  document.getElementById("detailRecordId").textContent = record.id;
  document.getElementById("detailVehicleTitle").textContent = makeModel + " · " + regNo;
  document.getElementById("detailOwnerSub").textContent = ownerPhone ? ownerName + " · " + ownerPhone : ownerName;

  document.getElementById("detailStatus").value = record.jobStatus;
  fillMechanicDropdown("detailMechanic", record.mechanicId, false);
  document.getElementById("detailOpenDate").value = record.openDate;
  document.getElementById("detailCompletionDate").value = record.completionDate || "";
  document.getElementById("detailDiagnosis").value = record.diagnosis || "";
  document.getElementById("detailNotes").value = record.repairNotes || "";

  fillServiceDropdown();
  renderServiceItems(record.id);

  document.getElementById("detailModal").classList.add("open");
}

function closeDetailModal() {
  activeRecordId = null;
  document.getElementById("detailModal").classList.remove("open");
}

function saveDetails(event) {
  event.preventDefault();
  if (!activeRecordId) return;
  clearError("detailError");

  const jobStatus = document.getElementById("detailStatus").value;
  const mechanicId = document.getElementById("detailMechanic").value;
  const openDate = document.getElementById("detailOpenDate").value;
  let completionDate = document.getElementById("detailCompletionDate").value;
  const diagnosis = document.getElementById("detailDiagnosis").value.trim();
  const repairNotes = document.getElementById("detailNotes").value.trim();

  if (!mechanicId || !openDate) {
    showError("detailError", "Please keep an assigned mechanic and open date.");
    return;
  }

  const records = getList("cwm_repair_records", defaultRepairRecords);
  const mechanics = getList("cwm_mechanics", defaultMechanics);
  const record = findById(records, activeRecordId);
  const mechanic = findById(mechanics, mechanicId);
  if (!record || !mechanic) return;

  const previousStatus = record.jobStatus;

  if (jobStatus === "Completed" && !completionDate) {
    completionDate = getTodayDate();
    document.getElementById("detailCompletionDate").value = completionDate;
  } else if (
    previousStatus === "Completed" &&
    jobStatus !== "Completed" &&
    completionDate === record.completionDate
  ) {
    completionDate = "";
    document.getElementById("detailCompletionDate").value = "";
  }

  record.jobStatus = jobStatus;
  record.mechanicId = mechanic.id;
  record.mechanicName = mechanic.name;
  record.openDate = openDate;
  record.completionDate = completionDate;
  record.diagnosis = diagnosis;
  record.repairNotes = repairNotes;

  saveList("cwm_repair_records", records);
  syncAppointmentStatus(record.appointmentId, jobStatus, previousStatus);
  localStorage.setItem("cwm_highlight_record", record.id);
  showRecords();
  showToast("Saved details for " + record.id + " (" + jobStatus + ").");
}

// Service Items (ServiceDetails table linked by jobcardId + serviceId)
function renderServiceItems(recordId) {
  const details = getList("cwm_service_details", defaultServiceDetails);
  let rows = "";
  let grandTotal = 0;

  for (let i = 0; i < details.length; i++) {
    const item = details[i];
    if (item.jobcardId !== recordId) continue;

    const lineTotal = item.quantity * item.unitPrice;
    grandTotal += lineTotal;

    rows += `
      <tr>
        <td>${cleanText(item.serviceName)}</td>
        <td>${cleanText(item.quantity)}</td>
        <td>${formatMoney(item.unitPrice)}</td>
        <td>${formatMoney(lineTotal)}</td>
        <td class="text-right">
          <button type="button" class="btn btn-danger-outline btn-sm" onclick="removeServiceItem('${cleanText(item.id)}')">Remove</button>
        </td>
      </tr>
    `;
  }

  if (rows === "") {
    rows = '<tr><td colspan="5" class="empty-cell">No service items added yet.</td></tr>';
  }

  document.getElementById("serviceItemsBody").innerHTML = rows;
  document.getElementById("detailTotalAmount").textContent = formatMoney(grandTotal);
}

function addServiceItem(event) {
  event.preventDefault();
  if (!activeRecordId) return;

  const serviceId = document.getElementById("serviceSelect").value;
  const qty = parseInt(document.getElementById("serviceQty").value, 10);
  if (!serviceId || isNaN(qty) || qty < 1) return;

  const services = getList("cwm_services", defaultServices);
  const service = findById(services, serviceId);
  if (!service) return;

  const details = getList("cwm_service_details", defaultServiceDetails);

  let existing = null;
  for (let i = 0; i < details.length; i++) {
    if (details[i].jobcardId === activeRecordId && details[i].serviceId === service.id) {
      existing = details[i];
      break;
    }
  }

  if (existing) {
    existing.quantity += qty;
  } else {
    details.push({
      id: "sd-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      jobcardId: activeRecordId,
      serviceId: service.id,
      serviceName: service.name,
      quantity: qty,
      unitPrice: service.standardPrice
    });
  }

  saveList("cwm_service_details", details);
  syncRepairRecordPaymentStatus(activeRecordId);
  document.getElementById("serviceQty").value = "1";
  renderServiceItems(activeRecordId);
  showRecords();
  showToast("Added " + service.name + ".");
}

function removeServiceItem(detailId) {
  if (!activeRecordId) return;

  const details = getList("cwm_service_details", defaultServiceDetails);
  const removedItem = findById(details, detailId);
  const remaining = [];
  for (let i = 0; i < details.length; i++) {
    if (details[i].id !== detailId) {
      remaining.push(details[i]);
    }
  }

  saveList("cwm_service_details", remaining);
  if (removedItem) {
    syncRepairRecordPaymentStatus(removedItem.jobcardId);
  }
  renderServiceItems(activeRecordId);
  showRecords();
  showToast("Service item removed.");
}

// Delete Repair Record Modal (also cleans up ServiceDetails & Payment rows)
function openDeleteModal(recordId) {
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const record = findById(records, recordId);
  if (!record) return;

  const vehicle = findById(vehicles, record.vehicleId);
  const makeModel = vehicle ? vehicle.makeModel : record.makeModel;
  const regNo = vehicle ? vehicle.regNo : record.regNo;

  deleteRecordId = record.id;
  document.getElementById("deleteMessage").textContent =
    "Are you sure you want to delete repair record " + record.id + " (" + makeModel + " · " + regNo + ")? Its service items and payments will also be removed.";
  document.getElementById("deleteModal").classList.add("open");
}

function closeDeleteModal() {
  document.getElementById("deleteModal").classList.remove("open");
}

function confirmDelete() {
  if (!deleteRecordId) return;

  const records = getList("cwm_repair_records", defaultRepairRecords);
  const target = findById(records, deleteRecordId);

  const remainingRecords = [];
  for (let i = 0; i < records.length; i++) {
    if (records[i].id !== deleteRecordId) remainingRecords.push(records[i]);
  }
  saveList("cwm_repair_records", remainingRecords);

  const details = getList("cwm_service_details", defaultServiceDetails);
  const remainingDetails = [];
  for (let i = 0; i < details.length; i++) {
    if (details[i].jobcardId !== deleteRecordId) remainingDetails.push(details[i]);
  }
  saveList("cwm_service_details", remainingDetails);

  const payments = getList("cwm_payments", defaultPayments);
  const remainingPayments = [];
  for (let i = 0; i < payments.length; i++) {
    if (payments[i].jobcardId !== deleteRecordId) remainingPayments.push(payments[i]);
  }
  saveList("cwm_payments", remainingPayments);

  if (target && target.appointmentId) {
    const appointments = getList("cwm_appointments", defaultAppointments);
    const apt = findById(appointments, target.appointmentId);
    if (apt) {
      apt.jobOpened = false;
      saveList("cwm_appointments", appointments);
    }
  }

  deleteRecordId = null;
  closeDeleteModal();
  showRecords();
  showToast(target ? "Deleted " + target.id + "." : "Repair record deleted.");
}

// Connect buttons & live inputs
document.getElementById("menuBtn").addEventListener("click", toggleMenu);
document.getElementById("backdrop").addEventListener("click", closeMenu);
document.getElementById("openNewBtn").addEventListener("click", function () {
  openNewModal(null);
});
document.getElementById("cancelNewBtn").addEventListener("click", closeNewModal);
document.getElementById("newRecordForm").addEventListener("submit", saveNewRecord);
document.getElementById("closeDetailBtn").addEventListener("click", closeDetailModal);
document.getElementById("detailForm").addEventListener("submit", saveDetails);
document.getElementById("detailStatus").addEventListener("change", function () {
  const dateInput = document.getElementById("detailCompletionDate");
  if (this.value === "Completed" && !dateInput.value) {
    dateInput.value = getTodayDate();
  }
});
document.getElementById("addServiceForm").addEventListener("submit", addServiceItem);
document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeleteModal);
document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);
document.getElementById("searchInput").addEventListener("input", showRecords);
document.getElementById("statusFilter").addEventListener("change", showRecords);

document.getElementById("newRecordModal").addEventListener("click", function (e) {
  if (e.target === this) closeNewModal();
});
document.getElementById("detailModal").addEventListener("click", function (e) {
  if (e.target === this) closeDetailModal();
});
document.getElementById("deleteModal").addEventListener("click", function (e) {
  if (e.target === this) closeDeleteModal();
});

document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closeNewModal();
    closeDetailModal();
    closeDeleteModal();
    closeMenu();
  }
});

// Keep table and open mechanic dropdown synced when storage changes in another tab
window.addEventListener("storage", function (e) {
  if (e.key && e.key.indexOf("cwm_") === 0) {
    showRecords();
    if (e.key === "cwm_mechanics" && activeRecordId) {
      const detailSelect = document.getElementById("detailMechanic");
      fillMechanicDropdown("detailMechanic", detailSelect.value, false);
    }
  }
});

showRecords();

const params = new URLSearchParams(window.location.search);
if (params.get("search")) {
  document.getElementById("searchInput").value = params.get("search");
  showRecords();
}
if (params.get("appointmentId")) {
  openNewModal(params.get("appointmentId"));
}