// /api/staff/subjects — the subject list for this term, in the staff
// member's classroom. Read only: the administrator sets subjects at
// /api/admin/subjects.
//
//   GET  ?term=1st   -> { subjects, classroom, session, term }

import { route, callerWithRole, ok } from "@/lib/server/api";
import { staffClassroom, subjectsFor, checkTerm } from "@/lib/server/portal";
import { currentSession } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "staff");
  const term = checkTerm(new URL(request.url).searchParams.get("term"));
  const classroom = await staffClassroom(me.uid);
  const session = currentSession();
  return ok({ session, term, classroom, subjects: await subjectsFor(session, term, classroom) });
});
