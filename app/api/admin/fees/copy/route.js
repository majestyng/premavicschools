// POST /api/admin/fees/copy
//   { fromSession, fromTerm, toSession, toTerm }
// Reapply every fee from one term to another, e.g. 1st term to 2nd term, or
// 1st or 2nd term to 3rd term. Prices can be edited afterwards.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { checkSession } from "@/lib/server/portal";
import { copyFees } from "@/lib/server/fees";
import { assignableSessions, isTerm } from "@/lib/academic";

export const POST = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);

  const fromSession = checkSession(data.fromSession);
  const toSession = data.toSession;
  if (!assignableSessions().includes(toSession)) {
    throw new ApiError("Copy into this session or the next one.", 400);
  }
  if (!isTerm(data.fromTerm) || !isTerm(data.toTerm)) {
    throw new ApiError("Choose 1st, 2nd or 3rd term.", 400);
  }
  if (data.fromTerm === data.toTerm && fromSession === toSession) {
    throw new ApiError("Choose a different term to copy into.", 400);
  }

  return ok(
    await copyFees({
      fromSession,
      fromTerm: data.fromTerm,
      toSession,
      toTerm: data.toTerm,
      by: admin.email,
    })
  );
});
