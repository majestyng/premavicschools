// Portal data model, on top of the Admin SDK.
//
//   users/{uid}                     { role, email, name, createdAt, disabled? }
//   students/{uid}                  { email, campus, baseline:{class,session}, bio:{...}, bioComplete }
//   staff/{uid}                     { email, name, classrooms, classroom }
//                                   classrooms = ["year-3__lagos", ...] (a staff member may
//                                   teach several classes, and several staff may share one);
//                                   classroom mirrors the first entry for older records
//   settings/public                 { pinPrice }                    readable by anyone
//   settings/bioFields/{id}         { label, type, required, order }
//   subjects/{session}/{term}/{classroom}/{subjectId}   { name, order }
//   results/{session}/{term}/{uid}  { class, campus, classroom, subjects:{id:{name,ca,exam}}, comment, headRemark, updatedBy, updatedAt }
//   settings/headTeacher/signature  PNG or JPEG data URL, printed on every result
//   fees/{id}, feePayments/{id}/{uid}, reminders/{uid}   see lib/server/fees.js
//   pins/{session}/{uid}            { hash, salt, issuedAt, reference, amount }
//   payments/{reference}            { uid, session, amount, at }    so a payment is used once
//
// Every result, subject list and PIN sits under its session key ("2026-2027"),
// so a new session starts with empty slots and never overwrites the last one.

import { read, write, update, adminDb } from "./firebase-admin";
import { ApiError } from "./api";
import {
  currentSession,
  sessionKey,
  classNow,
  classroomId,
  parseClassroom,
  sessionStartYear,
  CLASSES,
  GRADUATED,
  isTerm,
  isSession,
} from "@/lib/academic";
import { site } from "@/lib/site";
import { defaultSubjects } from "@/lib/subjects";

export const DEFAULT_PIN_PRICE = 5000;

export const DEFAULT_ADMINS = ["christybol@yahoo.com", "majolat2000@gmail.com"];

// Full name is fixed: search and every result sheet depend on it.
export const FIXED_BIO_FIELDS = [
  { id: "fullName", label: "Full name", type: "text", required: true, order: 0, fixed: true },
];

export const DEFAULT_BIO_FIELDS = [
  { id: "dateOfBirth", label: "Date of birth", type: "date", required: true, order: 1 },
  { id: "stateOfOrigin", label: "State of origin", type: "text", required: true, order: 2 },
];

export const BIO_TYPES = ["text", "date", "number", "tel", "email", "textarea"];

export const campusIds = () => site.campuses.map((c) => c.id);

export const isCampus = (c) => typeof c === "string" && campusIds().includes(c);

export const isClass = (c) => typeof c === "string" && CLASSES.includes(c);

/** A classroom id must name a real class we teach, at a real campus. */
export function isClassroom(id) {
  if (typeof id !== "string") return false;
  const { class: cls, campus } = parseClassroom(id);
  return Boolean(cls) && cls !== GRADUATED && isCampus(campus);
}

/** Order classrooms by campus, then by class from bottom to top. */
export function sortClassrooms(classrooms) {
  const campusOrder = Object.fromEntries(campusIds().map((id, i) => [id, i]));
  return [...classrooms].sort((a, b) => {
    const pa = parseClassroom(a);
    const pb = parseClassroom(b);
    return (
      (campusOrder[pa.campus] ?? 99) - (campusOrder[pb.campus] ?? 99) ||
      CLASSES.indexOf(pa.class) - CLASSES.indexOf(pb.class)
    );
  });
}

/**
 * The classrooms on a staff record, oldest shape first: the current
 * `classrooms` array wins, and a lone legacy `classroom` still counts.
 */
export function classroomsOf(staff) {
  if (!staff) return [];
  let raw = staff.classrooms;
  if (raw && !Array.isArray(raw) && typeof raw === "object") {
    // Realtime Database can hand an array back as a numeric-keyed object.
    raw = Object.entries(raw)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, v]) => v);
  }
  if (!Array.isArray(raw) || !raw.length) raw = staff.classroom ? [staff.classroom] : [];
  return sortClassrooms([...new Set(raw.map((v) => String(v || "").trim()).filter(isClassroom))]);
}

