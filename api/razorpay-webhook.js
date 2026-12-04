/* Razorpay calls this address when a payment is made, fails or is refunded.
   Address: POST /api/razorpay-webhook
   Only messages signed with RAZORPAY_WEBHOOK_SECRET are accepted. */
import { neon } from "@neondatabase/serverless";
import { createHmac, timingSafeEqual } from "node:crypto";

/* The consultation fee in paise (49900 = Rs 499). A little extra is allowed in case
   Razorpay adds a convenience fee. Other amounts are ignored. Change if the fee changes. */
const MIN_AMOUNT = 49900;
const MAX_AMOUNT = 55000;

const EVENTS = {
  "payment.authorized": "authorized",   // money held, not yet captured
  "payment.captured":   "captured",     // paid
  "payment.failed":     "failed",
  "refund.processed":   "captured"      // paid earlier, now (partly) refunded
};

const reply = (status, content) => Response.json(content, { status });

function signedByRazorpay(body, signature, secret) {
  const expected = createHmac("sha256", secret).update(body).digest();
  const given = Buffer.from(signature || "", "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const text = (value, max = 200) => (typeof value === "string" && value.length <= max ? value.trim() : "") || null;

export async function POST(request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return reply(503, { ok: false, error: "Webhook is not set up" });

  const body = await request.text();      // the signature is for these exact characters
  if (body.length > 100000) return reply(413, { ok: false });
  if (!signedByRazorpay(body, request.headers.get("x-razorpay-signature"), secret)) {
    return reply(401, { ok: false, error: "Wrong signature" });
  }

  let data;
  try {
    data = JSON.parse(body);
  } catch {
    return reply(400, { ok: false });
  }

  const status = Object.hasOwn(EVENTS, data?.event) ? EVENTS[data.event] : null;
  const payment = data?.payload?.payment?.entity;
  // answer 200 to messages we don't need, so Razorpay does not keep resending them
  if (!status || !payment) return reply(200, { ok: true, ignored: true });

  const id = text(payment.id, 64);
  const { amount, currency, created_at: created } = payment;
  if (!id || currency !== "INR" || !Number.isInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT || !Number.isInteger(created)) {
    return reply(200, { ok: true, ignored: true });
  }

  const refunded = Math.max(
    Number(payment.amount_refunded) || 0,
    data.event === "refund.processed" ? Number(data.payload.refund?.entity?.amount) || 0 : 0
  );
  const email = text(payment.email)?.toLowerCase() ?? null;
  const phone = String(payment.contact ?? "").replace(/\D/g, "").slice(-10) || null;

  try {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    const sql = neon(process.env.DATABASE_URL);

    // messages can arrive twice or out of order: the status only ever moves forward
    await sql`
      insert into payments (payment_id, status, amount, amount_refunded, email, phone, method, paid_at)
      values (${id}, ${status}, ${amount}, ${refunded}, ${email}, ${phone}, ${text(payment.method, 40)}, to_timestamp(${created}))
      on conflict (payment_id) do update set
        status = case
          when array_position(array['failed','authorized','captured'], excluded.status)
             > array_position(array['failed','authorized','captured'], payments.status)
          then excluded.status else payments.status end,
        amount_refunded = greatest(payments.amount_refunded, excluded.amount_refunded),
        email = coalesce(excluded.email, payments.email),
        phone = coalesce(excluded.phone, payments.phone),
        method = coalesce(excluded.method, payments.method),
        updated_at = now()
    `;
    return reply(200, { ok: true });
  } catch (error) {
    console.error("Could not save the payment:", error.message);
    return reply(500, { ok: false });     // Razorpay will try again later
  }
}
