// Passport photographs, one per student.
//
//   passports/{studentId}   { image, updatedBy, updatedAt }
//
// Only staff (for their own classroom) and admin can add or change one. The
// browser shrinks the photo before it is sent (lib/passport.js), so this only
// has to keep it within a small size.

import { read, write, remove } from "./firebase-admin";
import { ApiError } from "./api";
import { audit, assertTeaches } from "./portal";

export const MAX_PASSPORT = 120_000; // characters in the data URL, about 90 KB
const PHOTO = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;

export async function passportFor(studentId) {
  const p = await read(`passports/${studentId}`);
  return p?.image || null;
}

/** Staff may only change passports of pupils in their own classroom. */
export async function checkCanEditPassport(me, studentId) {
  if (me.role === "admin") {
    if (!(await read(`students/${studentId}`))) throw new ApiError("Student not found.", 404);
    return;
  }
  await assertTeaches(me.uid, studentId);
}

export async function savePassport({ me, studentId, image }) {
  await checkCanEditPassport(me, studentId);
  const value = String(image || "");
  if (!PHOTO.test(value)) throw new ApiError("The passport photograph must be a JPEG or PNG image.", 400);
  if (value.length > MAX_PASSPORT) {
    throw new ApiError("That photograph is too large, even after shrinking. Try a smaller image.", 400);
  }
  await write(`passports/${studentId}`, { image: value, updatedBy: me.email, updatedAt: Date.now() });
  await audit(me.email, "passport-saved", { studentId });
}

export async function removePassport({ me, studentId }) {
  await checkCanEditPassport(me, studentId);
  await remove(`passports/${studentId}`);
  await audit(me.email, "passport-removed", { studentId });
}
