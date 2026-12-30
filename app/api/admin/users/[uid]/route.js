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
  audit,
  placement,
  bioFields,
  bioIsComplete,
  cleanBio,
  cleanClassrooms,
  classroomsOf,
  headSignature,
} from "@/lib/server/portal";
import { billsForStudent } from "@/lib/server/fees";
import { passportFor } from "@/lib/server/passports";
import {
  currentSession,
  assignableSessions,
  previousClass,
  sessionLabel,
} from "@/lib/academic";

async function load(uid) {
  const user = await read(`users/${uid}`);
  if (user) return user;
  // A child (ward) on a parent's account has no sign-in: it exists only as a
  // student record, linked to the parent by parentUid.
  const student = await read(`students/${uid}`);
  if (student?.parentUid) {
    return {
      role: "student",
      email: student.email,
      name: student.bio?.fullName || "",
      isWard: true,
      parentUid: student.parentUid,
    };
  }
  throw new ApiError("No account with that ID.", 404);
}

export const GET = route(async (request, { params }) => {
  await callerWithRole(request, "admin");
  const { uid } = await params;
  const user = await load(uid);
  const out = { uid, ...user, isWard: Boolean(user.isWard) };

  if (user.role === "student") {
    const student = await read(`students/${uid}`);
    out.student = student || {};
    out.hasOwnStudent = Boolean(student);
    out.placement = placement(student || {});
    out.baseline = student?.baseline || null;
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
    out.passport = await passportFor(uid);
    // The admin page draws a table of bills, so hand it the list itself.
    out.fees = (await billsForStudent(uid)).bills;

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
    out.classrooms = classroomsOf(out.staff);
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
    if (user.isWard) {
      throw new ApiError("A child has no sign-in of their own. Disable the parent account instead.", 400);
    }
    if (user.role === "admin" && data.disabled) {
      throw new ApiError("Administrators cannot be disabled here.", 400);
    }
    await adminAuth().updateUser(uid, { disabled: data.disabled });
    await update(`users/${uid}`, { disabled: data.disabled });
    changes.disabled = data.disabled;
  }

  if (user.role === "student") {
    const patch = {};

    if (data.action === "repeat") {
      // Demotion is deliberately admin-only and rare: a pupil repeats the
      // previous class because their grades are extremely poor. The new
      // baseline puts them there now; they move up again next 1 September.
      const student = await read(`students/${uid}`);
      if (!student) {
        throw new ApiError("This parent account has no class of its own to repeat.", 400);
      }
      const now = placement(student, session).class;
      const prev = now ? previousClass(now) : null;
      if (!prev || now === "Graduated") {
        throw new ApiError("This pupil cannot be moved down any further.", 400);
      }
      patch.baseline = { class: prev, session };
      changes.repeat = { from: now, to: prev };
    } else if (data.class !== undefined) {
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
      if (bio.fullName && !user.isWard) await update(`users/${uid}`, { name: bio.fullName });
      changes.bio = true;
    }
    if (Object.keys(patch).length) await update(`students/${uid}`, patch);
  }

  if (user.role === "staff" && (data.classrooms !== undefined || data.classroom !== undefined)) {
    // Several classes per staff member, and several staff per class: the
    // list is simply replaced. Access follows it on every request, so a
    // removed class is locked out the moment this is saved.
    const classrooms = cleanClassrooms(
      data.classrooms !== undefined ? data.classrooms : data.classroom
    );
    await update(`staff/${uid}`, { classrooms, classroom: classrooms[0] || null });
    changes.classrooms = classrooms;
    changes.classroom = classrooms[0] || null;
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
  if (user.isWard) {
    throw new ApiError("A child signs in through the parent's account, so they have no separate password.", 400);
  }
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

/** Remove everything filed under one student. Returns how many results went. */
async function purgeStudent(uid) {
  let results = 0;
  const all = (await read("results")) || {};
  for (const [sKey, terms] of Object.entries(all)) {
    for (const [term, byStudent] of Object.entries(terms || {})) {
      if (byStudent?.[uid]) {
        await remove(`results/${sKey}/${term}/${uid}`);
        results += 1;
      }
    }
  }

  const pins = (await read("pins")) || {};
  for (const [sKey, byStudent] of Object.entries(pins)) {
    if (byStudent?.[uid]) await remove(`pins/${sKey}/${uid}`);
  }

  // A fee is paid per student, so drop this student's payments from every bill.
  const payments = (await read("feePayments")) || {};
  for (const feeId of Object.keys(payments)) {
    if (payments[feeId]?.[uid]) await remove(`feePayments/${feeId}/${uid}`);
  }

  await remove(`pinAttempts/${uid}`);
  await remove(`students/${uid}`);
  await remove(`passports/${uid}`);
  await remove(`reminders/${uid}`);
  return results;
}

/**
 * Delete an account for good: the sign-in itself, the account record, and
 * everything filed under the person — bio data, results in every session,
 * PINs, subject lists they own, and any children on the account.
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
    summary.results += await purgeStudent(uid);

    // Deleting a parent's account takes their children with it, along with
    // each child's results and passport.
    if (!user.isWard) {
      const students = (await read("students")) || {};
      const wards = Object.entries(students)
        .filter(([, s]) => s.parentUid === uid)
        .map(([childId]) => childId);
      summary.wards = wards.length;
      for (const childId of wards) {
        summary.results += await purgeStudent(childId);
      }

      // Children still waiting for approval go as well.
      const requests = (await read("wardRequests")) || {};
      for (const [requestId, r] of Object.entries(requests)) {
        if (r.parentUid === uid) await remove(`wardRequests/${requestId}`);
      }
    }
  }

  if (user.role === "staff") {
    // Subjects belong to a classroom, not to the teacher, so the next member
    // of staff keeps them. Only the staff record goes.
    await remove(`staff/${uid}`);
  }

  if (!user.isWard) {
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
  }

  await audit(admin.email, "delete-user", { uid, ...summary });

  return ok({
    deleted: { uid, ...summary },
    note: `${user.email} has been deleted. This cannot be undone.`,
  });
});
