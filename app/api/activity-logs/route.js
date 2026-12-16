// GET /api/activity-logs
//   Recent result uploads and updates, newest first. Admin only: each entry
//   names the staff or admin who made the change. Staff see who uploaded and
//   last updated a result underneath that result instead.
//   Each entry: action, student, class, campus, term, session, who did it
//   (name, email, role) and when.

import { route, ok, callerWithRole } from "@/lib/server/api";
import { recentActivity } from "@/lib/server/activity";

export const GET = route(async (request) => {
  await callerWithRole(request, "admin");
  return ok({ logs: await recentActivity() });
});
