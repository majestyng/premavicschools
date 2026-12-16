// PUT /api/admin/results — correct a result in any session.
//   { uid, session, term, subjects:[{ id, name }], scores:{ id:{ca,exam} },
//     comment, headRemark, assessment? }
//
// Staff can only write the current session. Once 1 September passes, last
// session's results are locked to them, so corrections come through here.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { read, adminDb } from "@/lib/server/firebase-admin";
import { checkTerm, checkSession, audit } from "@/lib/server/portal";
import { saveResult } from "@/lib/server/results";

export const PUT = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);
  const session = checkSession(data.session);
  const term = checkTerm(data.term);
  if (!data.uid) throw new ApiError("Choose a pupil.", 400);

  const student = await read(`students/${data.uid}`);
  if (!student) throw new ApiError("Student not found.", 404);

  if (!Array.isArray(data.subjects) || data.subjects.length > 40) {
    throw new ApiError("Send the list of subjects being edited.", 400);
  }
  const subjects = data.subjects
    .map((s, i) => ({
      id: s?.id && /^[A-Za-z0-9_-]{1,40}$/.test(s.id) ? s.id : adminDb().ref().push().key,
      name: String(s?.name || "").trim().replace(/\s+/g, " ").slice(0, 60),
      order: Number.isFinite(Number(s?.order)) ? Number(s.order) : i,
    }))
    .filter((s) => s.name);

  await saveResult({
    session,
    term,
    studentUid: data.uid,
    subjects,
    scores: data.scores,
    comment: data.comment,
    headRemark: data.headRemark,
    assessment: data.assessment,
    meta: null, // keep the class and classroom it was first recorded with
    by: admin.email,
    actor: { email: admin.email, name: admin.profile?.name || "", role: "admin" },
  });

  await audit(admin.email, "correct-result", { uid: data.uid, session, term });
  return ok({ saved: true });
});
