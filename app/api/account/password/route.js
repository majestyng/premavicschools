// POST /api/account/password { currentPassword, newPassword }
//
// The server changes the password itself, so "I changed it" can never be
// claimed without it being true — which is what clears the mustChangePassword
// flag that otherwise locks the account out of every other route.
//
// The current password is verified against Firebase first, so a stolen ID
// token alone cannot take over an account.

import { route, body, ok, caller, ApiError, requireFields } from "@/lib/server/api";
import { adminAuth, update } from "@/lib/server/firebase-admin";

const SEEDED_PASSWORD = "PASSWORD";
const MIN_LENGTH = 8;

async function verifyCurrentPassword(email, password) {
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!key) throw new ApiError("The portal is not configured yet.", 503);

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: false }),
      cache: "no-store",
    }
  );
  if (res.ok) return true;

  const reason = (await res.json().catch(() => ({})))?.error?.message || "";
  if (reason.startsWith("TOO_MANY_ATTEMPTS")) {
    throw new ApiError("Too many attempts. Please wait a few minutes and try again.", 429);
  }
  throw new ApiError("Your current password is not right.", 403);
}

export const POST = route(async (request) => {
  const me = await caller(request, { allowPendingPassword: true });
  const data = await body(request);
  requireFields(data, ["currentPassword", "newPassword"]);

  const next = String(data.newPassword);
  if (next.length < MIN_LENGTH) {
    throw new ApiError(`Your new password must be at least ${MIN_LENGTH} characters.`, 400);
  }
  if (next === String(data.currentPassword)) {
    throw new ApiError("Choose a password different from your current one.", 400);
  }
  if (next.toUpperCase() === SEEDED_PASSWORD) {
    throw new ApiError("Choose a password of your own, not the default one.", 400);
  }

  await verifyCurrentPassword(me.email, String(data.currentPassword));

  await adminAuth().updateUser(me.uid, { password: next });
  await update(`users/${me.uid}`, {
    mustChangePassword: false,
    passwordChangedAt: Date.now(),
  });

  return ok({ note: "Your password has been changed." });
});
