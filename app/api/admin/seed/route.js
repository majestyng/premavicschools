// POST /api/admin/seed  { secret }
//
// Creates the two default administrator accounts, both with the initial
// password PASSWORD, and writes the default settings. Safe to call twice:
// an account that already exists is left exactly as it is, so a changed
// password is never reset.
//
// Guarded by SEED_SECRET so only you can run it.

import { route, body, fail, ok, ApiError, normaliseEmail } from "@/lib/server/api";
import { adminAuth, read, write, update } from "@/lib/server/firebase-admin";
import {
  DEFAULT_ADMINS,
  DEFAULT_PIN_PRICE,
  ensureBioFields,
} from "@/lib/server/portal";

const INITIAL_PASSWORD = "PASSWORD";

export const POST = route(async (request) => {
  const secret = process.env.SEED_SECRET;
  if (!secret) throw new ApiError("SEED_SECRET is not set on the server.", 503);

  const data = await body(request);
  if (data.secret !== secret) return fail("Wrong secret.", 403);

  const auth = adminAuth();
  if (!auth) throw new ApiError("The portal server is not configured.", 503);

  const created = [];
  const existing = [];

  for (const raw of DEFAULT_ADMINS) {
    const email = normaliseEmail(raw);
    let user;
    try {
      user = await auth.getUserByEmail(email);
      existing.push(email);
    } catch {
      user = await auth.createUser({
        email,
        password: INITIAL_PASSWORD,
        emailVerified: true,
      });
      created.push(email);
    }

    // Make sure the role record exists either way.
    const current = await read(`users/${user.uid}`);
    if (!current) {
      await write(`users/${user.uid}`, {
        role: "admin",
        email,
        name: email.split("@")[0],
        createdAt: Date.now(),
        seeded: true,
        mustChangePassword: true,
      });
    } else if (current.role !== "admin") {
      await update(`users/${user.uid}`, { role: "admin" });
    }
  }

  // Defaults, written only if absent.
  if ((await read("settings/public/pinPrice")) == null) {
    await write("settings/public/pinPrice", DEFAULT_PIN_PRICE);
  }
  await ensureBioFields();

  return ok({
    created,
    existing,
    note: created.length
      ? `Initial password for new accounts: ${INITIAL_PASSWORD}. Change it after signing in.`
      : "Both administrators already existed; nothing was changed.",
  });
});
