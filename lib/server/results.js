// Writing a result, shared by staff (current session, own classroom) and
// admins (any session, any pupil, for corrections).

import { read, write } from "./firebase-admin";
import { ApiError } from "./api";
import { MAX_SCORES, sessionKey } from "@/lib/academic";
import {
  AFFECTIVE_TRAITS,
  PSYCHOMOTOR_SKILLS,
  hasAssessment,
} from "@/lib/assessment";
import { logResultActivity } from "./activity";

function score(value, max, label) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > max) {
    throw new ApiError(`${label} must be between 0 and ${max}.`, 400);
  }
  return Math.round(n * 10) / 10;
}

/** Ratings must be whole numbers from 1 to 5; anything else is refused. */
function ratings(list, source, group) {
  const out = {};
  for (const item of list) {
    const raw = source?.[item.id];
    if (raw === undefined || raw === null || raw === "") continue;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 5) {
      throw new ApiError(`${group} - ${item.label} must be a whole number from 1 to 5.`, 400);
    }
    out[item.id] = n;
  }
  return out;
}

const text = (v, max) => String(v ?? "").trim().slice(0, max);

/** Validate and tidy the affective/psychomotor block. Null when nothing is filled in. */
export function cleanAssessment(input) {
  if (input === null) return null;
  if (typeof input !== "object") throw new ApiError("Send the assessment as an object.", 400);

  const out = {
    affective: ratings(AFFECTIVE_TRAITS, input.affective, "Affective traits"),
    psychomotor: ratings(PSYCHOMOTOR_SKILLS, input.psychomotor, "Psychomotor skills"),
    classTeacherComment: text(input.classTeacherComment, 600),
    classTeacherSign: text(input.classTeacherSign, 200),
    headTeacherComment: text(input.headTeacherComment, 600),
    headTeacherSign: text(input.headTeacherSign, 200),
  };

  const filled = Boolean(
    Object.keys(out.affective).length ||
      Object.keys(out.psychomotor).length ||
      out.classTeacherComment ||
      out.classTeacherSign ||
      out.headTeacherComment ||
      out.headTeacherSign
  );
  return filled ? out : null;
}

/**
 * Save scores for the given subjects, MERGED into what is already stored.
 *
 * A subject that is no longer on the list keeps its scores, so removing or
 * renaming a subject never silently deletes marks already entered. To drop a
 * subject from a result sheet, clear its scores and save.
 *
 *   subjects: [{ id, name, order }]   the subjects being edited
 *   scores:   { [id]: { ca, exam } }
 *   meta:     { class, campus, classroom }  recorded with the result
 *   headRemark: the Head Teacher's remark for the whole result (admin only).
 *               undefined leaves the existing remark as it is.
 *   assessment: affective traits, psychomotor skills and remarks (Nursery 1 to
 *               Year 6 only). undefined leaves the existing block as it is;
 *               null clears it.
 *   actor:    { email, name, role }  who is saving, for the activity log.
 */
export async function saveResult({
  session,
  term,
  studentUid,
  subjects,
  scores,
  comment,
  headRemark,
  assessment,
  meta,
  by,
  actor,
}) {
  const path = `results/${sessionKey(session)}/${term}/${studentUid}`;
  const existing = (await read(path)) || {};
  const merged = { ...(existing.subjects || {}) };

  for (const subj of subjects) {
    const s = scores?.[subj.id] || {};
    const row = {
      name: subj.name, // copied in, so renaming later does not rewrite history
      ca: score(s.ca, MAX_SCORES.ca, `${subj.name} CA`),
      exam: score(s.exam, MAX_SCORES.exam, `${subj.name} exam`),
      order: subj.order ?? 0,
    };
    // Both cleared: take the subject off this pupil's sheet.
    if (row.ca == null && row.exam == null) delete merged[subj.id];
    else merged[subj.id] = row;
  }

  const className = meta?.class ?? existing.class ?? null;

  // The behavioural section only exists for Nursery 1 to Year 6. Anything
  // sent for another class is dropped rather than stored.
  let assessmentOut = existing.assessment ?? null;
  if (assessment !== undefined) {
    assessmentOut = hasAssessment(className) ? cleanAssessment(assessment) : null;
    if (assessmentOut) {
      if (actor?.role !== "admin") {
        // Only an administrator writes the Head Teacher's comment, so staff
        // cannot change it (or its signature) even by calling the API.
        assessmentOut.headTeacherComment = existing.assessment?.headTeacherComment || "";
        assessmentOut.headTeacherSign = existing.assessment?.headTeacherSign || "";
      } else {
        // The Head Teacher's signature is shown with the comment from the
        // administrator's settings when the result is displayed, so nothing
        // large is copied into every result.
        assessmentOut.headTeacherSign = "";
      }
    }
  }

  // Keep the provenance on the result itself: who first uploaded it, who last
  // touched it, and whether an administrator later corrected it.
  const now = Date.now();
  const isUpdate = Object.keys(existing).length > 0;
  const adminCorrection = actor?.role === "admin" && isUpdate;

  await write(path, {
    class: className,
    campus: meta?.campus ?? existing.campus ?? null,
    classroom: meta?.classroom ?? existing.classroom ?? null,
    subjects: merged,
    comment: String(comment ?? existing.comment ?? "").trim().slice(0, 600),
    headRemark:
      headRemark === undefined
        ? existing.headRemark ?? null
        : String(headRemark || "").trim().slice(0, 600) || null,
    assessment: assessmentOut,
    uploadedBy: existing.uploadedBy || by,
    uploadedAt: existing.uploadedAt || existing.updatedAt || now,
    updatedBy: by,
    updatedAt: now,
    correctedBy: adminCorrection ? by : existing.correctedBy ?? null,
    correctedAt: adminCorrection ? now : existing.correctedAt ?? null,
  });

  // One entry per save, showing who changed whose result and when. An existing
  // sheet is an update; the first save is an upload.
  const student = (await read(`students/${studentUid}`)) || {};
  await logResultActivity({
    action: isUpdate ? "updated" : "uploaded",
    studentUid,
    studentName: student.bio?.fullName || "",
    className,
    campus: meta?.campus ?? existing.campus ?? student.campus ?? null,
    session,
    term,
    actor,
  });
}

/**
 * What a student is allowed to see of a stored result: no internal audit
 * names. The upload/update dates stay, so the result can show its date.
 */
export function publicResult(r) {
  if (!r) return null;
  const { updatedBy, uploadedBy, correctedBy, ...rest } = r;
  return rest;
}
