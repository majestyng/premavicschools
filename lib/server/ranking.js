// Student rankings for one classroom: per subject and overall, for a term and
// for the whole session (the three terms added together).
//
// Equal totals share a position and the next position is skipped, so two
// pupils tied for first are both 1st and the next pupil is 3rd.

import { read } from "./firebase-admin";
import { allStudents } from "./portal";
import { isScored, scoreTotal, sessionKey, TERMS } from "@/lib/academic";

const norm = (name) => String(name || "").trim().replace(/\s+/g, " ").toLowerCase();

function rank(entries) {
  const sorted = [...entries].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  let position = 0;
  let last = null;
  return sorted.map((e, i) => {
    if (e.total !== last) {
      position = i + 1;
      last = e.total;
    }
    return { ...e, position };
  });
}

/** data: { [uid]: { [subjectKey]: { name, total } } } -> overall and per-subject rankings. */
function build(data, names) {
  const overall = rank(
    Object.entries(data).map(([uid, subs]) => {
      const list = Object.values(subs);
      const total = list.reduce((n, s) => n + s.total, 0);
      return {
        uid,
        name: names[uid] || "",
        total,
        subjects: list.length,
        average: list.length ? Math.round((total / list.length) * 10) / 10 : 0,
      };
    })
  );

  const keys = new Map();
  for (const subs of Object.values(data)) {
    for (const [key, s] of Object.entries(subs)) if (!keys.has(key)) keys.set(key, s.name);
  }

  const subjects = [...keys.entries()]
    .map(([key, subjectName]) => ({
      name: subjectName,
      rows: rank(
        Object.entries(data)
          .filter(([, subs]) => subs[key])
          .map(([uid, subs]) => ({ uid, name: names[uid] || "", total: subs[key].total }))
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return { overall, subjects };
}

/**
 * @param {{ session: string, term: string, classroom: string }} q
 */
export async function rankings({ session, term, classroom }) {
  const all = (await read(`results/${sessionKey(session)}`)) || {};
  const names = Object.fromEntries(
    (await allStudents()).map((s) => [s.uid, s.bio?.fullName || s.email || ""])
  );

  // term id -> uid -> subjectKey -> { name, total }
  const perTerm = {};
  for (const { id } of TERMS) {
    perTerm[id] = {};
    for (const [uid, r] of Object.entries(all[id] || {})) {
      if (r.classroom !== classroom) continue;
      const subs = {};
      for (const s of Object.values(r.subjects || {})) {
        if (!isScored(s)) continue;
        subs[norm(s.name)] = { name: s.name, total: scoreTotal(s) };
      }
      if (Object.keys(subs).length) perTerm[id][uid] = subs;
    }
  }

  const sessionData = {};
  for (const { id } of TERMS) {
    for (const [uid, subs] of Object.entries(perTerm[id])) {
      sessionData[uid] ||= {};
      for (const [key, s] of Object.entries(subs)) {
        const prev = sessionData[uid][key];
        sessionData[uid][key] = { name: s.name, total: (prev?.total || 0) + s.total };
      }
    }
  }

  return {
    session,
    term,
    classroom,
    termRanking: build(perTerm[term] || {}, names),
    sessionRanking: build(sessionData, names),
  };
}
