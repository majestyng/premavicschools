// POST /api/student/results  { session, term, pin }
// Returns one term's result, only with a valid PIN for THAT session.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { read } from "@/lib/server/firebase-admin";
import { checkTerm, checkSession } from "@/lib/server/portal";
import { assertPin } from "@/lib/server/pins";
import { publicResult } from "@/lib/server/results";
import { sessionKey } from "@/lib/academic";

export const POST = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const data = await body(request);
  const session = checkSession(data.session);
  const term = checkTerm(data.term);

  await assertPin(me.uid, session, data.pin);

  const result = await read(`results/${sessionKey(session)}/${term}/${me.uid}`);
  if (!result) {
    throw new ApiError(`No result has been published for ${term} term, ${session} yet.`, 404);
  }
  const student = (await read(`students/${me.uid}`)) || {};
  return ok({ session, term, name: student.bio?.fullName || "", result: publicResult(result) });
});
