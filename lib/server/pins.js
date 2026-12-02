// Result-checker PINs.
//
// A PIN belongs to one student and one session: pins/{session}/{uid}.
// Buying one always buys it for the CURRENT session, so after 1 September a
// new one is needed. The PIN is stored hashed; the student sees it when it is
// issued and can generate a replacement for the same session at no cost.
//
// Payment is Paystack. Until PAYSTACK_SECRET_KEY is set, buying is switched
// off and the portal says "coming soon".

import crypto from "node:crypto";
import { read, write, adminDb } from "./firebase-admin";
import { ApiError, generatePin, hashPin, pinMatches } from "./api";
import { pinPrice, audit } from "./portal";
import { currentSession, sessionKey } from "@/lib/academic";

export const PIN_PURPOSE = "result-checker-pin";

export const paymentsEnabled = () => Boolean(process.env.PAYSTACK_SECRET_KEY);

// A test key would turn free test transactions into real PINs. Only allow it
// when someone has deliberately said so (for local testing).
const allowTestPayments = () => process.env.PAYSTACK_ALLOW_TEST === "true";

export async function pinRecord(uid, session) {
  return read(`pins/${sessionKey(session)}/${uid}`);
}

async function issue(uid, session, { reference, amount }) {
  const pin = generatePin();
  const { salt, hash } = await hashPin(pin);
  await write(`pins/${sessionKey(session)}/${uid}`, {
    salt,
    hash,
    issuedAt: Date.now(),
    reference: reference || null,
    amount: amount ?? null,
  });
  return pin;
}

/**
 * Paystack references may contain characters a database key cannot ("." "#"
 * "$" "[" "]" "/"), so key payments by a hash of the reference.
 */
const paymentKey = (reference) =>
  crypto.createHash("sha256").update(String(reference)).digest("hex");

/** Verify a Paystack transaction and issue this session's PIN. */
export async function redeemPayment(uid, email, reference) {
  if (!paymentsEnabled()) throw new ApiError("Online payment is coming soon.", 503);
  const ref = String(reference || "").trim();
  if (!/^[A-Za-z0-9_.=-]{6,100}$/.test(ref)) {
    throw new ApiError("That payment reference is not valid.", 400);
  }

  const session = currentSession();
  if (await pinRecord(uid, session)) {
    throw new ApiError("You already have a PIN for this session.", 409);
  }

  const key = paymentKey(ref);
  if (await read(`payments/${key}`)) {
    throw new ApiError("This payment has already been used.", 409);
  }

  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
    { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }, cache: "no-store" }
  );
  const payload = await res.json().catch(() => null);
  const tx = payload?.data;
  if (!res.ok || !payload?.status || tx?.status !== "success") {
    throw new ApiError("We could not confirm that payment.", 402);
  }
  if (tx.domain !== "live" && !allowTestPayments()) {
    throw new ApiError("That was a test payment, not a real one.", 402);
  }

  // The payment must have been started by this portal, for a PIN, for this
  // student, for this session. Otherwise any payment to the school's Paystack
  // account (school fees, say) could be redeemed as a PIN.
  const meta = tx.metadata || {};
  if (meta.purpose !== PIN_PURPOSE || meta.uid !== uid || meta.session !== session) {
    throw new ApiError("That payment was not for a result-checker PIN for this session.", 402);
  }

  const price = await pinPrice();
  const paidNaira = Number(tx.amount) / 100; // Paystack amounts are in kobo
  if (tx.currency !== "NGN" || paidNaira < price) {
    throw new ApiError(`The amount paid is less than ₦${price.toLocaleString()}.`, 402);
  }
  if (String(tx.customer?.email || "").toLowerCase() !== String(email).toLowerCase()) {
    throw new ApiError("That payment was made with a different email address.", 402);
  }

  // Claim the reference atomically so two tabs cannot both redeem it.
  const claim = await adminDb()
    .ref(`payments/${key}`)
    .transaction((cur) =>
      cur ? undefined : { reference: ref, uid, session, amount: paidNaira, at: Date.now() }
    );
  if (!claim.committed) throw new ApiError("This payment has already been used.", 409);

  // Issue the PIN only if this student has none yet for the session, also
  // atomically. If two different payments race, the second is refunded rather
  // than silently overwriting the first PIN.
  const pin = generatePin();
  const { salt, hash } = await hashPin(pin);
  const issued = await adminDb()
    .ref(`pins/${sessionKey(session)}/${uid}`)
    .transaction((cur) =>
      cur
        ? undefined
        : { salt, hash, issuedAt: Date.now(), reference: ref, amount: paidNaira }
    );
  if (!issued.committed) {
    await write(`payments/${key}/needsRefund`, true);
    await audit(email, "pin-duplicate-payment", { session, reference: ref, amount: paidNaira });
    throw new ApiError(
      "You already have a PIN for this session. This extra payment has been flagged for a refund — please contact the school office.",
      409
    );
  }

  await audit(email, "pin-purchased", { session, reference: ref, amount: paidNaira });
  return { pin, session };
}

/** Replace a lost PIN for a session already paid for. */
export async function regeneratePin(uid, email) {
  const session = currentSession();
  const existing = await pinRecord(uid, session);
  if (!existing) throw new ApiError("You have not bought a PIN for this session.", 404);
  const pin = await issue(uid, session, existing);
  await audit(email, "pin-regenerated", { session });
  return { pin, session };
}

// --- Brute-force guard -----------------------------------------------------
// Five wrong PINs within 15 minutes locks result checking for 15 minutes.

const MAX_TRIES = 5;
const WINDOW_MS = 15 * 60 * 1000;

async function checkLockout(uid) {
  const rec = await read(`pinAttempts/${uid}`);
  if (rec?.lockedUntil && rec.lockedUntil > Date.now()) {
    const mins = Math.ceil((rec.lockedUntil - Date.now()) / 60000);
    throw new ApiError(
      `Too many wrong PINs. Please try again in ${mins} minute${mins === 1 ? "" : "s"}.`,
      429
    );
  }
}

async function recordFailure(uid) {
  await adminDb()
    .ref(`pinAttempts/${uid}`)
    .transaction((cur) => {
      const now = Date.now();
      const fresh = !cur || now - (cur.firstAt || 0) > WINDOW_MS;
      const count = fresh ? 1 : (cur.count || 0) + 1;
      return {
        firstAt: fresh ? now : cur.firstAt,
        count,
        lockedUntil: count >= MAX_TRIES ? now + WINDOW_MS : null,
      };
    });
}

/** Throw unless `pin` is this student's PIN for `session`. */
export async function assertPin(uid, session, pin) {
  await checkLockout(uid);

  const record = await pinRecord(uid, session);
  if (!record) {
    throw new ApiError(
      `You need a result-checker PIN for the ${session} session. PINs are valid for one session only.`,
      402
    );
  }

  const clean = String(pin || "").replace(/\s/g, "");
  if (!/^\d{10}$/.test(clean) || !(await pinMatches(clean, record))) {
    await recordFailure(uid);
    throw new ApiError(`That PIN is not valid for the ${session} session.`, 403);
  }

  await adminDb().ref(`pinAttempts/${uid}`).remove();
}
