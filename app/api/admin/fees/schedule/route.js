// POST /api/admin/fees/schedule
// Creates every fee in the school's published price list for the current
// session (both campuses, every class) in one click. Fees already in the
// database are left exactly as they are, so it is safe to press again.

import { route, ok, callerWithRole } from "@/lib/server/api";
import { loadFeeSchedule } from "@/lib/server/feeSchedule";

export const POST = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  return ok(await loadFeeSchedule({ by: admin.email }));
});
