// Writing a result, shared by staff (current session, own classroom) and
// admins (any session, any pupil, for corrections).

import { read, write } from "./firebase-admin";
import { ApiError } from "./api";
import { MAX_SCORES, sessionKey } from "@/lib/academic";

function score(value, max, label) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > max) {
    throw new ApiError(`${label} must be between 0 and ${max}.`, 400);
  }
  return Math.round(n * 10) / 10;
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
 */
export async function saveResult({ session, term, studentUid, subjects, scores, comment, headRemark, meta, by }) {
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

  await write(path, {
    class: meta?.class ?? existing.class ?? null,
    campus: meta?.campus ?? existing.campus ?? null,
    classroom: meta?.classroom ?? existing.classroom ?? null,
    subjects: merged,
    comment: String(comment ?? existing.comment ?? "").trim().slice(0, 600),
    headRemark:
      headRemark === undefined
        ? existing.headRemark ?? null
        : String(headRemark || "").trim().slice(0, 600) || null,
    updatedBy: by,
    updatedAt: Date.now(),
  });
}

/** What a student is allowed to see of a stored result. */
export function publicResult(r) {
  if (!r) return null;
  const { updatedBy, ...rest } = r;
  return rest;
}
