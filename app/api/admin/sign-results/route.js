// GET  /api/admin/sign-results -> { items }   every uploaded result that has no
//                                              Head Teacher's remark yet
// GET  ?uid=&session=&term=     -> { preview } one result, exactly as it stands
//                                              now, for the remark preview
// POST { uid, session, term, headRemark }     add the remark to one of them
//
// Admins only. A result with a remark (in the assessment block or as the
// older headRemark field) never appears in the list, so the tab only ever
// shows what still needs signing.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { read, write } from "@/lib/server/firebase-admin";
import { checkTerm, checkSession, audit, allStudents, headSignature } from "@/lib/server/portal";
import { passportFor } from "@/lib/server/passports";
import { logResultActivity } from "@/lib/server/activity";
import { sessionKey, sessionLabel, TERMS } from "@/lib/academic";

/** The remark as the result sheet and PDF read it, whichever field holds it. */
const remarkOf = (r) => String(r?.assessment?.headTeacherComment || r?.headRemark || "").trim();

const termIndex = (t) => TERMS.findIndex((x) => x.id === t);

export const GET = route(async (request) => {
  await callerWithRole(request, "admin");

  const params = new URL(request.url).searchParams;
  const uid = params.get("uid");

  // One result on its own, for the preview shown above the remark box: the
  // sheet exactly as it stands now (scores, class teacher's comment, ratings)
  // so the Head Teacher's remark can be written with the pupil in view.
  if (uid) {
    const session = checkSession(params.get("session"));
    const term = checkTerm(params.get("term"));
    const result = await read(`results/${sessionKey(session)}/${term}/${uid}`);
    if (!result) throw new ApiError("That result has not been uploaded yet.", 404);
    const student = (await read(`students/${uid}`)) || {};
    return ok({
      preview: {
        result,
        name: student.bio?.fullName || "",
        email: student.email || "",
        passport: (await passportFor(uid)) || null,
        signature: await headSignature(),
      },
    });
  }

  const tree = (await read("results")) || {};
  const students = await allStudents();
  const byUid = Object.fromEntries(students.map((s) => [s.uid, s]));

  const items = [];
  for (const [skey, terms] of Object.entries(tree)) {
    if (!terms || typeof terms !== "object") continue;
    for (const [term, rows] of Object.entries(terms)) {
      if (!rows || typeof rows !== "object") continue;
      for (const [uid, result] of Object.entries(rows)) {
        if (!result || typeof result !== "object") continue;
        if (remarkOf(result)) continue; // already signed
        const student = byUid[uid];
        items.push({
          uid,
          session: sessionLabel(skey),
          term,
          name: student?.bio?.fullName || "",
          class: result.class || null,
          campus: result.campus || student?.campus || null,
          uploadedAt: result.updatedAt || result.uploadedAt || null,
        });
      }
    }
  }

  items.sort(
    (a, b) =>
      (a.name || "").localeCompare(b.name || "") ||
      (b.session || "").localeCompare(a.session || "") ||
      termIndex(a.term) - termIndex(b.term)
  );
  return ok({ items });
});

export const POST = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);
  if (!data.uid) throw new ApiError("Choose a result.", 400);

  const session = checkSession(data.session);
  const term = checkTerm(data.term);
  const remark = String(data.headRemark || "").trim().slice(0, 600);
  if (!remark) throw new ApiError("Write the Head Teacher's remark.", 400);

  const path = `results/${sessionKey(session)}/${term}/${data.uid}`;
  const existing = await read(path);
  if (!existing) throw new ApiError("That result has not been uploaded yet.", 404);

  const now = Date.now();
  // Results with an assessment carry the remark there, so the Head Teacher's
  // signature from Settings shows with it. Older results keep the headRemark
  // field, which the sheet and the PDF read as a fallback.
  const assessment = existing.assessment
    ? { ...existing.assessment, headTeacherComment: remark, headTeacherSign: "" }
    : existing.assessment ?? null;

  await write(path, {
    ...existing,
    ...(assessment ? { assessment } : {}),
    ...(assessment ? {} : { headRemark: remark }),
    updatedBy: admin.email,
    updatedAt: now,
    correctedBy: admin.email,
    correctedAt: now,
  });

  const student = (await read(`students/${data.uid}`)) || {};
  await logResultActivity({
    action: "updated",
    studentUid: data.uid,
    studentName: student.bio?.fullName || "",
    className: existing.class || student.baseline?.class || null,
    campus: existing.campus || student.campus || null,
    session,
    term,
    actor: { email: admin.email, name: admin.profile?.name || "", role: "admin" },
  });
  await audit(admin.email, "head-remark-added", { uid: data.uid, session, term });

  return ok({ saved: true });
});
