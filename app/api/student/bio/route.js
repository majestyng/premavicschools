// PUT /api/student/bio — the bio-data form shown on first sign-in.
//
// A student may only fill in fields that are still empty. Anything already
// answered is locked, and only an administrator can change it. So when an
// admin later adds a new required field, the student is asked for that field
// alone, and cannot use the chance to rewrite their name or date of birth.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { read, update } from "@/lib/server/firebase-admin";
import { bioFields, bioIsComplete, cleanBio } from "@/lib/server/portal";

const filled = (v) => String(v ?? "").trim() !== "";

export const PUT = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const student = await read(`students/${me.uid}`);
  if (!student) throw new ApiError("Your student record is missing. Ask an administrator.", 404);

  const fields = await bioFields();
  const current = student.bio || {};
  if (bioIsComplete(current, fields)) {
    throw new ApiError("Your bio data is already saved. Ask the school office to change it.", 409);
  }

  const data = await body(request);
  const incoming = cleanBio(data.bio, fields);

  // Keep every answer already given; accept new values only for blanks.
  const bio = { ...current };
  for (const [k, v] of Object.entries(incoming)) {
    if (!filled(current[k])) bio[k] = v;
  }

  const missing = fields.filter((f) => f.required && !filled(bio[f.id]));
  if (missing.length) {
    throw new ApiError(`Please fill in: ${missing.map((f) => f.label).join(", ")}.`, 400);
  }

  await update(`students/${me.uid}`, { bio, bioComplete: true, bioAt: Date.now() });
  await update(`users/${me.uid}`, { name: bio.fullName });
  return ok({ bio, bioComplete: true });
});
