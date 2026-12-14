// GET /api/admin/classes?classroom=year-3__lagos&session=2026/2027
//   The pupils in one classroom (a class at a campus) for a session, plus the
//   staff assigned to that classroom. Admin only; session defaults to now.
//   Opening a pupil from this list lands on their admin page, where results
//   can be corrected, bio data edited, and so on.

import { route, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { read } from "@/lib/server/firebase-admin";
import {
  checkSession,
  isClassroom,
  staffInClassroom,
  studentsInClassroom,
} from "@/lib/server/portal";
import { currentSession, parseClassroom } from "@/lib/academic";

export const GET = route(async (request) => {
  await callerWithRole(request, "admin");

  const params = new URL(request.url).searchParams;
  const classroom = params.get("classroom");
  if (!isClassroom(classroom)) throw new ApiError("Choose a classroom.", 400);
  const session = params.get("session") ? checkSession(params.get("session")) : currentSession();

  const users = (await read("users")) || {};
  const students = (await studentsInClassroom(classroom, session)).map((s) => {
    const accountUid = s.isWard ? s.parentUid : s.uid;
    return { ...s, disabled: Boolean(users[accountUid]?.disabled) };
  });

  const { class: cls, campus } = parseClassroom(classroom);
  return ok({
    session,
    classroom,
    class: cls,
    campus,
    students,
    staff: await staffInClassroom(classroom),
  });
});
