"use client";

// Class ranking for one classroom: overall and per subject, for the term or
// for the whole session. Positions run from 1st down to the last pupil.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { Loading, Notice } from "@/components/portal/PortalShell";

const ordinal = (n) => {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
};

export default function RankingView({ classroom, session, term }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [scope, setScope] = useState("term"); // term | session
  const [subject, setSubject] = useState("overall");

  useEffect(() => {
    if (!classroom || !term) return;
    setData(null);
    setError("");
    const q = new URLSearchParams({ classroom, term });
    if (session) q.set("session", session);
    api(`/api/rankings?${q}`, { method: "GET" })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [classroom, session, term]);

  if (error) return <Notice kind="error">{error}</Notice>;
  if (!data) return <Loading what="Loading rankings" />;

  const block = scope === "term" ? data.termRanking : data.sessionRanking;
  const scopeLabel = scope === "term" ? `${term} term` : `${data.session} session`;
  const perSubjectOut = scope === "term" ? 100 : 300;
  const isOverall = subject === "overall";
  const sub = block.subjects.find((s) => s.name === subject);
  const rows = isOverall ? block.overall : sub?.rows || [];

  return (
    <section className="ranking">
      <div className="gallery-toggle" role="group" aria-label="Ranking period">
        <button type="button" className="gallery-chip" aria-selected={scope === "term"} onClick={() => setScope("term")}>
          {term} term
        </button>
        <button type="button" className="gallery-chip" aria-selected={scope === "session"} onClick={() => setScope("session")}>
          Whole session
        </button>
      </div>

      <div className="field portal-termpick">
        <label htmlFor="ranking-subject">Ranking for</label>
        <select id="ranking-subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="overall">Overall</option>
          {block.subjects.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
        </select>
        <span className="field-note">
          {scopeLabel}. {scope === "session" ? "Each subject totals the three terms (out of 300)." : "Each subject is out of 100."}
        </span>
      </div>

      {rows.length === 0 ? (
        <Notice>No results have been entered for {scopeLabel} yet.</Notice>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Position</th>
                <th>Pupil</th>
                {isOverall ? (
                  <>
                    <th>Total</th>
                    <th>Average</th>
                  </>
                ) : (
                  <th>Score <span className="muted">/{perSubjectOut}</span></th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.uid}>
                  <td><strong>{ordinal(r.position)}</strong></td>
                  <td>{r.name || <span className="muted">Not set</span>}</td>
                  {isOverall ? (
                    <>
                      <td>{r.total}</td>
                      <td>{r.average}</td>
                    </>
                  ) : (
                    <td>{r.total}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
