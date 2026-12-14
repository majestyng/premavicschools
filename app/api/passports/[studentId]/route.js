// /api/passports/[studentId] — a student's passport photograph.
//   GET     -> { image }                 staff (own classroom) and admin
//   PUT     { image }                    staff (own classroom) and admin
//   DELETE                               staff (own classroom) and admin

import { route, body, ok, callerWithRole } from "@/lib/server/api";
import { passportFor, savePassport, removePassport, checkCanEditPassport } from "@/lib/server/passports";

export const GET = route(async (request, { params }) => {
  const me = await callerWithRole(request, "staff", "admin");
  const { studentId } = await params;
  await checkCanEditPassport(me, studentId);
  return ok({ image: await passportFor(studentId) });
});

export const PUT = route(async (request, { params }) => {
  const me = await callerWithRole(request, "staff", "admin");
  const { studentId } = await params;
  const data = await body(request);
  await savePassport({ me, studentId, image: data.image });
  return ok({ saved: true });
});

export const DELETE = route(async (request, { params }) => {
  const me = await callerWithRole(request, "staff", "admin");
  const { studentId } = await params;
  await removePassport({ me, studentId });
  return ok({ removed: true });
});
