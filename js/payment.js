// Starter lists matching ERD entities (Payment starts empty so Dashboard stays at RM 0.00)
const defaultCustomers = [
  { id: "cust-1", name: "Haikal", phone: "1688062510" }
];

const defaultVehicles = [
  { id: "veh-1", customerId: "cust-1", regNo: "TCQ3641", year: 2023, makeModel: "Ferrari" }
];

const defaultRepairRecords = [];
const defaultServiceDetails = [];
const defaultPayments = [];

let editingPaymentId = null;
let deletePaymentId = null;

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

// Generate unique payment_id (e.g. PAY-4821)
function generatePaymentId(payments) {
  let id = "";
  let exists = true;
  while (exists) {
    id = "PAY-" + Math.floor(1000 + Math.random() * 9000);
    exists = findById(payments, id) !== null;
  }
  return id;
}

// Total billed amount from ServiceDetails for one RepairRecord
function getRecordTotal(recordId, details) {
  let total = 0;
  for (let i = 0; i < details.length; i++) {
    if (details[i].jobcardId === recordId) {
      total += details[i].quantity * details[i].unitPrice;
    }
  }
  return total;
}

// Sum payments for one RepairRecord filtered by paymentStatus
function getPaymentSumByStatus(recordId, payments, status, excludePaymentId) {
  let sum = 0;
  for (let i = 0; i < payments.length; i++) {
    const p = payments[i];
    if (p.id === excludePaymentId) continue;
    if (p.jobcardId === recordId && p.paymentStatus === status) {
      sum += Number(p.amount || 0);
    }
  }
  return sum;
}

// Keep RepairRecord.paymentStatus synced with its Payment rows
function syncRepairRecordPaymentStatus(recordId) {
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const details = getList("cwm_service_details", defaultServiceDetails);
  const payments = getList("cwm_payments", defaultPayments);
  const record = findById(records, recordId);
  if (!record) return;

  const recordTotal = getRecordTotal(recordId, details);
  const paidTotal = getPaymentSumByStatus(recordId, payments, "Paid", null);

  if ((recordTotal > 0 && paidTotal >= recordTotal) || (recordTotal === 0 && paidTotal > 0)) {
    record.paymentStatus = "Paid";
  } else if (paidTotal > 0) {
    record.paymentStatus = "Partial";
  } else {
    record.paymentStatus = "Pending";
  }

  saveList("cwm_repair_records", records);
}

// Calculate overall pending balance across all repair records
function calculatePendingBalance(records, details, payments) {
  let total = 0;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const recTotal = getRecordTotal(r.id, details);
    const paid = getPaymentSumByStatus(r.id, payments, "Paid", null);
    const pendingLogged = getPaymentSumByStatus(r.id, payments, "Pending", null);
    const unpaidFromItems = Math.max(0, recTotal - paid);
    total += Math.max(unpaidFromItems, pendingLogged);
  }
  return total;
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
  const box = document.getElementById("paymentError");
  box.textContent = message;
  box.classList.add("show");
}

function clearError() {
  const box = document.getElementById("paymentError");
  box.textContent = "";
  box.classList.remove("show");
}

// Populate Repair Record dropdown inside modal
function fillRecordDropdown(selectedRecordId) {
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const details = getList("cwm_service_details", defaultServiceDetails);
  const payments = getList("cwm_payments", defaultPayments);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const customers = getList("cwm_customers", defaultCustomers);
  const select = document.getElementById("jobcardSelect");

  if (records.length === 0) {
    select.innerHTML = '<option value="">No repair records yet (open one first)</option>';
    return;
  }

  let options = "";
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const vehicle = findById(vehicles, r.vehicleId);
    const owner = vehicle ? findById(customers, vehicle.customerId) : null;
    const regNo = vehicle ? vehicle.regNo : r.regNo;
    const makeModel = vehicle ? vehicle.makeModel : r.makeModel;
    const customerName = owner ? owner.name : r.customerName;
    const total = getRecordTotal(r.id, details);
    const paid = getPaymentSumByStatus(r.id, payments, "Paid", editingPaymentId);
    const balance = Math.max(0, total - paid);
    const selected = r.id === selectedRecordId ? "selected" : "";

    options += `<option value="${cleanText(r.id)}" ${selected}>${cleanText(r.id)} — ${cleanText(makeModel)} ${cleanText(regNo)} (${cleanText(customerName)}) · Bal: ${formatMoney(balance)}</option>`;
  }
  select.innerHTML = options;
}

