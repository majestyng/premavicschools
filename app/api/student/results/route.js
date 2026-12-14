// POST /api/student/results  { session, term, pin }
// Returns one term's result, only with a valid PIN for THAT session, and only
// once every outstanding school or other fee has been paid. Acts for the
// child named in X-Student-Id, or the account's own student.

import { route, body, ok, callerWithRole, studentFor, ApiError } from "@/lib/server/api";
import { read } from "@/lib/server/firebase-admin";
import { checkTerm, checkSession, headSignature } from "@/lib/server/portal";
import { assertPin } from "@/lib/server/pins";
import { publicResult } from "@/lib/server/results";
import { billsForStudent } from "@/lib/server/fees";
import { passportFor } from "@/lib/server/passports";
import { sessionKey } from "@/lib/academic";

export const POST = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const sid = await studentFor(request, me);
  const data = await body(request);
  const session = checkSession(data.session);
  const term = checkTerm(data.term);

  await assertPin(sid, session, data.pin);

  const { owed, bills } = await billsForStudent(sid);
  if (owed > 0) {
    const unpaid = bills.filter((b) => !b.paid).map((b) => b.name).join(", ");
    throw new ApiError(
      `Results are locked until outstanding payments are cleared: ₦${owed.toLocaleString()} for ${unpaid}.`,
      402
    );
  }

  const result = await read(`results/${sessionKey(session)}/${term}/${sid}`);
  if (!result) {
    throw new ApiError(`No result has been published for ${term} term, ${session} yet.`, 404);
  }
  const student = (await read(`students/${sid}`)) || {};
  return ok({
    session,
    term,
    name: student.bio?.fullName || "",
    result: publicResult(result),
    headSignature: await headSignature(),
    passport: await passportFor(sid),
  });
});
