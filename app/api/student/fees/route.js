// /api/student/fees   (acts for the child in X-Student-Id, if one is set)
//   GET                                   -> { bills, owed, reminders, paymentsEnabled }
//   POST { action:"pay", items:[{id,amount?}] } -> { url, reference }  start a Paystack checkout
//   POST { action:"pay", itemIds }         -> same, paying those bills in full (older clients)
//   POST { reference }                    -> confirm a payment Paystack sent the parent back with
// School fees may be part-paid (70% first); other fees are paid in full.

import { route, body, ok, callerWithRole, studentFor, ApiError } from "@/lib/server/api";
import { billsForStudent, takeReminders, startFeeCheckout, redeemFeePayment } from "@/lib/server/fees";
import { paystackConfigured } from "@/lib/server/paystack";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const sid = await studentFor(request, me);
  const { bills, owed } = await billsForStudent(sid);
  return ok({
    bills,
    owed,
    // Handed out once, then marked seen: shown at the next login only.
    reminders: await takeReminders(sid),
    paymentsEnabled: paystackConfigured(),
  });
});

export const POST = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const sid = await studentFor(request, me);
  const data = await body(request);

  if (data.action === "pay") {
    // items: [{ id, amount? }]  (itemIds is still accepted from older clients)
    const items = Array.isArray(data.items)
      ? data.items
      : Array.isArray(data.itemIds)
        ? data.itemIds.map((id) => ({ id }))
        : [];
    if (!items.length) throw new ApiError("Choose the bills to pay.", 400);
    const origin = new URL(request.url).origin;
    return ok(
      await startFeeCheckout({
        uid: sid,
        email: me.email,
        items,
        callbackUrl: `${origin}/portal/student?payment=fees`,
      })
    );
  }

  if (!data.reference) throw new ApiError("Choose the bills to pay.", 400);
  await redeemFeePayment(sid, String(data.reference));
  return ok({ ...(await billsForStudent(sid)) });
});