// Show billed/paid/balance helper under dropdown and auto-fill amount when creating
function updateRecordSummary(autoFillAmount) {
  const recordId = document.getElementById("jobcardSelect").value;
  const summaryBox = document.getElementById("recordSummary");

  if (!recordId) {
    summaryBox.textContent = "";
    summaryBox.classList.remove("show");
    return;
  }

  const details = getList("cwm_service_details", defaultServiceDetails);
  const payments = getList("cwm_payments", defaultPayments);
  const total = getRecordTotal(recordId, details);
  const paid = getPaymentSumByStatus(recordId, payments, "Paid", editingPaymentId);
  const balance = Math.max(0, total - paid);

  summaryBox.textContent =
    "Service total: " + formatMoney(total) + "  |  Already paid: " + formatMoney(paid) + "  |  Remaining balance: " + formatMoney(balance);
  summaryBox.classList.add("show");

  if (autoFillAmount && balance > 0) {
    document.getElementById("payAmount").value = balance.toFixed(2);
  }
}

// Build inline status dropdown for each row
function buildStatusDropdown(paymentId, currentStatus) {
  const statuses = ["Paid", "Pending", "Cancelled"];
  let options = "";
  for (let i = 0; i < statuses.length; i++) {
    const selected = statuses[i] === currentStatus ? "selected" : "";
    options += `<option value="${statuses[i]}" ${selected}>${statuses[i]}</option>`;
  }
  return `<select class="status-select" onchange="updatePaymentStatus('${cleanText(paymentId)}', this.value)">${options}</select>`;
}

