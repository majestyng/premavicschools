// /api/admin/fees
//   GET   -> { items, defaulters }   every fee, who has paid, who has not, and who owes
//   POST  -> { name, amount, kind:"school"|"other", class, campus, session,
//              term, scope:"term"|"session", optional:bool }

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { adminDb } from "@/lib/server/firebase-admin";
import { audit, isCampus, isClass } from "@/lib/server/portal";
import { feeReport, cleanItem, ALL_CLASSES, ALL_CAMPUSES } from "@/lib/server/fees";
import { assignableSessions, currentSession, GRADUATED, isTerm } from "@/lib/academic";

export const GET = route(async (request) => {
  await callerWithRole(request, "admin");
  return ok(await feeReport());
});

export const POST = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);
  const item = cleanItem(data);

  if (item.kind === "school" && !data.name) item.name = "School fees";

  const cls = data.class || ALL_CLASSES;
  if (cls !== ALL_CLASSES && (!isClass(cls) || cls === GRADUATED)) {
    throw new ApiError("Choose a class, or All classes.", 400);
  }
  const campus = data.campus || ALL_CAMPUSES;
  if (campus !== ALL_CAMPUSES && !isCampus(campus)) {
    throw new ApiError("Choose a campus, or All campuses.", 400);
  }
  const session = data.session || currentSession();
  if (!assignableSessions().includes(session)) {
    throw new ApiError("Choose this session or the next one.", 400);
  }
  // A session fee is charged once for the whole session and so has no term.
  const scope = item.scope || "term";
  let term = null;
  if (scope === "term") {
    term = data.term || "1st";
    if (!isTerm(term)) throw new ApiError("Choose 1st, 2nd or 3rd term.", 400);
  }

  const ref = adminDb().ref("fees").push();
  const value = {
    ...item,
    class: cls,
    campus,
    session,
    scope,
    term,
    createdAt: Date.now(),
    createdBy: admin.email,
  };
  await ref.set(value);
  await audit(admin.email, "fee-created", { id: ref.key, ...value });
  return ok({ id: ref.key });
});
