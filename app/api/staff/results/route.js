// /api/staff/results — one pupil's result for this term.
//
//   GET  ?term=1st&student=<uid>
//   PUT  { term, student, scores:{ subjectId:{ca,exam} }, comment }
//
// Staff can only write for the CURRENT session, and only for pupils in their
// classroom TODAY. Both are re-checked on every request. Corrections to an
// earlier session are made by an administrator.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { read } from "@/lib/server/firebase-admin";
import { assertTeaches, subjectsFor, checkTerm } from "@/lib/server/portal";
import { saveResult } from "@/lib/server/results";
import { currentSession, sessionKey } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "staff");
  const params = new URL(request.url).searchParams;
  const term = checkTerm(params.get("term"));
  const studentUid = params.get("student");
  if (!studentUid) throw new ApiError("Choose a pupil.", 400);

  const { classroom, student, placement } = await assertTeaches(me.uid, studentUid);
  const session = currentSession();
  const result = await read(`results/${sessionKey(session)}/${term}/${studentUid}`);

  return ok({
    session,
    term,
    classroom,
    student: {
      uid: studentUid,
      name: student.bio?.fullName || "",
      email: student.email,
      class: placement.class,
      campus: placement.campus,
    },
    subjects: await subjectsFor(session, term, classroom),
    result: result || null,
  });
});

export const PUT = route(async (request) => {
  const me = await callerWithRole(request, "staff");
  const data = await body(request);
  const term = checkTerm(data.term);
  if (!data.student) throw new ApiError("Choose a pupil.", 400);

  const { classroom, placement } = await assertTeaches(me.uid, data.student);
  const session = currentSession();
  const subjects = await subjectsFor(session, term, classroom);
  if (!subjects.length) throw new ApiError("Add this term's subjects first.", 400);

  await saveResult({
    session,
    term,
    studentUid: data.student,
    subjects,
    scores: data.scores,
    comment: data.comment,
    assessment: data.assessment,
    meta: { class: placement.class, campus: placement.campus, classroom },
    by: me.email,
    actor: { email: me.email, name: me.profile?.name || "", role: "staff" },
  });

  return ok({ saved: true });
});
