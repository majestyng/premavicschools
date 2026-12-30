// POST /api/student/results  { session, term, pin }
// Returns one term's result, only with a valid PIN for THAT session, and only
// once the fees for that session and term have been paid in full — fees owed
// for another term do not block this one. Graduated alumni still need a PIN
// (one per session) but are exempt from the fee lock. Acts for the child named
// in X-Student-Id, or the account's own student.

import { route, body, ok, callerWithRole, studentFor, ApiError } from "@/lib/server/api";
import { read } from "@/lib/server/firebase-admin";
import { checkTerm, checkSession, headSignature, placement } from "@/lib/server/portal";
import { assertPin } from "@/lib/server/pins";
import { publicResult } from "@/lib/server/results";
import { resultLockFor } from "@/lib/server/fees";
import { passportFor } from "@/lib/server/passports";
import { sessionKey, GRADUATED } from "@/lib/academic";

export const POST = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const sid = await studentFor(request, me);
  const data = await body(request);
  const session = checkSession(data.session);
  const term = checkTerm(data.term);

  const student = (await read(`students/${sid}`)) || {};
  // A result-checker PIN is needed by everyone, including graduated alumni:
  // a PIN only works for the session it was bought in, so a new session needs
  // a new PIN. Graduates are exempt from the school-fee lock only.
  await assertPin(sid, session, data.pin);

  const alumni = placement(student).class === GRADUATED;
  if (!alumni) {
    // This term's fees only: 1st term may be clear while 2nd term still owes.
    const lock = await resultLockFor(sid, session, term);
    if (lock.owed > 0) {
      // Name every bill standing in the way, with what each one costs: this is
      // the only place a parent is told what to clear before a result opens.
      const list = lock.unpaid
        .map((b) => `${b.name} ₦${b.amount.toLocaleString()}`)
        .join(", ");
      throw new ApiError(
        `The ${term} term result for ${session} is locked until that term's compulsory fees are paid in full. ` +
          `Clear these first: ${list} — ₦${lock.owed.toLocaleString()} in total. ` +
          "Other terms are not affected, and optional fees never lock a result.",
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
