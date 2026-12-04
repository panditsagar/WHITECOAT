/* =================================================================
   SETTINGS
   ================================================================= */

/* Razorpay payment page for the Rs 500 consultation (same page as https://rzp.io/rzp/jOLhuYEU).
   The full address is used so the doctor's email and phone can be filled in for them;
   the short link drops those. While this is empty, the button shows but does nothing. */
const BOOKING_URL = "https://pages.razorpay.com/pl_U59MUHveXeFyhj/view";

/* Where the answers are sent. api/submit.js saves them in the Neon database.
   The database password lives on the server only, never in this file. */
const API_URL = "/api/submit";

/* Called when the doctor presses "Submit assessment".
   The thank-you screen appears only if this finishes without an error. */
async function onComplete(answers) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(answers),
    signal: AbortSignal.timeout(30000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) {
    throw new Error(result.error || `The answers were not saved (${response.status})`);
  }
  if (window.fbq) fbq("track", "Lead");   // Meta Pixel: assessment saved
}

/* =================================================================
   CONTENT
   ================================================================= */
const PRIVACY_NOTE = "Please don't share patient names, medical records or other identifiable patient information in this form.";

const FIELDS = [
  { id: "name",       label: "Doctor's name",          autocomplete: "name" },
  { id: "speciality", label: "Speciality",             autocomplete: "off" },
  { id: "city",       label: "City",                   autocomplete: "address-level2" },
  { id: "clinic",     label: "Clinic / hospital name", autocomplete: "organization" },
  { id: "phone",      label: "Phone number",           autocomplete: "tel-national", type: "tel" },
  { id: "email",      label: "Email",                  autocomplete: "email", type: "email" },
  { id: "link",       label: "Website or Instagram profile link", autocomplete: "url", optional: true, wide: true }
];

/* type      : "single" (choose one) or "multi" (choose many)
   columns   : 2 shows the options side by side on wide screens
   exclusive : choosing this option clears the others (multi only)
   icon      : optional, must be a name from ICONS below           */
