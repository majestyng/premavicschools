// /api/admin/users/[uid]
//   GET    — everything about one person: account, bio data, every result, PINs.
//   PATCH  — change a student's class or campus, a staff member's classroom,
//            or enable/disable the account.
//   POST   — { action: "reset-password" } issues a new random password.
//   DELETE — remove the account and everything belonging to it.

import {
  route,
  body,
  ok,
  callerWithRole,
  ApiError,
  generatePassword,
} from "@/lib/server/api";
import { adminAuth, read, update, remove } from "@/lib/server/firebase-admin";
import {
  isCampus,
  isClass,
  isClassroom,
  audit,
  placement,
  bioFields,
  bioIsComplete,
  cleanBio,
  headSignature,
} from "@/lib/server/portal";
import { billsForStudent } from "@/lib/server/fees";
import {
  currentSession,
  assignableSessions,
  sessionLabel,
} from "@/lib/academic";

async function load(uid) {
  const user = await read(`users/${uid}`);
  if (!user) throw new ApiError("No account with that ID.", 404);
  return user;
}

export const GET = route(async (request, { params }) => {
  await callerWithRole(request, "admin");
  const { uid } = await params;
  const user = await load(uid);
  const out = { uid, ...user };

  if (user.role === "student") {
    const student = (await read(`students/${uid}`)) || {};
    out.student = student;
    out.placement = placement(student);
    out.baseline = student.baseline || null;
    out.bioFields = await bioFields();

    // Results are stored per session, so walk every session we have.
    const all = (await read("results")) || {};
    const results = [];
    for (const [sKey, terms] of Object.entries(all)) {
      for (const [term, byStudent] of Object.entries(terms || {})) {
        const r = byStudent?.[uid];
        if (r) results.push({ session: sessionLabel(sKey), term, ...r });
      }
    }
    results.sort((a, b) =>
      a.session === b.session ? a.term.localeCompare(b.term) : b.session.localeCompare(a.session)
    );
    out.results = results;
    out.headSignature = await headSignature();
    out.fees = await billsForStudent(uid);

    const pins = (await read("pins")) || {};
    out.pins = Object.entries(pins)
      .filter(([, byStudent]) => byStudent?.[uid])
      .map(([sKey, byStudent]) => ({
        session: sessionLabel(sKey),
        issuedAt: byStudent[uid].issuedAt,
        amount: byStudent[uid].amount,
        reference: byStudent[uid].reference,
      }));
  }

  if (user.role === "staff") {
    out.staff = (await read(`staff/${uid}`)) || {};
  }

  return ok({ user: out });
});

export const PATCH = route(async (request, { params }) => {
  const admin = await callerWithRole(request, "admin");
  const { uid } = await params;
  const user = await load(uid);
  const data = await body(request);
  const session = currentSession();
  const changes = {};

  if (typeof data.disabled === "boolean") {
    if (user.role === "admin" && data.disabled) {
      throw new ApiError("Administrators cannot be disabled here.", 400);
    }
    await adminAuth().updateUser(uid, { disabled: data.disabled });
    await update(`users/${uid}`, { disabled: data.disabled });
    changes.disabled = data.disabled;
  }

  if (user.role === "student") {
    const patch = {};

    if (data.class !== undefined) {
      if (!isClass(data.class)) throw new ApiError("Choose a class.", 400);
      let forSession = session;
      if (data.classSession !== undefined) {
        if (!assignableSessions().includes(data.classSession)) {
          throw new ApiError("Choose this session or the next one.", 400);
        }
        forSession = data.classSession;
      }
      // A new baseline. Results already recorded keep the class they were
      // written with, so nothing in earlier sessions shifts.
      patch.baseline = { class: data.class, session: forSession };
      changes.class = data.class;
      changes.classSession = forSession;
    }
    if (data.campus !== undefined) {
      if (!isCampus(data.campus)) throw new ApiError("Choose a campus.", 400);
      patch.campus = data.campus;
      changes.campus = data.campus;
    }
    if (data.bio !== undefined) {
      const fields = await bioFields();
      const current = (await read(`students/${uid}/bio`)) || {};
      const bio = { ...current, ...cleanBio(data.bio, fields) };
      patch.bio = bio;
      patch.bioComplete = bioIsComplete(bio, fields);
      if (bio.fullName) await update(`users/${uid}`, { name: bio.fullName });
      changes.bio = true;
    }
    if (Object.keys(patch).length) await update(`students/${uid}`, patch);
  }

  if (user.role === "staff" && data.classroom !== undefined) {
    if (data.classroom && !isClassroom(data.classroom)) {
      throw new ApiError("That classroom is not valid.", 400);
    }
    // Access follows this field on every request, so the old class is locked
    // out the moment this is saved.
    await update(`staff/${uid}`, { classroom: data.classroom || null });
    changes.classroom = data.classroom || null;
  }

  if (user.role === "staff" && typeof data.name === "string" && data.name.trim()) {
    await update(`staff/${uid}`, { name: data.name.trim() });
    await update(`users/${uid}`, { name: data.name.trim() });
    changes.name = data.name.trim();
  }

  await audit(admin.email, "update-user", { uid, changes });
  return ok({ changes });
});

