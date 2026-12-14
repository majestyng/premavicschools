// /api/student/fees   (acts for the child in X-Student-Id, if one is set)
//   GET                            -> { bills, owed, reminders, paymentsEnabled }
//   POST { action:"pay", itemIds } -> { url, reference }   start a Paystack checkout
//   POST { reference }             -> confirm a payment Paystack sent the parent back with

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
    if (!Array.isArray(data.itemIds) || !data.itemIds.length) {
      throw new ApiError("Choose the bills to pay.", 400);
    }
    const origin = new URL(request.url).origin;
    return ok(
      await startFeeCheckout({
        uid: sid,
        email: me.email,
        itemIds: data.itemIds.map(String),
        callbackUrl: `${origin}/portal/student?payment=fees`,
      })
    );
  }

  if (!data.reference) throw new ApiError("Choose the bills to pay.", 400);
  await redeemFeePayment(sid, String(data.reference));
  return ok({ ...(await billsForStudent(sid)) });
});
