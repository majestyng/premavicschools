// /api/student/fees
//   GET                          -> { bills, owed, reminders, paymentsEnabled }
//   POST { action:"pay", itemIds } -> { url, reference }   start a Paystack checkout
//   POST { reference }           -> confirm a payment Paystack sent the parent back with

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { billsForStudent, remindersFor, startFeeCheckout, redeemFeePayment } from "@/lib/server/fees";
import { paystackConfigured } from "@/lib/server/paystack";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const { bills, owed } = await billsForStudent(me.uid);
  return ok({
    bills,
    owed,
    reminders: await remindersFor(me.uid),
    paymentsEnabled: paystackConfigured(),
  });
});

export const POST = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const data = await body(request);

  if (data.action === "pay") {
    if (!Array.isArray(data.itemIds) || !data.itemIds.length) {
      throw new ApiError("Choose the bills to pay.", 400);
    }
    const origin = new URL(request.url).origin;
    return ok(
      await startFeeCheckout({
        uid: me.uid,
        email: me.email,
        itemIds: data.itemIds.map(String),
        callbackUrl: `${origin}/portal/student?payment=fees`,
      })
    );
  }

  if (!data.reference) throw new ApiError("Choose the bills to pay.", 400);
  await redeemFeePayment(me.uid, String(data.reference));
  return ok({ ...(await billsForStudent(me.uid)) });
});