export const POST = route(async (request, { params }) => {
  const admin = await callerWithRole(request, "admin");
  const { uid } = await params;
  const user = await load(uid);
  const data = await body(request);

  if (data.action !== "reset-password") throw new ApiError("Unknown action.", 400);
  if (user.role === "admin" && uid !== admin.uid) {
    throw new ApiError("Administrators change their own password from their dashboard.", 403);
  }

  const password = generatePassword();
  await adminAuth().updateUser(uid, { password });
  await adminAuth().revokeRefreshTokens(uid);
  await update(`users/${uid}`, { mustChangePassword: true });
  await audit(admin.email, "reset-password", { uid });

  return ok({ password, note: "Give this password to the user. It is shown only once." });
});

/**
 * Delete an account for good: the sign-in itself, the account record, and
 * everything filed under the person — bio data, results in every session,
 * PINs, subject lists they own.
 *
 * Administrators cannot be deleted here. The portal seeds exactly two of
 * them, and an admin who could delete admins could lock everyone out of the
 * school's own records.
 *
 * The caller must send the account's own email address back to us, so a
 * mis-click on the wrong row cannot wipe a pupil's results.
 */
export const DELETE = route(async (request, { params }) => {
  const admin = await callerWithRole(request, "admin");
  const { uid } = await params;
  const user = await load(uid);
  const data = await body(request);

  if (user.role === "admin") {
    throw new ApiError("Administrator accounts cannot be deleted here.", 403);
  }
  if (uid === admin.uid) {
    throw new ApiError("You cannot delete your own account.", 403);
  }

  const typed = String(data.confirmEmail ?? "").trim().toLowerCase();
  if (!typed || typed !== String(user.email ?? "").trim().toLowerCase()) {
    throw new ApiError(
      "Type the account's email address exactly to confirm the deletion.",
      400
    );
  }

  // What we are about to destroy, kept in the audit trail. Results are the
  // only thing here that cannot be rebuilt from anywhere else.
  const summary = { email: user.email, role: user.role, name: user.name || null, results: 0 };

  if (user.role === "student") {
    const all = (await read("results")) || {};
    for (const [sKey, terms] of Object.entries(all)) {
      for (const [term, byStudent] of Object.entries(terms || {})) {
        if (byStudent?.[uid]) {
          await remove(`results/${sKey}/${term}/${uid}`);
          summary.results += 1;
        }
      }
    }
    const pins = (await read("pins")) || {};
    for (const [sKey, byStudent] of Object.entries(pins)) {
      if (byStudent?.[uid]) await remove(`pins/${sKey}/${uid}`);
    }
    await remove(`pinAttempts/${uid}`);
    await remove(`students/${uid}`);
  }

  if (user.role === "staff") {
    // Subjects belong to a classroom, not to the teacher, so the next member
    // of staff keeps them. Only the staff record goes.
    await remove(`staff/${uid}`);
  }

  // The account record last: while it exists the user still resolves, and if
  // anything above fails we have not left a half-deleted person signed in.
  await remove(`users/${uid}`);

  try {
    await adminAuth().deleteUser(uid);
  } catch (err) {
    // Already gone from Auth (a half-finished earlier delete) is fine; the
    // database side is what makes the account usable.
    if (err?.code !== "auth/user-not-found") throw err;
  }

  await audit(admin.email, "delete-user", { uid, ...summary });

  return ok({
    deleted: { uid, ...summary },
    note: `${user.email} has been deleted. This cannot be undone.`,
  });
});
