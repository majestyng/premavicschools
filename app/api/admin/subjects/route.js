// /api/admin/subjects — the subject list of any classroom, for any term.
//
//   GET  ?classroom=year-3__lagos&term=1st&session=2026/2027
//   PUT  { classroom, term, session?, subjects:[{id?, name}] }   replace the whole list
//
// session defaults to the current one. Earlier sessions can be corrected.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { subjectsFor, checkTerm, checkSession, isClassroom, audit } from "@/lib/server/portal";
import { saveSubjects } from "@/lib/server/subjects";
import { currentSession } from "@/lib/academic";

export const GET = route(async (request) => {
  await callerWithRole(request, "admin");
  const params = new URL(request.url).searchParams;
  const classroom = params.get("classroom");
  if (!isClassroom(classroom)) throw new ApiError("Choose a classroom.", 400);
  const term = checkTerm(params.get("term"));
  const session = params.get("session") ? checkSession(params.get("session")) : currentSession();
  return ok({ session, term, classroom, subjects: await subjectsFor(session, term, classroom) });
});

export const PUT = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);
  if (!isClassroom(data.classroom)) throw new ApiError("Choose a classroom.", 400);
  const term = checkTerm(data.term);
  const session = data.session ? checkSession(data.session) : currentSession();

  const subjects = await saveSubjects({
    session,
    term,
    classroom: data.classroom,
    list: data.subjects,
  });
  await audit(admin.email, "subjects-saved", { session, term, classroom: data.classroom, count: subjects.length });
  return ok({ session, term, classroom: data.classroom, subjects });
});
