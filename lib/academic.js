// Academic session and class progression.
//
// A session runs 1 September to 31 August. On 1 September the session label
// rolls over on its own (nothing scheduled, nothing to remember) because every
// label is derived from the date it is asked about.
//
// Class is stored once, as a baseline ("this pupil was in Year 2 in 2026/2027"),
// and the pupil's class today is worked out from how many 1 Septembers have
// passed since. So promotion also happens by itself, and an admin changing a
// pupil's class simply writes a new baseline.

export const SESSION_START_MONTH = 8; // 0-indexed: 8 = September
export const SESSION_START_DAY = 1;

export const TERMS = [
  { id: "1st", label: "1st term" },
  { id: "2nd", label: "2nd term" },
  { id: "3rd", label: "3rd term" },
];

export const isTerm = (t) => TERMS.some((x) => x.id === t);

// Bottom to top. "Graduated" is the final, absorbing state.
// This array is the one ordering: dropdowns, filters, promotion and sorting all
// follow it. The school does not run a Year 5: pupils in Year 4 move straight
// to Year 6.
export const CLASSES = [
  "Preschool",
  "KG 1",
  "KG 2",
  "Nursery 1",
  "Nursery 2",
  "Year 1",
  "Year 2",
  "Year 3",
  "Year 4",
  "Year 6",
  "Graduated",
];

export const GRADUATED = "Graduated";

// Judge the date by the clock in Lagos, not the server's. Vercel runs on UTC,
// which would otherwise roll the session an hour late.
const TIME_ZONE = "Africa/Lagos";

function lagosDateParts(date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { y: get("year"), m: get("month") - 1, d: get("day") };
}

/** The academic session a date falls in, as a label: "2026/2027". */
export function sessionForDate(date = new Date()) {
  const { y, m, d } = lagosDateParts(date);
  const started =
    m > SESSION_START_MONTH || (m === SESSION_START_MONTH && d >= SESSION_START_DAY);
  const first = started ? y : y - 1;
  return `${first}/${first + 1}`;
}

export const currentSession = () => sessionForDate(new Date());

/** The session after the given one: "2026/2027" -> "2027/2028". */
export const nextSession = (session = currentSession()) => {
  const y = Number(String(session).slice(0, 4)) + 1;
  return `${y}/${y + 1}`;
};

/**
 * Which sessions a class can be set for: the current one, and the next one.
 * Lets an admin enrol a pupil in August for the coming session without the
 * pupil then being promoted a second time on 1 September.
 */
export const assignableSessions = () => [currentSession(), nextSession()];

/** Realtime Database keys cannot contain "/", so paths use "2026-2027". */
export const sessionKey = (session) => String(session).replace("/", "-");
export const sessionLabel = (key) => String(key).replace("-", "/");

/** The year a session starts: "2026/2027" -> 2026. */
export const sessionStartYear = (session) => Number(String(session).slice(0, 4));

export const isSession = (s) =>
  /^\d{4}\/\d{4}$/.test(String(s)) && sessionStartYear(s) + 1 === Number(String(s).slice(5));

/** How many sessions from `from` to `to`. Negative if `to` is earlier. */
export const sessionsElapsed = (from, to) =>
  sessionStartYear(to) - sessionStartYear(from);

/** Sessions from the school's first one up to the current one, newest first. */
export function sessionOptions(firstStartYear = 2011) {
  const thisYear = sessionStartYear(currentSession());
  const out = [];
  for (let y = thisYear; y >= firstStartYear; y--) out.push(`${y}/${y + 1}`);
  return out;
}

/** Move a class up `steps` rungs, stopping at Graduated. */
export function advanceClass(className, steps) {
  const i = CLASSES.indexOf(className);
  if (i < 0) return className;
  if (steps <= 0) return className;
  return CLASSES[Math.min(i + steps, CLASSES.length - 1)];
}

/** The class immediately below this one, or null at the bottom. */
export function previousClass(className) {
  const i = CLASSES.indexOf(className);
  return i > 0 ? CLASSES[i - 1] : null;
}

/**
 * A pupil's class today, from the baseline an admin last set.
 * baseline: { class: "Year 2", session: "2026/2027" }
 *
 * A baseline in a later session (set in August for the coming year) means
 * the pupil is already placed for it; until it starts they show that class.
 */
export function classNow(baseline, session = currentSession()) {
  if (!baseline?.class) return null;
  const base = baseline.session || session;
  const elapsed = Math.max(0, sessionsElapsed(base, session));

  // Year 5 was removed from the curriculum. A record still holding it is read
  // as Year 6, so the pupil joins the class above instead of falling out of
  // every class list.
  const from = baseline.class === "Year 5" ? "Year 6" : baseline.class;
  return advanceClass(from, elapsed);
}

/** A pupil's class during an earlier session, for reading old results. */
export const classInSession = (baseline, session) => classNow(baseline, session);

// --- Classrooms -------------------------------------------------------------
// One classroom is a class at a campus: "year-3__lagos".

export const slugClass = (c) => String(c).toLowerCase().replace(/\s+/g, "-");

export const classroomId = (className, campusId) =>
  `${slugClass(className)}__${campusId}`;

export function parseClassroom(id) {
  const [classSlug, campus] = String(id).split("__");
  const className = CLASSES.find((c) => slugClass(c) === classSlug) || null;
  return { class: className, campus: campus || null };
}

export function classroomLabel(id, campuses = []) {
  const { class: c, campus } = parseClassroom(id);
  const name = campuses.find((x) => x.id === campus)?.state || campus;
  return c ? `${c} — ${name}` : id;
}

// --- Grading ----------------------------------------------------------------

const num = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

/**
 * The continuous assessment mark, out of 40. Results entered before the
 * single CA came in were stored as 1st CA + 2nd CA (20 + 20), which is the
 * same 40 marks, so they are read as one CA.
 */
export function caOf(r) {
  if (num(r?.ca) != null) return num(r.ca);
  const legacy = [num(r?.ca1), num(r?.ca2)].filter((n) => n != null);
  return legacy.length ? legacy.reduce((a, b) => a + b, 0) : null;
}

export const isScored = (r) => caOf(r) != null || num(r?.exam) != null;

export const scoreTotal = (r) => (caOf(r) ?? 0) + (num(r?.exam) ?? 0);

/** Grade from a total out of 100. */
export function gradeFor(total) {
  const t = Number(total);
  if (t >= 70) return { grade: "A", remark: "Excellent" };
  if (t >= 60) return { grade: "B", remark: "Very good" };
  if (t >= 50) return { grade: "C", remark: "Good" };
  if (t >= 45) return { grade: "D", remark: "Fair" };
  if (t >= 40) return { grade: "E", remark: "Pass" };
  return { grade: "F", remark: "Needs improvement" };
}

export const MAX_SCORES = { ca: 40, exam: 60 };
