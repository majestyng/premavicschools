// GET /api/requests — children waiting for approval.
//   Admin: every request, from any class or campus (classrooms: null).
//   Staff: only requests for classrooms assigned to them (classrooms: [...]).

import { route, ok, callerWithRole } from "@/lib/server/api";
import { staffClassrooms } from "@/lib/server/portal";
import { allRequests } from "@/lib/server/wards";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "staff", "admin");
  const all = await allRequests();
  if (me.role === "admin") return ok({ requests: all, classrooms: null });

  const classrooms = await staffClassrooms(me.uid);
  return ok({
    requests: all.filter((r) => classrooms.includes(r.classroom)),
    classrooms,
  });
});
