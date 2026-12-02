// /api/student/pin
//   GET   -> { session, price, hasPin, paymentsEnabled }
//   POST  { action:"start" }        open a Paystack checkout for this session's PIN
//   POST  { reference }             verify a Paystack payment, return the new PIN
//   POST  { action:"regenerate" }   replace a lost PIN for this session

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { pinPrice } from "@/lib/server/portal";
import {
  pinRecord,
  paymentsEnabled,
  redeemPayment,
  regeneratePin,
  PIN_PURPOSE,
} from "@/lib/server/pins";
import { currentSession } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const session = currentSession();
  return ok({
    session,
    price: await pinPrice(),
    hasPin: Boolean(await pinRecord(me.uid, session)),
    paymentsEnabled: paymentsEnabled(),
  });
});

// The amount and metadata are set here, on the server, so the browser cannot
// choose its own price. redeemPayment() then insists on this exact metadata.
async function startCheckout(me, request) {
  if (!paymentsEnabled()) throw new ApiError("Online payment is coming soon.", 503);
  const session = currentSession();
  if (await pinRecord(me.uid, session)) {
    throw new ApiError("You already have a PIN for this session.", 409);
  }
  const price = await pinPrice();
  const origin = new URL(request.url).origin;

  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: me.email,
      amount: price * 100, // kobo
      currency: "NGN",
      callback_url: `${origin}/portal/student`,
      metadata: { purpose: PIN_PURPOSE, uid: me.uid, session },
    }),
    cache: "no-store",
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.status || !payload.data?.authorization_url) {
    throw new ApiError("Could not start the payment. Please try again.", 502);
  }
  return { url: payload.data.authorization_url, reference: payload.data.reference };
}

export const POST = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const data = await body(request);
  if (data.action === "start") return ok(await startCheckout(me, request));
  if (data.action === "regenerate") return ok(await regeneratePin(me.uid, me.email));
  return ok(await redeemPayment(me.uid, me.email, data.reference));
});
