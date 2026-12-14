// GET /api/rankings?term=1st&classroom=year-3__lagos&session=2026/2027
//   Staff: any of their assigned classrooms. Admin: any classroom.
//   session defaults to the current one.

import { route, caller, ApiError, ok } from "@/lib/server/api";
import { checkTerm, checkSession, isClassroom, staffClassrooms } from "@/lib/server/portal";
import { rankings } from "@/lib/server/ranking";
import { currentSession } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await caller(request);
  if (me.role !== "admin" && me.role !== "staff") {
    throw new ApiError("You do not have access to rankings.", 403);
  }

  const params = new URL(request.url).searchParams;
  const term = checkTerm(params.get("term"));
  const classroom = params.get("classroom");
  if (!isClassroom(classroom)) throw new ApiError("Choose a classroom.", 400);
  const session = params.get("session") ? checkSession(params.get("session")) : currentSession();

  if (me.role === "staff") {
    const classrooms = await staffClassrooms(me.uid);
    if (!classrooms.includes(classroom)) {
      throw new ApiError("Rankings are only available for your assigned classrooms.", 403);
    }
  }

  return ok(await rankings({ session, term, classroom }));
});