/**
 * Validate a staff member's classrooms from the admin screens: either the
 * `classrooms` array, or a single `classroom` string/null from older clients.
 */
export function cleanClassrooms(input) {
  let values;
  if (input == null) values = [];
  else if (typeof input === "string") values = input.trim() ? [input.trim()] : [];
  else if (Array.isArray(input)) values = input.map((v) => String(v ?? "").trim()).filter(Boolean);
  else throw new ApiError("Classrooms must be a list of classes.", 400);

  values = [...new Set(values)];
  const invalid = values.filter((v) => !isClassroom(v));
  if (invalid.length) {
    throw new ApiError(`Those classrooms are not valid: ${invalid.join(", ")}.`, 400);
  }
  return sortClassrooms(values);
}

/** The patch that stores a staff member's classrooms (and keeps the legacy mirror in step). */
export function classroomsPatch(input) {
  const classrooms = cleanClassrooms(input);
  return { classrooms, classroom: classrooms[0] || null };
}

// --- Settings ---------------------------------------------------------------

export async function pinPrice() {
  const v = await read("settings/public/pinPrice");
  return Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : DEFAULT_PIN_PRICE;
}

/** The Head Teacher's signature image (a data URL), printed on every result. */
export async function headSignature() {
  return (await read("settings/headTeacher/signature")) || null;
}

export async function bioFields() {
  const stored = await read("settings/bioFields");
  const custom = stored
    ? Object.entries(stored).map(([id, f]) => ({ id, ...f }))
    : DEFAULT_BIO_FIELDS;
  return [...FIXED_BIO_FIELDS, ...custom.filter((f) => f.id !== "fullName")].sort(
    (a, b) => (a.order ?? 99) - (b.order ?? 99)
  );
}

/** Write the default bio fields the first time, so admins can edit them. */
export async function ensureBioFields() {
  const stored = await read("settings/bioFields");
  if (stored) return;
  const value = {};
  for (const f of DEFAULT_BIO_FIELDS) {
    const { id, ...rest } = f;
    value[id] = rest;
  }
  await write("settings/bioFields", value);
}

export function bioIsComplete(bio, fields) {
  return fields.every((f) => !f.required || String(bio?.[f.id] ?? "").trim());
}

/** Keep only known fields, trimmed and type-checked. */
export function cleanBio(input, fields) {
  const bio = {};
  for (const f of fields) {
    const raw = input?.[f.id];
    if (raw === undefined || raw === null) continue;
    const v = String(raw).trim().slice(0, f.type === "textarea" ? 1000 : 200);
    if (f.type === "date" && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      throw new ApiError(`${f.label} must be a date.`, 400);
    }
    if (f.type === "number" && v && !Number.isFinite(Number(v))) {
      throw new ApiError(`${f.label} must be a number.`, 400);
    }
    bio[f.id] = v;
  }
  return bio;
}

// --- Students ---------------------------------------------------------------

export async function allStudents() {
  const all = (await read("students")) || {};
  return Object.entries(all).map(([uid, s]) => ({ uid, ...s }));
}

/** A student's class and classroom in a session (current by default). */
export function placement(student, session = currentSession()) {
  const cls = classNow(student.baseline, session);
  return {
    class: cls,
    campus: student.campus,
    classroom: cls && cls !== GRADUATED ? classroomId(cls, student.campus) : null,
  };
}

/** Students in any of these classrooms in a session (current by default), grouped by classroom then name. */
export async function studentsInClassrooms(classrooms, session = currentSession()) {
  const ordered = sortClassrooms([...new Set(classrooms || [])].filter(isClassroom));
  if (!ordered.length) return [];
  const assigned = new Set(ordered);
  const order = new Map(ordered.map((room, i) => [room, i]));
  return (await allStudents())
    .map((s) => ({ student: s, placement: placement(s, session) }))
    .filter(({ placement: p }) => p.classroom && assigned.has(p.classroom))
    .map(({ student: s, placement: p }) => ({
      uid: s.uid,
      email: s.email,
      name: s.bio?.fullName || "",
      bioComplete: Boolean(s.bioComplete),
      class: p.class,
      campus: p.campus,
      classroom: p.classroom,
      parentUid: s.parentUid || null,
      isWard: Boolean(s.parentUid),
    }))
    .sort(
      (a, b) =>
        order.get(a.classroom) - order.get(b.classroom) ||
        (a.name || a.email).localeCompare(b.name || b.email)
    );
}

