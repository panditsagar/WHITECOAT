/* Sends a FAKE payment message to your site, to test the payment status without money.
   Run on your own computer only:

     node test-payment.js                 -> Paid
     node test-payment.js failed          -> Failed
     node test-payment.js refunded        -> Refunded

   Optional email and phone (they must match a submitted form):
     node test-payment.js paid someone@example.com 9876543210

   Needs RAZORPAY_WEBHOOK_SECRET in the .env file, the same value as in Vercel. */
import { createHash, createHmac } from "node:crypto";

try { process.loadEnvFile(new URL(".env", import.meta.url)); } catch { /* no .env file */ }

const SITE = process.env.SITE_URL || "https://whitecoat.thenexoradigitals.in";
const [status = "paid", email = "test@example.com", phone = "9999999999"] = process.argv.slice(2);
const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!["paid", "failed", "refunded"].includes(status)) stop("Use: paid, failed or refunded");
if (!secret) stop("Add RAZORPAY_WEBHOOK_SECRET=your-secret to the .env file, then run this again.");

// the same email and phone always give the same test ID, so "paid" can later become "refunded"
const id = "pay_TEST_" + createHash("sha256").update(email.toLowerCase() + phone).digest("hex").slice(0, 12);
const payment = {
  id, amount: 50000, currency: "INR", email, contact: "+91" + phone, method: "test",
  created_at: Math.floor(Date.now() / 1000), amount_refunded: 0
};

async function send(event, extra = {}, refund) {
  const body = JSON.stringify({
    event,
    payload: { payment: { entity: { ...payment, ...extra } }, ...(refund ? { refund: { entity: refund } } : {}) }
  });
  const response = await fetch(SITE + "/api/razorpay-webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-razorpay-signature": createHmac("sha256", secret).update(body).digest("hex")
    },
    body,
    signal: AbortSignal.timeout(40000)
  }).catch(error => stop("Could not reach " + SITE + " (" + error.message + ")"));

  const result = await response.json().catch(() => ({}));
  if (response.ok && result.ok && !result.ignored) return;

  const reasons = {
    401: "Wrong secret: the value in .env is not the same as RAZORPAY_WEBHOOK_SECRET in Vercel. After changing it in Vercel, run: npx vercel --prod",
    404: "The webhook address was not found. Run: npx vercel --prod",
    500: "The site could not save it. Check DATABASE_URL in Vercel, and run schema.sql in Neon.",
    503: "RAZORPAY_WEBHOOK_SECRET is not set in Vercel. Add it, then run: npx vercel --prod"
  };
  stop(reasons[response.status] || `Not accepted (${response.status}) ${JSON.stringify(result)}`);
}

console.log(`Sending a fake "${status}" payment for ${email} / ${phone} to ${SITE}`);
if (status === "failed") {
  await send("payment.failed");
} else {
  await send("payment.captured");
  if (status === "refunded") await send("refund.processed", { amount_refunded: 50000 }, { amount: 50000 });
}
console.log("Accepted. Now click Refresh on the admin page.");
console.log("\nWhen you finish testing, run this in Neon's SQL Editor:");
console.log("  delete from payments where payment_id like 'pay_TEST%';");
console.log(`  delete from assessments where email = '${email.replace(/'/g, "''")}';   -- only if this was a test form`);
