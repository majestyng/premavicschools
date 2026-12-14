// POST /api/requests/[id]  { action: "approve" | "delete" }
//   Admin: any request. Staff: only requests for their assigned classrooms —
//   only an administrator can decide requests from other classes or campuses.
// Approve files the child on the parent's account. Delete drops the request.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { staffClassrooms } from "@/lib/server/portal";
import { approveRequest, deleteRequest } from "@/lib/server/wards";

export const POST = route(async (request, { params }) => {
  const me = await callerWithRole(request, "staff", "admin");
  const { id } = await params;
  const data = await body(request);

  const allowedClassrooms = me.role === "admin" ? null : await staffClassrooms(me.uid);

  if (data.action === "approve") {
    return ok(await approveRequest({ requestId: id, by: me.email, allowedClassrooms }));
  }
  if (data.action === "delete") {
    await deleteRequest({ requestId: id, by: me.email, allowedClassrooms });
    return ok({ deleted: true });
  }
  throw new ApiError("Choose approve or delete.", 400);
});
