// DELETE /api/student/children/[id] — a parent withdraws their own pending request.

import { route, ok, callerWithRole } from "@/lib/server/api";
import { cancelRequest } from "@/lib/server/wards";

export const DELETE = route(async (request, { params }) => {
  const me = await callerWithRole(request, "student");
  const { id } = await params;
  await cancelRequest({ parentUid: me.uid, requestId: id });
  return ok({ cancelled: true });
});
