// GET /api/me — who is signed in, and what they need to see first.
// Reachable while a password change is still pending, so the portal can tell
// the user that is what it is waiting for.

import { route, caller, ok } from "@/lib/server/api";
import { read } from "@/lib/server/firebase-admin";
import { bioFields, bioIsComplete, placement, pinPrice } from "@/lib/server/portal";
import { childrenOf } from "@/lib/server/wards";
import { currentSession, sessionKey } from "@/lib/academic";

export const GET = route(async (request) => {
  const c = await caller(request, { allowPendingPassword: true });
  const session = currentSession();
  const base = {
    uid: c.uid,
    email: c.email,
    role: c.role,
    name: c.profile.name || "",
    mustChangePassword: Boolean(c.profile.mustChangePassword),
    session,
  };

  if (c.role === "student") {
    const student = (await read(`students/${c.uid}`)) || {};
    const fields = await bioFields();
    const bio = student.bio || {};
    return ok({
      ...base,
      bio,
      bioFields: fields,
      bioComplete: bioIsComplete(bio, fields),
      placement: placement(student, session),
      name: bio.fullName || "",
      children: await childrenOf(c.uid),
      pinPrice: await pinPrice(),
      hasPin: Boolean(await read(`pins/${sessionKey(session)}/${c.uid}`)),
    });
  }

  if (c.role === "staff") {
    const staff = (await read(`staff/${c.uid}`)) || {};
    return ok({ ...base, classroom: staff.classroom || null });
  }

  return ok(base);
});
