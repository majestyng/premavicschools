// Activity logs: a record of every result upload or update, readable by staff
// and admin in their dashboards.
//
//   activityLogs/{id}  {
//     action: "uploaded" | "updated",
//     studentUid, studentName, class, campus, session, term,
//     actorEmail, actorName, actorRole: "staff" | "admin",
//     at   // server timestamp (ms)
//   }
//
// Written only on the server (Admin SDK) whenever a result is saved, so the
// entry always matches what was actually stored. Readable only through the
// portal API, never from the browser directly.

import { read, adminDb } from "./firebase-admin";

const PATH = "activityLogs";

export const ACTIVITY_LABEL = {
  uploaded: "Uploaded Result",
  updated: "Updated Result",
};

/** Record one result change. Failures must never stop the result itself saving. */
export async function logResultActivity({
  action,
  studentUid,
  studentName,
  className,
  campus,
  session,
  term,
  actor,
}) {
  const db = adminDb();
  if (!db) return;
  try {
    await db.ref(PATH).push({
      action,
      studentUid: studentUid || null,
      studentName: String(studentName || "").slice(0, 120),
      class: className || null,
      campus: campus || null,
      session,
      term,
      actorEmail: String(actor?.email || "").slice(0, 160),
      actorName: String(actor?.name || "").slice(0, 120),
      actorRole: actor?.role === "admin" ? "admin" : "staff",
      at: Date.now(),
    });
  } catch (err) {
    console.error("Could not write the activity log:", err);
  }
}

/** The newest entries first, for the dashboards. */
export async function recentActivity(limit = 200) {
  const all = (await read(PATH)) || {};
  return Object.entries(all)
    .map(([id, r]) => ({ id, ...r }))
    .sort((a, b) => (b.at || 0) - (a.at || 0))
    .slice(0, limit);
}
