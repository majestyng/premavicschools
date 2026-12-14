// GET /api/requests — children waiting for approval. Staff and admin.

import { route, ok, callerWithRole } from "@/lib/server/api";
import { allRequests } from "@/lib/server/wards";

export const GET = route(async (request) => {
  await callerWithRole(request, "staff", "admin");
  return ok({ requests: await allRequests() });
});
