// Paystack, shared by every payment the school takes.
//
// Each payment is started on the server with a purpose and metadata, so a
// browser cannot choose its own price or redirect a payment to another purpose.
// Paystack confirms every successful charge to /api/paystack/webhook, signed
// with the secret key. Browser returns are checked against Paystack's API too.

import crypto from "node:crypto";
import { ApiError } from "./api";

const API = "https://api.paystack.co";

export const paystackConfigured = () => Boolean(process.env.PAYSTACK_SECRET_KEY);

// A test key would turn free test transactions into real records. Only allow it
// when someone has deliberately said so (for local testing).
export const allowTestPayments = () => process.env.PAYSTACK_ALLOW_TEST === "true";

function headers() {
  return {
    Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
    "Content-Type": "application/json",
  };
}

/**
 * Start a payment. amountNaira is whole naira; Paystack takes kobo.
 * Returns { url, reference } for the visitor to be sent to.
 */
export async function initializeTransaction({ email, amountNaira, purpose, metadata = {}, callbackUrl }) {
  const res = await fetch(`${API}/transaction/initialize`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      email,
      amount: Math.round(amountNaira * 100),
      currency: "NGN",
      callback_url: callbackUrl,
      metadata: { ...metadata, purpose },
    }),
    cache: "no-store",
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.status || !payload.data?.authorization_url) {
    throw new ApiError("Could not start the payment. Please try again.", 502);
  }
  return { url: payload.data.authorization_url, reference: payload.data.reference };
}

/** Ask Paystack for a transaction by reference. Returns the transaction, or null. */
export async function verifyTransaction(reference) {
  const res = await fetch(`${API}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: headers(),
    cache: "no-store",
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.status) return null;
  return payload.data || null;
}

/** True only if the webhook body was signed with our secret key. */
export function signatureValid(rawBody, signature) {
  if (!signature || !process.env.PAYSTACK_SECRET_KEY) return false;
  const expected = crypto
    .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Paystack references may contain characters a database key cannot ("." "#"
 * "$" "[" "]" "/"), so payments are keyed by a hash of the reference.
 */
export const paymentKey = (reference) =>
  crypto.createHash("sha256").update(String(reference)).digest("hex");

/** Checks every successful transaction must pass before it is used. */
export function checkUsable(tx) {
  if (tx?.status !== "success") return "That payment did not go through.";
  if (tx.domain !== "live" && !allowTestPayments()) return "That was a test payment, not a real one.";
  if (tx.currency !== "NGN") return "That payment was not made in naira.";
  return null;
}
