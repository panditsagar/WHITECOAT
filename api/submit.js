/* Server function: receives the form and saves it in Neon.
   Runs on the server only. Address: POST /api/submit */
import { neon } from "@neondatabase/serverless";

// ids come from script.js
const SINGLE = ["practice", "revenue", "idealPatient", "challenge", "fiveYearGoal", "clarity", "camera", "investment", "timeline"];
const MULTI = ["discovery", "activeOn"];
const MAX_BODY = 20000;
// same email rule as script.js
const EMAIL_PATTERN = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

const reply = (status, content) => Response.json(content, { status });

function text(value, max = 300) {
  return typeof value === "string" && value.trim().length <= max ? value.trim() : "";
}

/* Returns clean values, or throws a message saying what is wrong.
   The browser checks these too, but anyone can call this address directly. */
function check(data) {
  const details = data?.details ?? {};
  const row = { id: text(data?.id, 64) };
  if (!/^[a-z0-9-]{6,64}$/i.test(row.id)) throw "Invalid submission id";

  for (const key of ["name", "speciality", "city", "clinic", "phone", "email"]) {
    row[key] = text(details[key], 200);
    if (!row[key]) throw `Missing or invalid: ${key}`;
  }
  row.link = text(details.link, 200) || null;

  if (!EMAIL_PATTERN.test(row.email) || row.email.indexOf("@") > 64) throw "Invalid email";
  if (!/^\d{10}$/.test(row.phone)) throw "Invalid phone";    // exactly 10 digits

  for (const key of SINGLE) {
    row[key] = text(data[key]);
    if (!row[key]) throw `Missing or invalid: ${key}`;
  }
  for (const key of MULTI) {
    const list = Array.isArray(data[key]) ? data[key].map(item => text(item)) : [];
    if (!list.length || list.length > 15 || list.some(item => !item)) throw `Missing or invalid: ${key}`;
    row[key] = list;
  }
  return row;
}

export async function POST(request) {
  let row;
  try {
    const body = await request.text();
    if (body.length > MAX_BODY) return reply(413, { ok: false, error: "Too much data" });
    row = check(JSON.parse(body));
  } catch (problem) {
    return reply(400, { ok: false, error: typeof problem === "string" ? problem : "Invalid data" });
  }

  try {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    const sql = neon(process.env.DATABASE_URL);

    // values inside ${} are sent separately from the SQL, so they cannot change the query
    await sql`
      insert into assessments (
        submission_id, doctor_name, speciality, city, clinic, phone, email, link,
        practice, revenue, ideal_patient, discovery, active_on,
        challenge, five_year_goal, clarity, camera, investment, timeline
      ) values (
        ${row.id}, ${row.name}, ${row.speciality}, ${row.city}, ${row.clinic}, ${row.phone}, ${row.email}, ${row.link},
        ${row.practice}, ${row.revenue}, ${row.idealPatient}, ${row.discovery}, ${row.activeOn},
        ${row.challenge}, ${row.fiveYearGoal}, ${row.clarity}, ${row.camera}, ${row.investment}, ${row.timeline}
      )
      on conflict (submission_id) do update set
        updated_at = now(),
        doctor_name = excluded.doctor_name, speciality = excluded.speciality, city = excluded.city,
        clinic = excluded.clinic, phone = excluded.phone, email = excluded.email, link = excluded.link,
        practice = excluded.practice, revenue = excluded.revenue, ideal_patient = excluded.ideal_patient,
        discovery = excluded.discovery, active_on = excluded.active_on, challenge = excluded.challenge,
        five_year_goal = excluded.five_year_goal, clarity = excluded.clarity, camera = excluded.camera,
        investment = excluded.investment, timeline = excluded.timeline
    `;
    return reply(200, { ok: true });
  } catch (error) {
    console.error("Could not save the assessment:", error.message);   // visible in server logs only
    return reply(500, { ok: false, error: "Could not save" });
  }
}
