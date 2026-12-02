// /api/admin/users/[uid]
//   GET    — everything about one person: account, bio data, every result, PINs.
//   PATCH  — change a student's class or campus, a staff member's classroom,
//            or enable/disable the account.
//   POST   — { action: "reset-password" } issues a new random password.

import {
  route,
  body,
  ok,
  callerWithRole,
  ApiError,
  generatePassword,
} from "@/lib/server/api";
import { adminAuth, read, update } from "@/lib/server/firebase-admin";
import {
  isCampus,
  isClass,
  isClassroom,
  audit,
  placement,
  bioFields,
  bioIsComplete,
  cleanBio,
} from "@/lib/server/portal";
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
