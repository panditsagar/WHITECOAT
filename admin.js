/* Admin page: signs in, lists every response, searches and downloads them. */

/* [database column, heading]  - used in the detail view and the CSV file */
const COLUMNS = [
  ["created_at",     "Submitted"],
  ["doctor_name",    "Doctor's name"],
  ["speciality",     "Speciality"],
  ["city",           "City"],
  ["clinic",         "Clinic / hospital name"],
  ["phone",          "Phone number"],
  ["email",          "Email"],
  ["link",           "Website or Instagram"],
  ["practice",       "1. Which best describes your current practice?"],
  ["revenue",        "2. Approximate average monthly revenue"],
  ["ideal_patient",  "3. Patient you most want to attract"],
  ["discovery",      "4. Where patients currently discover you"],
  ["active_on",      "4. Where you are currently active"],
  ["challenge",      "5. Biggest thing holding your practice back"],
  ["five_year_goal", "6. Five-year goal"],
  ["clarity",        "7. Clarity about the steps"],
  ["camera",         "8. Comfort on camera"],
  ["investment",     "9. Investment you would consider"],
  ["timeline",       "10. When you want to start"]
];

const ICONS = {
  refresh:  '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8m0-4v4h4m-4 5a8 8 0 0 0 14.5 4.5L20 16m0 4v-4h-4"/>',
  download: '<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>',
  logout:   '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
  search:   '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  people:   '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5a3.5 3.5 0 0 1 0 6.5M17.5 14.5c2.1.7 3.5 2.8 3.5 5.5"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M8 3v4m8-4v4"/>',
  bolt:     '<path d="M13 3 5 14h6l-1 7 9-12h-6l0-6Z"/>',
  arrow:    '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  phone:    '<path d="M5 3h4l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2C10.2 21 3 13.8 3 5a2 2 0 0 1 2-2Z"/>',
  mail:     '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.5 8 6 8-6"/>',
  globe:    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18-3-3-3-15 0-18Z"/>'
};

const $ = id => document.getElementById(id);
let rows = [];
let unmatched = [];        // payments that fit no response
let paymentsReady = true;  // false until the payments table has been created

/* Text is always added as plain text, so nothing typed into the form can run as code */
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

const formatDate = value => new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
const formatDay = value => new Date(value).toLocaleDateString("en-IN", { dateStyle: "medium" });
const formatTime = value => new Date(value).toLocaleTimeString("en-IN", { timeStyle: "short" });

function icon(name) {
  const holder = document.createElement("span");
  holder.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  return holder.firstChild;
}

/* "Dr. Asha Rao" -> "AR" */
function initials(name) {
  const words = name.replace(/^\s*dr(\.\s*|\s+)/i, "").split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map(word => [...word][0]).join("") || "?";
}

/* How soon the doctor wants to start decides the badge colour */
function urgency(timeline) {
  if (/^Immediately|30 days/i.test(timeline)) return "hot";
  return /1.3 months/i.test(timeline) ? "warm" : "cool";
}

function valueText(row, key) {
  const value = row[key];
  if (key === "created_at") return formatDate(value);
  return Array.isArray(value) ? value.join(", ") : value || "";
}

/* ---------- Payments ---------- */
const rupees = paise => "₹" + (paise / 100).toLocaleString("en-IN");

/* One status per response: [label, badge colour] */
function paymentStatus(row) {
  if (!paymentsReady) return ["Not set up", "cool"];
  const list = row.payments;
  const paid = list.filter(p => p.status === "captured");
  if (paid.some(p => !p.amount_refunded)) return ["Paid", "hot"];
  if (paid.some(p => p.amount_refunded < p.amount)) return ["Part refunded", "info"];
  if (paid.length) return ["Refunded", "info"];
  if (list.some(p => p.status === "authorized")) return ["Pending", "warm"];
  if (list.length) return ["Failed", "bad"];
  return ["Not paid", "cool"];
}

function badge(row) {
  const [label, colour] = paymentStatus(row);
  return el("span", "badge " + colour, label);
}

const STATE_NAMES = { captured: "Paid", authorized: "Pending capture", failed: "Failed" };

function paymentDetails(row) {
  const item = (heading, value) => el("div", "", el("dt", "", heading), el("dd", "", value));
  if (!row.payments.length) return [el("dl", "", item("Status", badge(row)))];
  return row.payments.map(p => el("dl", "pairs",
    item("Status", p.amount_refunded ? (p.amount_refunded < p.amount ? "Part refunded" : "Refunded") : STATE_NAMES[p.status] || p.status),
    item("Amount", rupees(p.amount)),
    item("Date", formatDate(p.paid_at)),
    item("Method", p.method || "Not given"),
    item("Payment ID", p.payment_id),
    item("Refunded", p.amount_refunded ? rupees(p.amount_refunded) : "No")
  ));
}

