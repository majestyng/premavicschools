// POST /api/admin/fees/remind  { uids?: [...] }
// Sends a reminder to each parent with money owed (all of them if uids is
// left out). The reminder appears on the parent's portal.

import { route, body, ok, callerWithRole } from "@/lib/server/api";
import { audit } from "@/lib/server/portal";
import { sendReminders } from "@/lib/server/fees";

export const POST = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);
  const uids = Array.isArray(data.uids) ? data.uids.map(String) : null;
  const sent = await sendReminders(uids, admin.email);
  await audit(admin.email, "fee-reminders", { sent, uids: uids || "all" });
  return ok({ sent });
});
