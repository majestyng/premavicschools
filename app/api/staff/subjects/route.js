// /api/staff/subjects — the subject list for a term, in one of the staff
// member's assigned classrooms. Read only: the administrator sets subjects at
// /api/admin/subjects.
//
//   GET  ?term=1st&classroom=year-3__lagos
//        -> { subjects, classroom, classrooms, session, term }
//   Without `classroom`, the staff member's only classroom is used; with
//   several assigned, `classroom` comes back null with an empty subject list
//   until one is chosen.

import { route, callerWithRole, ok, ApiError } from "@/lib/server/api";
import { isClassroom, staffClassrooms, subjectsFor, checkTerm } from "@/lib/server/portal";
import { currentSession } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "staff");
  const params = new URL(request.url).searchParams;
  const term = checkTerm(params.get("term"));
  const session = currentSession();

  const classrooms = await staffClassrooms(me.uid);
  if (!classrooms.length) {
    throw new ApiError("You have not been assigned a classroom yet. Ask an administrator.", 403);
  }

  const requested = params.get("classroom");
  let classroom = null;
  if (requested) {
    if (!isClassroom(requested)) throw new ApiError("Choose a classroom.", 400);
    if (!classrooms.includes(requested)) {
      throw new ApiError("That classroom is not assigned to you.", 403);
    }
    classroom = requested;
  } else if (classrooms.length === 1) {
    classroom = classrooms[0];
  }

  return ok({
    session,
    term,
    classroom,
    classrooms,
    subjects: classroom ? await subjectsFor(session, term, classroom) : [],
  });
});
