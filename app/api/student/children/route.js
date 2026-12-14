// /api/student/children — the children on this account.
//   GET   -> { children, requests, bioFields, classes }
//   POST  { bio, class, campus }   ask for a child to be added (waits for approval)

import { route, body, ok, callerWithRole } from "@/lib/server/api";
import { bioFields } from "@/lib/server/portal";
import { childrenOf, pendingRequestsOf, requestChild } from "@/lib/server/wards";
import { CLASSES, GRADUATED } from "@/lib/academic";

export const GET = route(async (request) => {
  const me = await callerWithRole(request, "student");
  return ok({
    children: await childrenOf(me.uid),
    requests: await pendingRequestsOf(me.uid),
    bioFields: (await bioFields()).filter((f) => !f.fixed),
    classes: CLASSES.filter((c) => c !== GRADUATED),
  });
});

export const POST = route(async (request) => {
  const me = await callerWithRole(request, "student");
  const data = await body(request);
  return ok(await requestChild({ parentUid: me.uid, parentEmail: me.email, data }));
});