const QUESTIONS = [
  {
    id: "practice", number: 1, type: "single", fitTitle: true,
    title: "Which best describes your current practice?",
    options: [
      { label: "I run an independent clinic.",                    icon: "clinic" },
      { label: "I run a clinic with a team of doctors.",          icon: "team" },
      { label: "I consult at multiple hospitals or clinics.",     icon: "pin" },
      { label: "I own or manage a healthcare centre / hospital.", icon: "hospital" },
      { label: "I am building a new practice.",                   icon: "sprout" }
    ]
  },
  {
    id: "revenue", number: 2, type: "single", columns: 2,
    title: "What is your approximate average monthly revenue from your practice?",
    options: [
      { label: "Below ₹2 lakh" },
      { label: "₹2–5 lakh" },
      { label: "₹5–10 lakh" },
      { label: "₹10–25 lakh" },
      { label: "₹25–50 lakh" },
      { label: "Above ₹50 lakh" },
      { label: "Prefer not to disclose" }
    ]
  },
  {
    id: "idealPatient", number: 3, type: "single",
    title: "Who is the patient you most want your practice to attract?",
    options: [
      { label: "General patients looking for reliable treatment." },
      { label: "Patients with a specific condition or speciality-related need." },
      { label: "Premium patients looking for specialised care." },
      { label: "Patients seeking a second opinion or advanced treatment." },
      { label: "Patients from outside my city / international patients." },
      { label: "I haven't clearly defined this yet." }
    ]
  },
  {
    id: "discovery", number: 4, type: "multi", columns: 2, fullTitle: true,
    title: "Where do your patients currently discover you?",
    hint: "Select all that apply",
    options: [
      { label: "Existing patient referrals",       icon: "team" },
      { label: "Referrals from other doctors",     icon: "stethoscope" },
      { label: "Google Search / Google Maps",      icon: "search" },
      { label: "Instagram / Facebook",             icon: "camera" },
      { label: "YouTube",                          icon: "play" },
      { label: "Hospital or healthcare platforms", icon: "hospital" },
      { label: "Paid advertisements",              icon: "megaphone" },
      { label: "I don't have a clear idea.",       icon: "help", exclusive: true }
    ]
  },
  {
    id: "activeOn", number: 4, type: "multi", columns: 2,
    title: "Where are you currently active?",
    options: [
      { label: "Instagram",                  icon: "camera" },
      { label: "YouTube",                    icon: "play" },
      { label: "LinkedIn",                   icon: "briefcase" },
      { label: "Facebook",                   icon: "chat" },
      { label: "Website / blog",             icon: "globe" },
      { label: "Not active on social media", icon: "off", exclusive: true }
    ]
  },
  {
    id: "challenge", number: 5, type: "single",
    title: "What is the biggest thing holding your practice back right now?",
    options: [
      { label: "Not enough new patients despite having the expertise." },
      { label: "Patients don't know enough about my work or specialisation." },
      { label: "I depend too heavily on referrals." },
      { label: "I struggle to build a strong personal identity in my field." },
      { label: "My online presence doesn't reflect the quality of my practice." },
      { label: "Too much time goes into enquiries, appointments and follow-ups." },
      { label: "I want to expand, but don't have the right systems or team." },
      { label: "I am doing reasonably well, but I know my practice can grow much further." }
    ]
  },
  {
    id: "fiveYearGoal", number: 6, type: "single", wideTitle: true,
    title: "Imagine your practice five years from now. What would you genuinely like to achieve?",
    options: [
      { label: "Become a recognised name in my speciality." },
      { label: "Build a strong personal brand and a larger patient base." },
      { label: "Expand into multiple clinics / locations." },
      { label: "Build a hospital or a larger healthcare organisation." },
      { label: "Become a recognised educator, speaker or thought leader." },
      { label: "Build a practice that operates efficiently without depending on me for everything." },
      { label: "Maintain a high-quality, profitable practice with more personal freedom." }
    ]
  },
  {
    id: "clarity", number: 7, type: "single",
    title: "How clear are you about the steps needed to reach that five-year goal?",
    options: [
      { label: "Very clear. I have a defined plan and am already executing it." },
      { label: "I know what I want, but need the right people and systems." },
      { label: "I have some direction, but don't know how to put everything together." },
      { label: "I know I want something bigger, but haven't figured out the roadmap yet." }
    ]
  },
  {
    id: "camera", number: 8, type: "single",
    title: "How comfortable are you with being visible on camera?",
    hint: "Personal branding requires the doctor's involvement.",
    options: [
      { label: "Very comfortable. I can regularly record videos." },
      { label: "Comfortable, with some guidance and a proper team." },
      { label: "I can do interviews or guided recordings, but not regular self-recording." },
      { label: "I am not comfortable on camera, but open to trying." },
      { label: "I prefer to remain behind the scenes." }
    ]
  },
  {
    id: "investment", number: 9, type: "single", wideTitle: true,
    title: "If you found the right solution to your practice's current challenges, what level of investment would you be comfortable considering?",
    options: [
      { label: "Below ₹50,000" },
      { label: "₹50,000–₹1 lakh" },
      { label: "₹1–2.5 lakh" },
      { label: "₹2.5–5 lakh" },
      { label: "₹5 lakh or more" },
      { label: "I would need to understand the solution and expected value first." }
    ]
  },
  {
    id: "timeline", number: 10, type: "single",
    title: "When would you realistically want to start working on this?",
    options: [
      { label: "Immediately — I'm actively looking for the right partner." },
      { label: "Within the next 30 days." },
      { label: "Within 1–3 months." },
      { label: "Within 3–6 months." },
      { label: "Just exploring possibilities for now." }
    ]
  }
];

