// POST /api/admin/users — create a parent (student portal) or staff account.
// Admins only. There is no public sign-up anywhere in the portal.
//
// Returns the generated password once, so the admin can pass it on. It is
// never stored and cannot be read back later; if it is lost, reset it.

import {
  route,
  body,
  ok,
  callerWithRole,
  ApiError,
  requireFields,
  generatePassword,
  normaliseEmail,
  isEmail,
} from "@/lib/server/api";
import { adminAuth, read, write } from "@/lib/server/firebase-admin";
import { audit, cleanClassrooms, classroomsOf, placement } from "@/lib/server/portal";
import { currentSession, CLASSES } from "@/lib/academic";

export const POST = route(async (request) => {
  const admin = await callerWithRole(request, "admin");
  const data = await body(request);

  requireFields(data, ["email", "role"]);
  const email = normaliseEmail(data.email);
  if (!isEmail(email)) throw new ApiError("That email address does not look right.", 400);

  const role = data.role;
  if (!["student", "staff"].includes(role)) {
    throw new ApiError("Role must be student or staff.", 400);
  }

  // A "student" account is a parent account: the parent adds their children
  // from the dashboard, and each child is placed once staff or an admin
  // approves it. Only staff accounts need extra details at creation. A staff
  // member may teach several classrooms, and several staff may share one.
  let staffClassrooms = [];
  if (role === "staff") {
    requireFields(data, ["name"]);
    staffClassrooms = cleanClassrooms(
      data.classrooms !== undefined ? data.classrooms : data.classroom
    );
  }

  const auth = adminAuth();
  if (!auth) throw new ApiError("The portal server is not configured.", 503);

  // An existing login with no portal record is left over from a creation that
  // failed half-way. Reuse it rather than refusing forever.
  let user = null;
  try {
    const found = await auth.getUserByEmail(email);
    if (await read(`users/${found.uid}`)) {
      throw new ApiError("An account with that email already exists.", 409);
    }
    user = found;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    // not found — good, carry on
  }

  const password = generatePassword();
  if (user) {
    await auth.updateUser(user.uid, { password, disabled: false });
  } else {
    user = await auth.createUser({ email, password, emailVerified: true });
  }

  try {
    if (role === "staff") {
      await write(`staff/${user.uid}`, {
        email,
        name: String(data.name).trim(),
        classrooms: staffClassrooms,
        classroom: staffClassrooms[0] || null,
        createdAt: Date.now(),
      });
    }

    // Written last: this is the record that grants access.
    await write(`users/${user.uid}`, {
      role,
      email,
      name: role === "staff" ? String(data.name).trim() : "",
      createdAt: Date.now(),
      createdBy: admin.email,
      mustChangePassword: true,
    });
  } catch (err) {
    // Don't leave a login behind that the next attempt would trip over.
    await auth.deleteUser(user.uid).catch(() => {});
    throw err;
  }

  await audit(admin.email, "create-user", {
    email,
    role,
    ...(role === "staff" ? { classrooms: staffClassrooms } : {}),
  });

  return ok({
    uid: user.uid,
    email,
    role,
    password,
    note: "Give this password to the user. It is shown only once.",
  });
});

// GET /api/admin/users — everyone with access, for the dashboard lists.
export const GET = route(async (request) => {
  await callerWithRole(request, "admin");
  const users = (await read("users")) || {};
  const students = (await read("students")) || {};
  const staff = (await read("staff")) || {};
  const session = currentSession();

  const rows = Object.entries(users).map(([uid, u]) => {
    const row = { uid, email: u.email, role: u.role, name: u.name || "", disabled: !!u.disabled };
    if (u.role === "student") {
      const s = students[uid];
      row.hasOwnStudent = Boolean(s);
      // A parent's own name lives on the user record; a pupil's on the student.
      row.name = s?.bio?.fullName || u.name || "";
      row.campus = s?.campus;
      row.class = s ? placement(s, session).class : null;
      // A parent account with no student record of its own has nothing to
      // fill in; its children carry the bio data.
      row.bioComplete = s ? !!s.bioComplete : true;
    }
    if (u.role === "staff") {
      row.classrooms = classroomsOf(staff[uid]);
      row.classroom = row.classrooms[0] || null;
    }
    return row;
  });

  // Children on a parent's account have a student record but no sign-in of
  // their own, so they are not in `users`. List them with the students anyway,
  // under the parent's email, so the admin can manage their class and photo.
  for (const [uid, s] of Object.entries(students)) {
    if (users[uid] || !s.parentUid) continue;
    rows.push({
      uid,
      email: s.email,
      role: "student",
      name: s.bio?.fullName || "",
      disabled: false,
      campus: s.campus,
      class: placement(s, session).class,
      bioComplete: !!s.bioComplete,
      isWard: true,
      parentUid: s.parentUid,
    });
  }

  return ok({ users: rows, session, classes: CLASSES });
});
