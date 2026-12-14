"use client";

// Administrator: set the subjects of any classroom for a term. Staff see the
// list read-only.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";
import { CLASSES, GRADUATED, TERMS, classroomId, classroomLabel } from "@/lib/academic";
import { site } from "@/lib/site";

const teachable = CLASSES.filter((c) => c !== GRADUATED);
const emptyRow = () => ({ name: "" });

export default function SubjectEditor() {
  const [classroom, setClassroom] = useState(classroomId(teachable[0], site.campuses[0].id));
  const [term, setTerm] = useState(TERMS[0].id);
  const [rows, setRows] = useState(null);
  const [session, setSession] = useState("");
  const act = useAction();

  useEffect(() => {
    setRows(null);
    const q = new URLSearchParams({ classroom, term });
    api(`/api/admin/subjects?${q}`, { method: "GET" })
      .then((d) => {
        setSession(d.session);
        setRows(d.subjects.length ? d.subjects : [emptyRow()]);
      })
      .catch((e) => act.setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classroom, term]);

  async function save(e) {
    e.preventDefault();
    const subjects = rows.filter((r) => r.name.trim());
    const out = await act.run(
      () => api("/api/admin/subjects", { method: "PUT", body: { classroom, term, subjects } }),
      "Subjects saved."
    );
    if (out) setRows(out.subjects.length ? out.subjects : [emptyRow()]);
  }

  const set = (i, name) => setRows((xs) => xs.map((x, j) => (j === i ? { ...x, name } : x)));

  return (
    <div className="split">
      <div className="form">
        <h2>Subjects by class</h2>
        <p className="field-note">
          Choose a class and term. The list is pre-filled from the campus subject list the
          first time, so change it here if the class is different. Staff see this list
          read-only.
        </p>
        <div className="form-row">
          <div className="field">
            <label htmlFor="subject-class">Classroom</label>
            <select id="subject-class" value={classroom} onChange={(e) => setClassroom(e.target.value)}>
              {site.campuses.map((c) =>
                teachable.map((cls) => (
                  <option key={`${cls}-${c.id}`} value={classroomId(cls, c.id)}>
                    {cls} — {c.state}
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="field">
            <label htmlFor="subject-term">Term</label>
            <select id="subject-term" value={term} onChange={(e) => setTerm(e.target.value)}>
              {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {!rows ? (
        <Loading what="Loading subjects" />
      ) : (
        <form className="form" onSubmit={save} noValidate>
          <h2>{classroomLabel(classroom, site.campuses)} · {term} term</h2>
          <p className="field-note">{session} session. Renaming a subject does not change results already uploaded.</p>

          {rows.map((r, i) => (
            <div className="subject-row" key={r.id || i}>
              <div className="field">
                <label htmlFor={`subject-${i}`} className="sr-only">Subject {i + 1}</label>
                <input
                  id={`subject-${i}`}
                  type="text"
                  value={r.name}
                  placeholder="e.g. Mathematics"
                  onChange={(e) => set(i, e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setRows((xs) => (xs.length === 1 ? [emptyRow()] : xs.filter((_, j) => j !== i)))}
              >
                Remove
              </button>
            </div>
          ))}

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setRows((xs) => [...xs, emptyRow()])}
          >
            Add another subject
          </button>

          {act.error && <Notice kind="error">{act.error}</Notice>}
          {act.message && <p className="form-status" data-state="success" role="status">{act.message}</p>}

          <button type="submit" className="btn btn-primary" disabled={act.busy}>
            {act.busy ? "Saving…" : "Save subjects"}
          </button>
        </form>
      )}
    </div>
  );
}