/* Setup reminder, and payments whose email and phone match no response */
function renderNotice() {
  const lost = unmatched.filter(p => p.status !== "failed");
  const box = $("notice");
  box.hidden = paymentsReady && !lost.length;
  if (!paymentsReady) {
    box.replaceChildren(el("strong", "", "Payment status is not set up yet."), el("p", "", "Run the new part of schema.sql in the Neon SQL Editor."));
  } else if (lost.length) {
    box.replaceChildren(
      el("strong", "", `${lost.length} payment${lost.length > 1 ? "s" : ""} did not match any response`),
      ...lost.map(p => el("p", "", [rupees(p.amount), p.email, p.phone, formatDate(p.paid_at), p.payment_id].filter(Boolean).join(" · ")))
    );
  }
}

/* With a password: signs in. Without: uses the existing sign-in. */
async function load(password) {
  const response = await fetch("/api/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(password ? { password } : {}),
    signal: AbortSignal.timeout(30000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) {
    const problem = new Error(result.error || `Could not reach the server (${response.status})`);
    problem.status = response.status;
    throw problem;
  }
  rows = result.rows;
  unmatched = result.unmatched;
  paymentsReady = result.paymentsReady;
}

function showError(id, text) {
  $(id).textContent = text;
  $(id).hidden = !text;
}

/* ---------- List ---------- */
function visibleRows() {
  const words = $("search").value.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(row => {
    const all = [...COLUMNS.map(([key]) => valueText(row, key)), paymentStatus(row)[0]].join(" ").toLowerCase();
    return words.every(word => all.includes(word));
  });
}

function renderList() {
  const list = visibleRows();
  $("count").textContent = list.length === rows.length ? rows.length : `${list.length} of ${rows.length}`;
  $("export").disabled = !list.length;
  $("empty").hidden = Boolean(list.length);
  $("empty").textContent = rows.length ? "No response matches your search." : "No responses yet.";

  renderStats();
  renderNotice();

  $("rows").replaceChildren(...list.map((row, index) => {
    const cell = (label, ...content) => {
      const td = el("td", "", ...content);
      if (label) td.dataset.label = label;
      return td;
    };
    const open = el("button", "view", "View", icon("arrow"));
    open.type = "button";
    open.setAttribute("aria-label", "View response from " + row.doctor_name);

    const date = cell("", el("strong", "", formatDay(row.created_at)), el("small", "", formatTime(row.created_at)));
    date.className = "date";

    const avatar = el("span", "avatar", initials(row.doctor_name));
    avatar.setAttribute("aria-hidden", "true");
    const person = el("div", "person", avatar, el("strong", "", row.doctor_name));

    const phone = cell("Phone", row.phone);
    phone.className = "phone";

    const email = cell("Email", row.email);
    email.className = "email";

    const tr = el("tr", "",
      cell("", person),
      cell("City", row.city),
      phone,
      email,
      cell("Payment", badge(row)),
      date,
      cell("", open)
    );
    tr.style.setProperty("--i", Math.min(index, 12));
    tr.addEventListener("click", () => openDetail(row));
    return tr;
  }));
}

/* ---------- One response ---------- */
function linkFor(key, value) {
  let href = "";
  if (key === "email") href = "mailto:" + encodeURIComponent(value);
  if (key === "phone") href = "tel:" + value.replace(/[^\d+]/g, "");
  if (key === "link" && /^https?:\/\//i.test(value)) href = value;     // only real web links
  if (!href) return value;
  const a = el("a", "", value);
  a.href = href;
  if (key === "link") { a.target = "_blank"; a.rel = "noopener noreferrer"; }
  return a;
}

function answer(row, [key, heading]) {
  const value = valueText(row, key);
  const dd = Array.isArray(row[key])
    ? el("dd", "chips", ...row[key].map(item => el("span", "", item)))
    : el("dd", "", value ? linkFor(key, value) : "Not given");
  return el("div", "", el("dt", "", heading), dd);
}

function openDetail(row) {
  $("detail-avatar").textContent = initials(row.doctor_name);
  $("detail-name").textContent = row.doctor_name;
  $("detail-sub").textContent = `${row.speciality} · ${row.city}`;

  // Call, Email and Website buttons
  const actions = [["phone", "phone", "Call"], ["email", "mail", "Email"], ["link", "globe", "Website"]];
  $("detail-actions").replaceChildren(...actions.flatMap(([key, image, label]) => {
    const link = row[key] ? linkFor(key, row[key]) : "";
    if (!(link instanceof Node)) return [];
    link.replaceChildren(icon(image), label);
    return [link];
  }));

  // the first 8 columns are the basic details, the rest are the questions
  $("detail-body").replaceChildren(
    el("h3", "", "Basic details"),
    el("dl", "pairs", ...COLUMNS.slice(0, 8).map(column => answer(row, column))),
    el("h3", "", "Payment"),
    ...paymentDetails(row),
    el("h3", "", "Assessment"),
    el("dl", "", ...COLUMNS.slice(8).map(column => answer(row, column)))
  );
  $("detail").showModal();
  $("detail").scrollTop = 0;
}

/* ---------- Summary cards ---------- */
function renderStats() {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const cards = [
    ["people",   rows.length,                                                "Total responses"],
    ["calendar", rows.filter(r => new Date(r.created_at) >= weekAgo).length, "In the last 7 days"],
    ["bolt",     rows.filter(r => urgency(r.timeline) === "hot").length,     "Want to start within 30 days"]
  ];
  $("stats").replaceChildren(...cards.map(([image, number, label]) =>
    el("div", "stat",
      el("span", "stat-icon", icon(image)),
      el("div", "", el("strong", "", String(number)), el("span", "", label)))
  ));
}

/* ---------- CSV download (opens in Excel or Google Sheets) ---------- */
function csvCell(text) {
  // a value starting like a formula gets a leading tab, so spreadsheets treat it as text
  const safe = /^[=+\-@\t\r]/.test(text) ? "\t" + text : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildCsv(list) {
  const lines = [
    [...COLUMNS.map(([, heading]) => heading), "Payment status", "Payment ID"].map(csvCell),
    ...list.map(row => [
      ...COLUMNS.map(([key]) => valueText(row, key)),
      paymentStatus(row)[0],
      row.payments.map(p => p.payment_id).join(", ")
    ].map(csvCell))
  ];
  return "﻿" + lines.map(line => line.join(",")).join("\r\n");    // first mark keeps ₹ readable
}

function download() {
  const url = URL.createObjectURL(new Blob([buildCsv(visibleRows())], { type: "text/csv;charset=utf-8" }));
  const a = el("a", "");
  a.href = url;
  a.download = `whitecoat-responses-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Sign in and out ---------- */
function showLogin(message = "") {
  rows = [];
  unmatched = [];
  $("notice").replaceChildren();
  $("rows").replaceChildren();
  $("stats").replaceChildren();
  $("detail-body").replaceChildren();
  $("detail-actions").replaceChildren();
  for (const id of ["detail-name", "detail-sub", "detail-avatar"]) $(id).textContent = "";
  $("detail").close();
  $("search").value = "";
  $("dashboard").hidden = true;
  $("login").hidden = false;
  showError("login-error", message);
  $("password").focus();
}

function showDashboard() {
  $("password").value = "";
  $("login").hidden = true;
  $("dashboard").hidden = false;
  showError("load-error", "");
  renderList();
}

async function signOut() {
  try {
    const response = await fetch("/api/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logout: true }),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error();
  } catch {
    showError("load-error", "Could not sign out. Check your connection and try again.");
    return;
  }
  showLogin();
}

/* On opening or refreshing the page: stay signed in if the sign-in is still valid */
async function resume() {
  try {
    await load();
    showDashboard();
  } catch (problem) {
    showLogin(problem.status === 401 ? "" : problem.message);
  }
}

$("login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const button = $("login-button");
  button.disabled = true;
  button.textContent = "Signing in...";
  showError("login-error", "");
  try {
    await load($("password").value);
    showDashboard();
  } catch (problem) {
    showError("login-error", problem.message);
  }
  button.disabled = false;
  button.textContent = "Sign in";
});

$("refresh").addEventListener("click", async () => {
  const button = $("refresh");
  const label = button.querySelector("span");
  button.disabled = true;
  label.textContent = "Loading...";
  showError("load-error", "");
  try {
    await load();
    renderList();
  } catch (problem) {
    if (problem.status === 401) showLogin("Please sign in again.");
    else showError("load-error", problem.message);
  }
  button.disabled = false;
  label.textContent = "Refresh";
});

for (const node of document.querySelectorAll("[data-icon]")) node.prepend(icon(node.dataset.icon));
$("search").addEventListener("input", renderList);
$("export").addEventListener("click", download);
$("logout").addEventListener("click", signOut);
$("close").addEventListener("click", () => $("detail").close());
// clicking the dark area outside the panel closes it
$("detail").addEventListener("click", event => {
  if (event.target === $("detail") && event.offsetX < 0) $("detail").close();
});
resume();
