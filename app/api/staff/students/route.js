// GET /api/staff/students — pupils in my assigned classroom(s) right now.
//   ?classroom=year-3__lagos   pupils in that one assigned classroom
//   (no classroom)             every assigned classroom; `classroom` is the
//                              single assigned one, or null when there are several
// When an admin reassigns me, this list changes on the next request.

import { route, ok, callerWithRole, ApiError } from "@/lib/server/api";
import {
  isClassroom,
  staffClassrooms,
  studentsInClassroom,
  studentsInClassrooms,
} from "@/lib/server/portal";
import { currentSession } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "staff");
  const classrooms = await staffClassrooms(me.uid);
  if (!classrooms.length) {
    throw new ApiError("You have not been assigned a classroom yet. Ask an administrator.", 403);
  }

  const requested = new URL(request.url).searchParams.get("classroom");
  if (requested) {
    if (!isClassroom(requested)) throw new ApiError("Choose a classroom.", 400);
    if (!classrooms.includes(requested)) {
      throw new ApiError("That classroom is not assigned to you.", 403);
    }
    return ok({
      session: currentSession(),
      classroom: requested,
      classrooms,
      students: await studentsInClassroom(requested),
    });
  }

  const classroom = classrooms.length === 1 ? classrooms[0] : null;
  return ok({
    session: currentSession(),
    classroom,
    classrooms,
    students: classroom
      ? await studentsInClassroom(classroom)
      : await studentsInClassrooms(classrooms),
  });
});
