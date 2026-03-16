/* ======================================================
   CRM App — Frontend Logic
====================================================== */
const API = "/api/customers";

// ---- State ----
let customers = [];
let stats     = {};
let search    = "";
let statusFilter = "";
let modal     = null;   // null | "add" | "edit" | "delete"
let selected  = null;   // customer being edited / deleted

// ---- Init ----
document.addEventListener("DOMContentLoaded", () => {
  loadAll();
  document.getElementById("search").addEventListener("input", e => {
    search = e.target.value;
    renderTable();
  });
  document.getElementById("statusFilter").addEventListener("change", e => {
    statusFilter = e.target.value;
    renderTable();
  });
  document.getElementById("btnAdd").addEventListener("click", () => openModal("add"));
  document.getElementById("overlay").addEventListener("click", e => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.getElementById("modalClose").addEventListener("click", closeModal);
  document.getElementById("btnCancel").addEventListener("click", closeModal);
  document.getElementById("btnSave").addEventListener("click", handleSave);
  document.getElementById("btnDelCancel").addEventListener("click", closeModal);
  document.getElementById("btnDelConfirm").addEventListener("click", handleDelete);
});

// ---- API helpers ----
async function api(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function loadAll() {
  showSkeletons();
  try {
    [customers, stats] = await Promise.all([api("GET", ""), api("GET", "/stats")]);
    renderStats();
    renderTable();
  } catch (e) { toast(e.message, "error"); }
}

// ---- Render stats ----
function renderStats() {
  document.getElementById("statTotal").textContent   = stats.total   ?? 0;
  document.getElementById("statActive").textContent  = stats.active  ?? 0;
  document.getElementById("statLeads").textContent   = stats.leads   ?? 0;
  document.getElementById("statRevenue").textContent = fmt(stats.revenue ?? 0);
}

function fmt(n) {
  return "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

// ---- Render table ----
function renderTable() {
  const tbody = document.getElementById("tbody");
  let list = customers;

  if (search) {
    const q = search.toLowerCase();
    list = list.filter(c =>
      c.name?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.company?.toLowerCase().includes(q)
    );
  }
  if (statusFilter) list = list.filter(c => c.status === statusFilter);

  if (!list.length) {
    tbody.innerHTML = `
      <tr><td colspan="6">
        <div class="empty-state">
          <div class="icon">🔍</div>
          <div>${search || statusFilter ? "No customers match your filters" : "No customers yet — add one!"}</div>
        </div>
      </td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(c => `
    <tr class="row">
      <td>
        <div class="cell-name">
          <div class="avatar">${initials(c.name)}</div>
          <div>
            <div class="name-text">${esc(c.name)}</div>
            <div class="sub-text">${esc(c.email)}</div>
          </div>
        </div>
      </td>
      <td>${esc(c.company || "—")}</td>
      <td><span class="badge badge-${c.status?.toLowerCase()}"><span class="badge-dot"></span>${c.status}</span></td>
      <td class="deal">${fmt(c.deal_value || 0)}</td>
      <td>${esc(c.source || "—")}</td>
      <td>
        <div class="actions">
          <button class="btn-icon btn-edit" onclick="openEdit(${c.id})">Edit</button>
          <button class="btn-icon btn-del"  onclick="openDelete(${c.id})">Delete</button>
        </div>
      </td>
    </tr>`).join("");
}

function showSkeletons() {
  const s = `<td><div class="skeleton"></div></td>`;
  document.getElementById("tbody").innerHTML =
    Array(5).fill(`<tr>${s.repeat(6)}</tr>`).join("");
}

// ---- Modal ----
function openModal(type, customer) {
  modal    = type;
  selected = customer || null;

  const isEdit   = type === "edit";
  const isDelete = type === "delete";

  document.getElementById("overlay").style.display   = "flex";
  document.getElementById("formModal").style.display = isDelete ? "none" : "block";
  document.getElementById("delModal").style.display  = isDelete ? "block" : "none";

  clearErrors();

  if (isDelete) {
    document.getElementById("delName").textContent    = selected?.name    || "";
    document.getElementById("delCompany").textContent = selected?.company || "unknown company";
    return;
  }

  document.getElementById("modalTitle").textContent =
    isEdit ? "Edit customer" : "Add new customer";
  document.getElementById("btnSave").textContent =
    isEdit ? "Save changes" : "Add customer";

  const f = isEdit ? selected : {};
  document.getElementById("fName").value      = f.name       || "";
  document.getElementById("fEmail").value     = f.email      || "";
  document.getElementById("fPhone").value     = f.phone      || "";
  document.getElementById("fCompany").value   = f.company    || "";
  document.getElementById("fStatus").value    = f.status     || "Lead";
  document.getElementById("fDeal").value      = f.deal_value || "";
  document.getElementById("fSource").value    = f.source     || "";
  document.getElementById("fNotes").value     = f.notes      || "";
}

function openEdit(id) {
  openModal("edit", customers.find(c => c.id === id));
}
function openDelete(id) {
  openModal("delete", customers.find(c => c.id === id));
}
window.openEdit   = openEdit;
window.openDelete = openDelete;

function closeModal() {
  document.getElementById("overlay").style.display = "none";
  modal = null; selected = null;
}

// ---- Save ----
async function handleSave() {
  clearErrors();
  const body = {
    name:       document.getElementById("fName").value.trim(),
    email:      document.getElementById("fEmail").value.trim(),
    phone:      document.getElementById("fPhone").value.trim(),
    company:    document.getElementById("fCompany").value.trim(),
    status:     document.getElementById("fStatus").value,
    deal_value: parseFloat(document.getElementById("fDeal").value) || 0,
    source:     document.getElementById("fSource").value,
    notes:      document.getElementById("fNotes").value.trim(),
  };

  let hasErr = false;
  if (!body.name)  { showErr("errName",  "Name is required");  hasErr = true; }
  if (!body.email) { showErr("errEmail", "Email is required"); hasErr = true; }
  else if (!/\S+@\S+\.\S+/.test(body.email)) { showErr("errEmail", "Invalid email"); hasErr = true; }
  if (hasErr) return;

  const btn = document.getElementById("btnSave");
  btn.disabled = true; btn.textContent = "Saving…";

  try {
    if (modal === "edit") {
      await api("PUT", `/${selected.id}`, body);
      toast("Customer updated", "success");
    } else {
      await api("POST", "", body);
      toast("Customer added", "success");
    }
    closeModal();
    loadAll();
  } catch (e) {
    document.getElementById("globalErr").textContent = e.message;
    document.getElementById("globalErr").style.display = "block";
  } finally {
    btn.disabled = false;
    btn.textContent = modal === "edit" ? "Save changes" : "Add customer";
  }
}

// ---- Delete ----
async function handleDelete() {
  const btn = document.getElementById("btnDelConfirm");
  btn.disabled = true; btn.textContent = "Deleting…";
  try {
    await api("DELETE", `/${selected.id}`);
    toast("Customer deleted", "success");
    closeModal(); loadAll();
  } catch (e) { toast(e.message, "error"); }
  finally { btn.disabled = false; btn.textContent = "Yes, delete"; }
}

// ---- Helpers ----
function initials(name = "") {
  return name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
}
function esc(s) {
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}
function showErr(id, msg) {
  const el = document.getElementById(id);
  if (el) { el.textContent = msg; el.style.display = "block"; }
}
function clearErrors() {
  ["errName","errEmail","globalErr"].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.textContent = ""; el.style.display = "none"; }
  });
}
function toast(msg, type = "success") {
  const wrap = document.getElementById("toasts");
  const el   = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}
