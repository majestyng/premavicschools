// POST /api/student/results  { session, term, pin }
// Returns one term's result, only with a valid PIN for THAT session, and only
// once every outstanding school or other fee has been paid. Graduated alumni
// are exempt from both: they only read their archive. Acts for the child named
// in X-Student-Id, or the account's own student.

import { route, body, ok, callerWithRole, studentFor, ApiError } from "@/lib/server/api";
import { read } from "@/lib/server/firebase-admin";
import { checkTerm, checkSession, headSignature, placement } from "@/lib/server/portal";
import { assertPin } from "@/lib/server/pins";
import { publicResult } from "@/lib/server/results";
import { billsForStudent } from "@/lib/server/fees";
import { passportFor } from "@/lib/server/passports";
import { sessionKey, GRADUATED } from "@/lib/academic";

export const POST = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const sid = await studentFor(request, me);
  const data = await body(request);
  const session = checkSession(data.session);
  const term = checkTerm(data.term);

  const student = (await read(`students/${sid}`)) || {};
  // Completed alumni read their archive freely: no PIN to buy and no fees to
  // clear. Active pupils still need both.
  const alumni = placement(student).class === GRADUATED;

  if (!alumni) {
    await assertPin(sid, session, data.pin);

    const { owed, bills } = await billsForStudent(sid);
    if (owed > 0) {
      const unpaid = bills.filter((b) => !b.paid).map((b) => b.name).join(", ");
      throw new ApiError(
        `Results are locked until outstanding payments are cleared: ₦${owed.toLocaleString()} for ${unpaid}.`,
        402
      );
    }
  }

  const result = await read(`results/${sessionKey(session)}/${term}/${sid}`);
  if (!result) {
    throw new ApiError(`No result has been published for ${term} term, ${session} yet.`, 404);
  }
  return ok({
    session,
    term,
    name: student.bio?.fullName || "",
    result: publicResult(result),
    headSignature: await headSignature(),
    passport: await passportFor(sid),
  });
});