const ICONS = {
  clinic:      '<path d="M4 21V9l8-6 8 6v12H4Zm8-11v6m-3-3h6"/>',
  team:        '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5a3.5 3.5 0 0 1 0 6.500M17.5 14.500c2.100.7 3.500 2.800 3.500 5.500"/>',
  pin:         '<path d="M12 21s-7-6.2-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21Z"/><circle cx="12" cy="9.500" r="2.500"/>',
  hospital:    '<path d="M5 21V4h14v17M3 21h18M12 7v6m-3-3h6M10 21v-4h4v4"/>',
  sprout:      '<path d="M12 21v-9m0 0c0-4-3-6-8-6 0 4 3 6 8 6Zm0 0c0-5 3-8 8-8 0 5-3 8-8 8Z"/>',
  stethoscope: '<path d="M5 3v6a5 5 0 0 0 10 0V3M10 14v2a4.500 4.500 0 0 0 9 0v-2"/><circle cx="19" cy="12" r="2"/>',
  search:      '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  camera:      '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.200 6.800h.010"/>',
  play:        '<rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10 9 5 3-5 3V9Z"/>',
  megaphone:   '<path d="M4 10v4h4l9 5V5l-9 5H4Zm4 4 1.500 6M20 9.500v5"/>',
  help:        '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .9-1 1.700m0 3.300h.010"/>',
  briefcase:   '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
  chat:        '<path d="M21 11.500a8.500 8 0 0 1-12.500 7L3 20l1.700-4.500A8.500 8 0 1 1 21 11.500Z"/>',
  globe:       '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18-3-3-3-15 0-18Z"/>',
  off:         '<circle cx="12" cy="12" r="9"/><path d="m5.500 5.500 13 13"/>'
};

/* ================= Form logic (no need to edit) ================= */
const $ = id => document.getElementById(id);
const SCREENS = [
  { type: "welcome" },
  { type: "details" },
  ...QUESTIONS,
  { type: "thanks" }
];
const LAST_QUESTION = SCREENS.length - 2;

