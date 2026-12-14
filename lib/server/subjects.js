// Writing a classroom's subject list. Only the administrator does this.
// Subjects are kept per session, per term and per classroom:
//   subjects/{session}/{term}/{classroom}/{subjectId}   { name, order }

import { write, adminDb } from "./firebase-admin";
import { ApiError } from "./api";
import { subjectsFor } from "./portal";
import { sessionKey } from "@/lib/academic";

export async function saveSubjects({ session, term, classroom, list }) {
  if (!Array.isArray(list)) throw new ApiError("Send a list of subjects.", 400);
  if (list.length > 40) throw new ApiError("That is too many subjects.", 400);

  const value = {};
  const names = new Set();
  list.forEach((s, i) => {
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
  return subjectsFor(session, term, classroom);
}
