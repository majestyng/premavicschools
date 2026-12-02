// /api/staff/subjects — the subject list for this term, in the staff
// member's current classroom. Subjects are kept per session and per term,
// so next term (or next session) starts with its own list.
//
//   GET  ?term=1st                 -> { subjects, classroom, session, term }
//   PUT  { term, subjects:[{id?, name}] }   replace the whole list

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { write, adminDb } from "@/lib/server/firebase-admin";
import { staffClassroom, subjectsFor, checkTerm } from "@/lib/server/portal";
import { currentSession, sessionKey } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "staff");
  const term = checkTerm(new URL(request.url).searchParams.get("term"));
  const classroom = await staffClassroom(me.uid);
  const session = currentSession();
  return ok({ session, term, classroom, subjects: await subjectsFor(session, term, classroom) });
});

export const PUT = route(async (request) => {
  const me = await callerWithRole(request, "staff");
  const data = await body(request);
  const term = checkTerm(data.term);
  const classroom = await staffClassroom(me.uid);
  const session = currentSession();

  if (!Array.isArray(data.subjects)) throw new ApiError("Send a list of subjects.", 400);
  if (data.subjects.length > 40) throw new ApiError("That is too many subjects.", 400);

  const value = {};
  const names = new Set();
  data.subjects.forEach((s, i) => {
    const name = String(s?.name || "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (!name) return;
    const lower = name.toLowerCase();
    if (names.has(lower)) throw new ApiError(`"${name}" is listed twice.`, 400);
    names.add(lower);
    // Keep an existing id so results already entered stay attached.
    const id =
      s.id && /^[A-Za-z0-9_-]{1,40}$/.test(s.id) ? s.id : adminDb().ref().push().key;
    value[id] = { name, order: i };
  });

  await write(`subjects/${sessionKey(session)}/${term}/${classroom}`, value);
  return ok({ session, term, classroom, subjects: await subjectsFor(session, term, classroom) });
});
