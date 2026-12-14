// /api/student/pin      (acts for the child in X-Student-Id, if one is set)
//   GET   -> { session, price, hasPin, paymentsEnabled, pendingReference }
//   POST  { action:"start" }        open a Paystack checkout for this session's PIN
//   POST  { reference }             verify a Paystack payment, return the new PIN
//   POST  { action:"regenerate" }   replace a lost PIN for this session

import { route, body, ok, callerWithRole, studentFor, ApiError } from "@/lib/server/api";
import { pinPrice } from "@/lib/server/portal";
import {
  pinRecord,
  pendingPayment,
  paymentsEnabled,
  redeemPayment,
  regeneratePin,
  PIN_PURPOSE,
} from "@/lib/server/pins";
import { initializeTransaction } from "@/lib/server/paystack";
import { currentSession } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const sid = await studentFor(request, me);
  const session = currentSession();
  const pending = await pendingPayment(sid, session);
  return ok({
    session,
    price: await pinPrice(),
    hasPin: Boolean(await pinRecord(sid, session)),
    paymentsEnabled: paymentsEnabled(),
    pendingReference: pending?.reference || null,
  });
});

// The amount and metadata are set here, on the server, so the browser cannot
// choose its own price. redeemPayment() then insists on this exact metadata.
async function startCheckout(sid, me, request) {
  if (!paymentsEnabled()) throw new ApiError("Online payment is coming soon.", 503);
  const session = currentSession();
  if (await pinRecord(sid, session)) {
    throw new ApiError("This student already has a PIN for this session.", 409);
  }
  const origin = new URL(request.url).origin;
  return initializeTransaction({
    email: me.email,
    amountNaira: await pinPrice(),
    purpose: PIN_PURPOSE,
    metadata: { uid: sid, session },
    callbackUrl: `${origin}/portal/student`,
  });
}

export const POST = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const sid = await studentFor(request, me);
  const data = await body(request);
  if (data.action === "start") return ok(await startCheckout(sid, me, request));
  if (data.action === "regenerate") return ok(await regeneratePin(sid, me.email));
  return ok(await redeemPayment(sid, me.email, data.reference));
});