// Draw KPI cards and Payments table
function showPayments() {
  const payments = getList("cwm_payments", defaultPayments);
  const records = getList("cwm_repair_records", defaultRepairRecords);
  const details = getList("cwm_service_details", defaultServiceDetails);
  const vehicles = getList("cwm_vehicles", defaultVehicles);
  const customers = getList("cwm_customers", defaultCustomers);
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const statusFilter = document.getElementById("statusFilter").value;
  const methodFilter = document.getElementById("methodFilter").value;
  const highlightId = localStorage.getItem("cwm_highlight_payment");

  // Update KPI summary cards
  let collected = 0;
  let activeCount = 0;
  for (let i = 0; i < payments.length; i++) {
    if (payments[i].paymentStatus === "Paid") {
      collected += Number(payments[i].amount || 0);
    }
    if (payments[i].paymentStatus !== "Cancelled") {
      activeCount++;
    }
  }
  const pendingBalance = calculatePendingBalance(records, details, payments);

  document.getElementById("kpiCollected").textContent = formatMoney(collected);
  document.getElementById("kpiPending").textContent = formatMoney(pendingBalance);
  document.getElementById("kpiCount").textContent = activeCount;

  // Render rows
  let rows = "";

  for (let i = 0; i < payments.length; i++) {
    const p = payments[i];
    const record = findById(records, p.jobcardId);
    const vehicle = record ? findById(vehicles, record.vehicleId) : null;
    const owner = vehicle ? findById(customers, vehicle.customerId) : null;

    const regNo = vehicle ? vehicle.regNo : (record ? record.regNo : "—");
    const makeModel = vehicle ? vehicle.makeModel : (record ? record.makeModel : "Deleted record");
    const customerName = owner ? owner.name : (record ? record.customerName : "Unknown");

    if (statusFilter !== "All" && p.paymentStatus !== statusFilter) continue;
    if (methodFilter !== "All" && p.paymentMethod !== methodFilter) continue;

    if (search !== "") {
      const matches =
        p.id.toLowerCase().includes(search) ||
        p.jobcardId.toLowerCase().includes(search) ||
        regNo.toLowerCase().includes(search) ||
        makeModel.toLowerCase().includes(search) ||
        customerName.toLowerCase().includes(search);

      if (!matches) continue;
    }

    const rowClass = p.id === highlightId ? "new-row" : "";
    rows += `
      <tr class="${rowClass}">
        <td class="cell-strong">${cleanText(p.id)}</td>
        <td>
          <div class="cell-strong">${cleanText(p.jobcardId)}</div>
          <div class="cell-sub">${cleanText(makeModel)} · ${cleanText(regNo)}</div>
        </td>
        <td>${cleanText(customerName)}</td>
        <td>${cleanText(formatDate(p.paymentDate))}</td>
        <td><span class="method-badge">${cleanText(p.paymentMethod)}</span></td>
        <td class="amount-cell">${formatMoney(p.amount)}</td>
        <td>${buildStatusDropdown(p.id, p.paymentStatus)}</td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-edit btn-sm" onclick="openEditModal('${cleanText(p.id)}')">Edit</button>
            <button type="button" class="btn btn-danger-outline btn-sm" onclick="openDeleteModal('${cleanText(p.id)}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }

  if (rows === "") {
    rows = '<tr><td colspan="8" class="empty-cell">No payment records found.</td></tr>';
  }

  document.getElementById("paymentsBody").innerHTML = rows;
  localStorage.removeItem("cwm_highlight_payment");
}

// Inline status update inside table row
function updatePaymentStatus(paymentId, newStatus) {
  const payments = getList("cwm_payments", defaultPayments);
  const payment = findById(payments, paymentId);
  if (!payment) return;

  payment.paymentStatus = newStatus;
  saveList("cwm_payments", payments);
  syncRepairRecordPaymentStatus(payment.jobcardId);
  showPayments();
  showToast("Payment " + payment.id + " marked as " + newStatus + ".");
}

// Open Add Payment Modal
function openAddModal(preselectedRecordId) {
  editingPaymentId = null;
  document.getElementById("paymentForm").reset();
  clearError();
  document.getElementById("paymentModalTitle").textContent = "Record payment";
  document.getElementById("savePaymentBtn").textContent = "Save payment";
  fillRecordDropdown(preselectedRecordId);
  document.getElementById("payDate").value = getTodayDate();
  document.getElementById("payMethod").value = "Cash";
  document.getElementById("payStatus").value = "Paid";
  updateRecordSummary(true);
  document.getElementById("paymentModal").classList.add("open");
  document.getElementById("jobcardSelect").focus();
}

// Open Edit Payment Modal
function openEditModal(paymentId) {
  const payments = getList("cwm_payments", defaultPayments);
  const payment = findById(payments, paymentId);
  if (!payment) return;

  editingPaymentId = payment.id;
  clearError();
  document.getElementById("paymentModalTitle").textContent = "Edit payment " + payment.id;
  document.getElementById("savePaymentBtn").textContent = "Save changes";
  fillRecordDropdown(payment.jobcardId);
  document.getElementById("payDate").value = payment.paymentDate;
  document.getElementById("payAmount").value = Number(payment.amount).toFixed(2);
  document.getElementById("payMethod").value = payment.paymentMethod;
  document.getElementById("payStatus").value = payment.paymentStatus;
  updateRecordSummary(false);
  document.getElementById("paymentModal").classList.add("open");
}

function closePaymentModal() {
  editingPaymentId = null;
  document.getElementById("paymentModal").classList.remove("open");
}

function savePayment(event) {
  event.preventDefault();
  clearError();

  const jobcardId = document.getElementById("jobcardSelect").value;
  const paymentDate = document.getElementById("payDate").value;
  const amount = parseFloat(document.getElementById("payAmount").value);
  const paymentMethod = document.getElementById("payMethod").value;
  const paymentStatus = document.getElementById("payStatus").value;

  if (!jobcardId) {
    showError("Please open a repair record first on the Repair Records page.");
    return;
  }

  if (!paymentDate) {
    showError("Please select a payment date.");
    return;
  }

  if (isNaN(amount) || amount <= 0) {
    showError("Please enter a payment amount greater than RM 0.00.");
    return;
  }

  const payments = getList("cwm_payments", defaultPayments);
  const roundedAmount = Math.round(amount * 100) / 100;

  if (editingPaymentId) {
    const target = findById(payments, editingPaymentId);
    if (!target) return;

    const previousJobcardId = target.jobcardId;
    target.jobcardId = jobcardId;
    target.paymentDate = paymentDate;
    target.amount = roundedAmount;
    target.paymentMethod = paymentMethod;
    target.paymentStatus = paymentStatus;

    saveList("cwm_payments", payments);
    if (previousJobcardId !== jobcardId) {
      syncRepairRecordPaymentStatus(previousJobcardId);
    }
    syncRepairRecordPaymentStatus(jobcardId);
    localStorage.setItem("cwm_highlight_payment", target.id);
    closePaymentModal();
    showPayments();
    showToast("Updated payment " + target.id + ".");
  } else {
    const paymentId = generatePaymentId(payments);
    payments.unshift({
      id: paymentId,
      jobcardId: jobcardId,
      paymentDate: paymentDate,
      amount: roundedAmount,
      paymentMethod: paymentMethod,
      paymentStatus: paymentStatus
    });

    saveList("cwm_payments", payments);
    syncRepairRecordPaymentStatus(jobcardId);
    localStorage.setItem("cwm_highlight_payment", paymentId);
    closePaymentModal();
    showPayments();
    showToast("Recorded payment " + paymentId + " (" + formatMoney(roundedAmount) + ").");
  }
}

// Delete Payment Modal
function openDeleteModal(paymentId) {
  const payments = getList("cwm_payments", defaultPayments);
  const payment = findById(payments, paymentId);
  if (!payment) return;

  deletePaymentId = payment.id;
  document.getElementById("deleteMessage").textContent =
    "Are you sure you want to delete payment " + payment.id + " (" + formatMoney(payment.amount) + ") for " + payment.jobcardId + "?";
  document.getElementById("deleteModal").classList.add("open");
}

function closeDeleteModal() {
  document.getElementById("deleteModal").classList.remove("open");
}

function confirmDelete() {
  if (!deletePaymentId) return;

  const payments = getList("cwm_payments", defaultPayments);
  const target = findById(payments, deletePaymentId);

  const remaining = [];
  for (let i = 0; i < payments.length; i++) {
    if (payments[i].id !== deletePaymentId) remaining.push(payments[i]);
  }

  saveList("cwm_payments", remaining);
  if (target) {
    syncRepairRecordPaymentStatus(target.jobcardId);
  }
  deletePaymentId = null;
  closeDeleteModal();
  showPayments();
  showToast(target ? "Deleted payment " + target.id + "." : "Payment deleted.");
}

// Connect buttons
document.getElementById("menuBtn").addEventListener("click", toggleMenu);
document.getElementById("backdrop").addEventListener("click", closeMenu);
document.getElementById("openAddBtn").addEventListener("click", function () {
  openAddModal(null);
});
document.getElementById("cancelPaymentBtn").addEventListener("click", closePaymentModal);
document.getElementById("paymentForm").addEventListener("submit", savePayment);
document.getElementById("jobcardSelect").addEventListener("change", function () {
  updateRecordSummary(editingPaymentId === null);
});
document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeleteModal);
document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);
document.getElementById("searchInput").addEventListener("input", showPayments);
document.getElementById("statusFilter").addEventListener("change", showPayments);
document.getElementById("methodFilter").addEventListener("change", showPayments);

// Close modals on backdrop click
document.getElementById("paymentModal").addEventListener("click", function (e) {
  if (e.target === this) closePaymentModal();
});
document.getElementById("deleteModal").addEventListener("click", function (e) {
  if (e.target === this) closeDeleteModal();
});

// Close modals or sidebar on Escape
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    closePaymentModal();
    closeDeleteModal();
    closeMenu();
  }
});

// Render table immediately
showPayments();

// Auto-open modal if jumped from another page with ?jobcardId=RR-XXXX
const params = new URLSearchParams(window.location.search);
if (params.get("jobcardId")) {
  openAddModal(params.get("jobcardId"));
}