/** Students in one classroom in a session, sorted by name. */
export async function studentsInClassroom(classroom, session = currentSession()) {
  return studentsInClassrooms([classroom], session);
}

/** Staff assigned to a classroom — several staff may teach the same class. */
export async function staffInClassroom(classroom) {
  const all = (await read("staff")) || {};
  return Object.entries(all)
    .map(([uid, s]) => ({ uid, email: s.email, name: s.name || "", classrooms: classroomsOf(s) }))
    .filter((s) => s.classrooms.includes(classroom))
    .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
}

// --- Staff ------------------------------------------------------------------

/** Every classroom a staff member is assigned to right now (possibly none). */
export async function staffClassrooms(uid) {
  const staff = await read(`staff/${uid}`);
  return classroomsOf(staff);
}

/**
 * One of a staff member's classrooms: the one asked for, or their only one.
 * Throws when nothing is assigned, when the asked-for class is not theirs, or
 * when they teach several classes and no class was chosen.
 */
export async function staffClassroom(uid, requestedClassroom = null) {
  const classrooms = await staffClassrooms(uid);
  if (!classrooms.length) {
    throw new ApiError("You have not been assigned a classroom yet. Ask an administrator.", 403);
  }
  if (requestedClassroom !== null && requestedClassroom !== undefined && String(requestedClassroom).trim() !== "") {
    const requested = String(requestedClassroom).trim();
    if (!isClassroom(requested)) throw new ApiError("Choose a classroom.", 400);
    if (!classrooms.includes(requested)) {
      throw new ApiError("That classroom is not assigned to you.", 403);
    }
    return requested;
  }
  if (classrooms.length === 1) return classrooms[0];
  throw new ApiError("Choose one of your assigned classrooms.", 400);
}

/** Throw unless this student is in one of the staff member's classrooms today. */
export async function assertTeaches(staffUid, studentUid) {
  const classrooms = await staffClassrooms(staffUid);
  if (!classrooms.length) {
    throw new ApiError("You have not been assigned a classroom yet. Ask an administrator.", 403);
  }
  const student = await read(`students/${studentUid}`);
  if (!student) throw new ApiError("Student not found.", 404);
  const p = placement(student);
  if (!p.classroom || !classrooms.includes(p.classroom)) {
    throw new ApiError("This student is not in one of your classrooms.", 403);
  }
  return { classroom: p.classroom, classrooms, student, placement: p };
}

// --- Subjects ---------------------------------------------------------------

/** The term's subjects for a classroom: what staff saved, else the campus default for the class. */
export async function subjectsFor(session, term, classroom) {
  const raw = (await read(`subjects/${sessionKey(session)}/${term}/${classroom}`)) || {};
  const saved = Object.entries(raw)
    .map(([id, s]) => ({ id, ...s }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (saved.length) return saved;
  const { class: cls, campus } = parseClassroom(classroom);
  return defaultSubjects(campus, cls);
}

// --- Validation -------------------------------------------------------------

export function checkTerm(term) {
  if (typeof term !== "string" || !isTerm(term)) {
    throw new ApiError("Choose 1st, 2nd or 3rd term.", 400);
  }
  return term;
}

export function checkSession(session) {
  if (typeof session !== "string" || !isSession(session)) {
    throw new ApiError("Choose a valid session, e.g. 2026/2027.", 400);
  }
  if (sessionStartYear(session) > sessionStartYear(currentSession())) {
    throw new ApiError("That session has not started yet.", 400);
  }
  return session;
}

// --- Audit ------------------------------------------------------------------

export async function audit(actor, action, detail = {}) {
  const d = adminDb();
  if (!d) return;
  await d.ref("audit").push({ actor, action, detail, at: Date.now() });
}

export { update };
