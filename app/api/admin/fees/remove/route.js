// POST /api/admin/fees/remove  { name, session, term, scope }
//
// Removes one named fee for a session and term — every class and campus it is
// set for — in one go. Refused if anybody has paid it: payments are kept as
// the record of what was paid.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { adminDb, read } from "@/lib/server/firebase-admin";
import { audit } from "@/lib/server/portal";
import { feeItems } from "@/lib/server/fees";

export const POST = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);

  const name = String(data.name || "").trim();
  const session = String(data.session || "");
  if (!name || !session) throw new ApiError("Choose the fee to remove.", 400);
  const scope = data.scope === "session" ? "session" : "term";
  const term = scope === "session" ? null : String(data.term || "");

  const items = (await feeItems()).filter(
    (i) =>
      i.name === name &&
      i.session === session &&
      i.scope === scope &&
      (scope === "session" || i.term === term)
  );
  if (!items.length) throw new ApiError(`There is no "${name}" for ${session}.`, 404);

  const payments = (await read("feePayments")) || {};
  const paidFor = items.filter((i) => Object.keys(payments[i.id] || {}).length);
  if (paidFor.length) {
    throw new ApiError(
      `${name} has been paid for ${paidFor.length} ${paidFor.length === 1 ? "pupil" : "pupils"}, so it cannot be removed. Payments are kept as the record.`,
      409
    );
  }

  const removals = {};
  for (const item of items) removals[item.id] = null;
  await adminDb().ref("fees").update(removals);
  await audit(admin.email, "fee-removed", { name, session, term, scope, count: items.length });
  return ok({ removed: items.length });
});
