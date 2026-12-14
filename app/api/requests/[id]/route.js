// POST /api/requests/[id]  { action: "approve" | "delete" }   staff and admin.
// Approve files the child on the parent's account. Delete drops the request.

import { route, body, ok, callerWithRole, ApiError } from "@/lib/server/api";
import { approveRequest, deleteRequest } from "@/lib/server/wards";

export const POST = route(async (request, { params }) => {
  const me = await callerWithRole(request, "staff", "admin");
  const { id } = await params;
  const data = await body(request);

  if (data.action === "approve") {
    return ok(await approveRequest({ requestId: id, by: me.email }));
  }
  if (data.action === "delete") {
    await deleteRequest({ requestId: id, by: me.email });
    return ok({ deleted: true });
  }
  throw new ApiError("Choose approve or delete.", 400);
});
