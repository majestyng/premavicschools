// GET /api/staff/students — pupils in my classroom right now.
// When an admin reassigns me, this list changes on the next request.

import { route, ok, callerWithRole } from "@/lib/server/api";
import { staffClassroom, studentsInClassroom } from "@/lib/server/portal";
import { currentSession } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "staff");
  const classroom = await staffClassroom(me.uid);
  return ok({
    session: currentSession(),
    classroom,
    students: await studentsInClassroom(classroom),
  });
});
