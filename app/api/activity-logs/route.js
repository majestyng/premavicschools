// GET /api/activity-logs
//   Recent result uploads and updates, newest first. Staff and admin.
//   Each entry: action, student, class, campus, term, session, who did it
//   (name, email, role) and when.

import { route, ok, callerWithRole } from "@/lib/server/api";
import { recentActivity } from "@/lib/server/activity";

export const GET = route(async (request) => {
  await callerWithRole(request, "staff", "admin");
  return ok({ logs: await recentActivity() });
});