const answers = {};
const details = {};
// stays the same if "Try again" is pressed, so the database gets no duplicate rows
const submissionId = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
let current = 0;
let busy = false;         // blocks clicks while a screen is changing
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = ms => new Promise(done => setTimeout(done, reduceMotion ? 0 : ms));

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg(paths, className) {
  const holder = el("span");
  holder.innerHTML = `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  return holder.firstChild;
}

function setText(id, text) {
  $(id).textContent = text || "";
  $(id).hidden = !text;
}

function render() {
  const screen = SCREENS[current];
  const type = screen.type;
  const percent = Math.round(current / (SCREENS.length - 1) * 100);

  $("bar").style.width = percent + "%";
  $("progress").setAttribute("aria-valuenow", percent);
  $("progress").hidden = type === "welcome";
  $("back").hidden = type === "welcome" || type === "thanks";
  document.querySelector(".prompt").classList.toggle("wide", Boolean(screen.wideTitle));
  document.querySelector(".prompt").classList.toggle("full", Boolean(screen.fullTitle));
  document.querySelector(".prompt").classList.toggle("fit", Boolean(screen.fitTitle));
  document.body.classList.toggle("welcome", type === "welcome");
  document.body.classList.toggle("thanks", type === "thanks");

  if (type === "welcome") {
    heading("Practice Growth Assessment");
    $("body").replaceChildren(message(
      el("p", "", "Before we speak, let's understand where your practice stands and where you want to take it."),
      el("p", "", "This assessment helps us decide whether Whitecoat can genuinely add value to your practice. It takes approximately 3 minutes.")
    ));
    footerButton("Start assessment", () => goTo(current + 1));

  } else if (type === "details") {
    heading("Basic details");
    $("body").replaceChildren(detailsForm());
    const button = footerButton("Continue");
    button.type = "submit";     // submits the form above, so Enter works too
    button.setAttribute("form", "details");

  } else if (type === "thanks") {
    heading("Thank you, Doctor.");
    const booking = el("div", "card");
    booking.append(
      el("strong", "", "Consultation booking: ₹500"),
      el("p", "", "The amount is fully refundable after you attend your scheduled consultation.")
    );
    $("body").replaceChildren(message(
      el("p", "", "We review every assessment before confirming a consultation. If there's a genuine opportunity for us to help your practice, we'll speak about what makes sense for you  not push a standard package."),
      booking,
      el("p", "note", PRIVACY_NOTE)
    ));
    const link = el("a", "primary", "Confirm my slot");
    link.href = BOOKING_URL ? paymentLink() : "#";
    if (!BOOKING_URL) {
      link.addEventListener("click", event => {
        event.preventDefault();
        console.warn("Add your booking link to BOOKING_URL.");
      });
    }
    showFooter(link);

  } else {
    heading(screen.title, screen.hint);
    $("body").replaceChildren(optionList(screen));
    const last = current === LAST_QUESTION;
    if (screen.type === "multi" || last) {
      const button = footerButton(
        last ? "Submit assessment" : "Continue",
        () => last ? submit(button) : goTo(current + 1)
      );
      button.disabled = !(answers[screen.id] || []).length;
    } else {
      showFooter();       // single choice moves on by itself
    }
  }
}

function heading(title, hint) {
  setText("title", title);
  setText("hint", hint);
}

function message(...children) {
  const box = el("div", "message");
  box.append(...children);
  return box;
}

function showFooter(...children) {
  $("footer").replaceChildren(...children);
  $("footer").hidden = !children.length;
}

function footerButton(text, onClick) {
  const button = el("button", "primary", text);
  button.type = "button";
  if (onClick) button.addEventListener("click", onClick);
  showFooter(button);
  return button;
}

/* Filling in the same email and phone on the payment page lets the admin page
   match the payment to this response. */
function paymentLink() {
  const url = new URL(BOOKING_URL);
  if (details.email) url.searchParams.set("email", details.email);
  if (details.phone) url.searchParams.set("phone", details.phone);
  return url.href;
}

/* ---------- Basic details ---------- */

/* name@domain.ending : one "@", no spaces, no leading, trailing or double dots,
   and an ending of at least two letters. api/submit.js uses the same rule. */
const EMAIL_PATTERN = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const validEmail = value => value.length <= 254 && value.indexOf("@") <= 64 && EMAIL_PATTERN.test(value);

function problemWith(field, value) {
  if (!value) return field.optional ? "" : "This field is required.";
  if (field.type === "email" && !validEmail(value)) return "Enter a valid email address.";
  if (field.type === "tel" && !/^\d{10}$/.test(value)) return "Enter a 10-digit phone number.";
  return "";
}

/* Keeps digits only, at most 10. A pasted or auto-filled "+91" or "0" prefix is
   removed first, so that "+91 98765 43210" becomes "9876543210". */
function cleanPhone(value) {
  const text = value.trim();
  if (text === "+" || text === "+9") return text;       // "+91" is still being typed
  let digits = text.replace(/^\+\s*91/, "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

function showProblem(field, input, text) {
  const error = $(field.id + "-error");
  error.textContent = text;
  error.hidden = !text;
  input.setAttribute("aria-invalid", Boolean(text));
}

function detailsForm() {
  const form = el("form", "details");
  form.id = "details";
  form.noValidate = true;

  for (const [index, field] of FIELDS.entries()) {
    const wrap = el("div", "field" + (field.wide ? " wide" : ""));
    wrap.style.setProperty("--i", index);
    const label = el("label", "", field.label);
    label.htmlFor = field.id;
    if (field.optional) label.append(el("small", "", " (if available)"));

    const input = el("input");
    input.id = input.name = field.id;
    input.type = field.type || "text";
    input.autocomplete = field.autocomplete;
    if (field.type === "tel") input.inputMode = "numeric";    // number keypad on phones
    else input.maxLength = 200;
    input.placeholder = " ";    // invisible; lets the label know when the field is empty
    input.required = !field.optional;
    input.value = details[field.id] || "";
    input.setAttribute("aria-describedby", field.id + "-error");
    const control = el("div", "control");
    let accepted = input.value;
    input.addEventListener("input", event => {
      if (field.type === "tel") {
        const typed = input.value;
        let clean = cleanPhone(typed);
        let caret = (input.selectionStart ?? typed.length) - (typed.length - clean.length);
        // already 10 digits: ignore one more typed digit instead of dropping the last one
        if (accepted.length === 10 && event.data?.length === 1 && typed.replace(/\D/g, "").length === 11 && !typed.startsWith("0")) {
          clean = accepted;
        }
        if (clean !== typed) {
          input.value = clean;
          caret = Math.max(0, Math.min(caret, clean.length));
          input.setSelectionRange(caret, caret);
        }
        accepted = clean;
      }
      details[field.id] = input.value.trim();
      // clear the error as soon as the value becomes valid
      if (input.getAttribute("aria-invalid") === "true" && !problemWith(field, details[field.id])) {
        showProblem(field, input, "");
      }
    });

    // wrong email or phone: say so as soon as the person leaves the field
    if (field.type === "email" || field.type === "tel") {
      input.addEventListener("blur", () => {
        const value = input.value.trim();
        if (value && input.isConnected) showProblem(field, input, problemWith(field, value));
      });
    }

    const error = el("p", "error");
    error.id = field.id + "-error";
    error.hidden = true;

    control.append(input, label);     // label must follow the input for the CSS
    wrap.append(control, error);
    form.append(wrap);
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (busy) return;
    let firstBad;
    for (const field of FIELDS) {
      const input = form.elements.namedItem(field.id);
      if (field.type === "tel") input.value = cleanPhone(input.value);    // covers auto-fill
      details[field.id] = input.value.trim();
      const problem = problemWith(field, details[field.id]);
      showProblem(field, input, problem);
      if (problem && !firstBad) firstBad = input;
    }
    if (firstBad) firstBad.focus();
    else goTo(current + 1);
  });

  return form;
}

/* ---------- Questions ---------- */
function optionList(q) {
  const box = el("div", "options" + (q.columns === 2 ? " two" : ""));
  box.setAttribute("role", "group");
  box.setAttribute("aria-labelledby", "title");
  box.append(...q.options.map(option => {
    const button = el("button", "option");
    button.type = "button";
    button.dataset.label = option.label;
    button.setAttribute("aria-pressed", (answers[q.id] || []).includes(option.label));
    if (ICONS[option.icon]) button.append(svg(ICONS[option.icon], "icon"));
    button.append(el("span", "label", option.label));
    if (q.type === "multi") {
      const check = el("span", "check");
      check.append(svg('<path d="m5 12.500 4.500 4.500L19 7.500" stroke-width="3"/>', ""));
      button.append(check);
    }
    button.addEventListener("click", () => select(q, option, box));
    return button;
  }));
  return box;
}

async function select(q, option, box) {
  if (busy) return;
  const label = option.label;
  let chosen = new Set(answers[q.id]);

  if (q.type === "multi") {
    if (chosen.has(label)) {
      chosen.delete(label);
    } else if (option.exclusive) {
      chosen = new Set([label]);
    } else {
      q.options.filter(o => o.exclusive).forEach(o => chosen.delete(o.label));
      chosen.add(label);
    }
  } else {
    chosen = new Set([label]);
  }

  // keep answers in the same order as the options
  answers[q.id] = q.options.map(o => o.label).filter(l => chosen.has(l));
  for (const button of box.children) button.setAttribute("aria-pressed", chosen.has(button.dataset.label));

  const button = $("footer").querySelector("button");
  if (button) button.disabled = chosen.size === 0;

  if (q.type === "single" && current !== LAST_QUESTION) {
    busy = true;
    await wait(260);      // let the person see their choice
    busy = false;
    goTo(current + 1);
  }
}

/* ---------- Moving between screens ---------- */
async function goTo(index) {
  if (busy || index < 0 || index >= SCREENS.length) return;
  busy = true;

  const forward = index > current;
  const step = $("step");

  step.classList.add(forward ? "leave-left" : "leave-right");
  await wait(220);

  current = index;
  render();
  window.scrollTo(0, 0);

  // jump to the opposite side without animating, then slide in
  step.classList.add("no-anim");
  step.classList.remove("leave-left", "leave-right");
  step.classList.add(forward ? "leave-right" : "leave-left");
  void step.offsetWidth;
  step.classList.remove("no-anim", "leave-left", "leave-right");

  $("title").focus({ preventScroll: true });
  busy = false;
}

/* ---------- Sending the answers ---------- */
async function submit(button) {
  if (busy) return;
  busy = true;              // also blocks Back and the options while sending
  button.disabled = true;
  button.textContent = "Submitting...";
  document.querySelector(".send-error")?.remove();

  const result = { id: submissionId, details: { ...details } };
  for (const q of QUESTIONS) {
    result[q.id] = q.type === "multi" ? [...answers[q.id]] : answers[q.id][0];
  }

  try {
    await onComplete(result);
  } catch (error) {
    console.error(error);
    busy = false;
    button.disabled = false;
    button.textContent = "Try again";
    const note = el("p", "send-error", "We couldn't send your assessment. Please check your internet connection and try again.");
    note.setAttribute("role", "alert");
    $("body").append(note);
    note.scrollIntoView({ block: "center" });
    return;
  }

  busy = false;
  goTo(current + 1);
}

$("back").addEventListener("click", () => goTo(current - 1));

render();
