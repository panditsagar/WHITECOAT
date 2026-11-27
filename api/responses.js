/* Server function for the admin page: returns all responses.
   Address: POST /api/responses
     { "password": "..." }  signs in and returns the responses
     { }                    returns them if already signed in
     { "logout": true }     signs out
   The password is checked here, on the server. */
import { neon } from "@neondatabase/serverless";
import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";

const MIN_PASSWORD = 8;
const MAX_FAILS = 10;                  // wrong tries allowed ...
const LOCK_MS = 15 * 60 * 1000;        // ... in 15 minutes
const fails = new Map();               // kept in server memory

const SESSION_SECONDS = 8 * 60 * 60;   // how long a sign-in lasts
const COOKIE = "wc_admin";

const reply = (status, content, headers = {}) =>
  Response.json(content, { status, headers: { "Cache-Control": "no-store", ...headers } });

// compares in constant time, so timing reveals nothing about the password
const digest = value => createHash("sha256").update(value).digest();
const matches = (a, b) => timingSafeEqual(digest(a), digest(b));

/* ---------- Staying signed in ----------
   After a correct password the browser gets a cookie holding only an expiry time
   and a signature. The password itself is never stored in the browser.
   Changing ADMIN_PASSWORD signs everyone out. */
let keyCache = {};
function signature(expires, password) {
  if (keyCache.password !== password) {
    keyCache = { password, key: scryptSync(password, "whitecoat-admin-session", 32) };
  }
  return createHmac("sha256", keyCache.key).update(String(expires)).digest("hex");
}

function signedIn(request, password) {
  const found = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([a-f0-9]{64})(?:;|$)`));
  if (!found) return false;
  const [, expires, given] = found;
  return Number(expires) > Date.now() && matches(given, signature(expires, password));
}

// HttpOnly: page scripts cannot read it. SameSite=Strict: other websites cannot use it.
function cookie(request, value, seconds) {
  const https = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  return `${COOKIE}=${value}; Path=/api/responses; Max-Age=${seconds}; HttpOnly; SameSite=Strict${https ? "; Secure" : ""}`;
}

/* Gives each payment to one response with the same email or phone number:
   the newest one sent before the payment. Returns the payments that match nobody. */
function attachPayments(rows, payments) {          // rows are newest first
  for (const row of rows) row.payments = [];
  const unmatched = [];
  for (const payment of payments) {
    const sameEmail = row => Boolean(payment.email) && row.email.toLowerCase() === payment.email;
    const samePhone = row => Boolean(payment.phone) && row.phone.replace(/\D/g, "").slice(-10) === payment.phone;
    let found = rows.filter(row => sameEmail(row) && samePhone(row));
    if (!found.length) found = rows.filter(sameEmail);
    if (!found.length) found = rows.filter(samePhone);

    if (!found.length) {
      unmatched.push(payment);
      continue;
    }
    const leeway = 5 * 60 * 1000;
    const target = found.find(row => new Date(row.created_at) - new Date(payment.paid_at) <= leeway) || found.at(-1);
    target.payments.push(payment);
  }
  return unmatched;
}

export async function POST(request) {
  const expected = process.env.ADMIN_PASSWORD || "";
  if (expected.length < MIN_PASSWORD) {
    return reply(503, { ok: false, error: `Admin login is not set up. Add ADMIN_PASSWORD (at least ${MIN_PASSWORD} characters) on the server.` });
  }

  let password, logout;
  try {
    ({ password, logout } = JSON.parse(await request.text()));
  } catch {
    return reply(400, { ok: false, error: "Invalid request" });
  }

  if (logout === true) {
    return reply(200, { ok: true }, { "Set-Cookie": cookie(request, "", 0) });
  }

  const headers = {};
  if (password === undefined) {
    if (!signedIn(request, expected)) return reply(401, { ok: false, error: "Please sign in" });
  } else {
    const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    let record = fails.get(visitor);
    if (record && Date.now() - record.since > LOCK_MS) record = undefined;
    if (record && record.count >= MAX_FAILS) {
      return reply(429, { ok: false, error: "Too many wrong passwords. Try again in 15 minutes." });
    }
    if (typeof password !== "string" || !matches(password, expected)) {
      fails.set(visitor, { count: (record?.count || 0) + 1, since: record?.since || Date.now() });
      await new Promise(done => setTimeout(done, 800));    // slows down guessing
      return reply(401, { ok: false, error: "Wrong password" });
    }
    fails.delete(visitor);
    const expires = Date.now() + SESSION_SECONDS * 1000;
    headers["Set-Cookie"] = cookie(request, `${expires}.${signature(expires, expected)}`, SESSION_SECONDS);
  }

  try {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    const sql = neon(process.env.DATABASE_URL);
    const rows = await sql`
      select submission_id, created_at, doctor_name, speciality, city, clinic, phone, email, link,
             practice, revenue, ideal_patient, discovery, active_on, challenge,
             five_year_goal, clarity, camera, investment, timeline
      from assessments
      order by created_at desc
      limit 5000
    `;

    // the payments table exists only after the new part of schema.sql has been run
    const [{ ready }] = await sql`select to_regclass('public.payments') is not null as ready`;
    const payments = ready ? await sql`
      select payment_id, status, amount, amount_refunded, email, phone, method, paid_at
      from payments
      order by paid_at desc
      limit 5000
    ` : [];
    const unmatched = attachPayments(rows, payments);

    return reply(200, { ok: true, rows, unmatched, paymentsReady: ready }, headers);
  } catch (error) {
    console.error("Could not load responses:", error.message);
    return reply(500, { ok: false, error: "Could not load the responses" });
  }
}
