"use client";

// Staff: see this term's subjects for one of my assigned classrooms, enter
// each pupil's result, and see that classroom's ranking. Only pupils in my
// assigned classrooms today, only the current session. The administrator
// sets the subjects and the classroom assignments.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { usePortal, PortalShell, PortalMessage, Loading, Notice, useAction } from "@/components/portal/PortalShell";
import PasswordForm from "@/components/portal/PasswordForm";
import RankingView from "@/components/portal/RankingView";
import ChildRequests from "@/components/portal/ChildRequests";
import ActivityLog from "@/components/portal/ActivityLog";
import PassportEditor from "@/components/portal/PassportEditor";
import AssessmentFields from "@/components/portal/AssessmentFields";
import { assessmentValue, emptyAssessment, hasAssessment } from "@/lib/assessment";
import { TERMS, MAX_SCORES, classroomLabel, caOf, scoreTotal, gradeFor } from "@/lib/academic";
import { site } from "@/lib/site";

export default function StaffDashboard() {
  const { me, loading, error, refresh } = usePortal("staff");
  const [term, setTerm] = useState(TERMS[0].id);
  const [tab, setTab] = useState("subjects");
  const [classroomChoice, setClassroomChoice] = useState("");

  const classrooms = me?.classrooms?.length ? me.classrooms : me?.classroom ? [me.classroom] : [];
  const classroom = classrooms.includes(classroomChoice)
    ? classroomChoice
    : classrooms[0] || "";

  if (loading) return <section className="section"><div className="wrap"><Loading /></div></section>;
  if (error) return <PortalMessage kind="error">{error}</PortalMessage>;

  if (!classrooms.length) {
    return (
      <PortalShell me={me} title="Staff dashboard">
        <Notice kind="warn">
          You have not been assigned any classrooms yet. An administrator needs to do this
          before you can see subjects, upload results or view rankings.
        </Notice>
        <div className="portal-stack">
          <div className="panel">
            <ChildRequests />
          </div>
          <div className="panel">
            <ActivityLog />
          </div>
          <div className="panel portal-narrow">
            <PasswordForm me={me} onChanged={refresh} />
          </div>
        </div>
      </PortalShell>
    );
  }

  const tabs = [
    { id: "subjects", label: "Subjects" },
    { id: "results", label: "Upload results" },
    { id: "ranking", label: "Ranking" },
    { id: "requests", label: "Child requests" },
    { id: "activity", label: "Activity logs" },
    { id: "account", label: "My password" },
  ];

  return (
    <PortalShell
      me={me}
      title="Staff dashboard"
      subtitle={`${classroomLabel(classroom, site.campuses)}${classrooms.length > 1 ? ` (+${classrooms.length - 1} more)` : ""} · ${me.session} session`}
      nav={tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className="portal-tab"
          aria-current={tab === t.id ? "page" : undefined}
          onClick={() => setTab(t.id)}
        >
          {t.label}
        </button>
      ))}
    >
      {tab === "account" ? (
        <div className="panel portal-narrow">
          <PasswordForm me={me} onChanged={refresh} />
        </div>
      ) : (
        <>
          {tab !== "requests" && tab !== "activity" && (
            <div className="portal-filters" style={{ marginBottom: "1.5rem" }}>
              <div className="field">
                <label htmlFor="staff-classroom">Classroom</label>
                <select
                  id="staff-classroom"
                  value={classroom}
                  onChange={(e) => setClassroomChoice(e.target.value)}
                >
                  {classrooms.map((room) => (
                    <option key={room} value={room}>
                      {classroomLabel(room, site.campuses)}
                    </option>
                  ))}
                </select>
                {classrooms.length > 1 && (
                  <span className="field-note">You teach {classrooms.length} classrooms.</span>
                )}
              </div>
              <div className="field">
                <label htmlFor="term">Term</label>
                <select id="term" value={term} onChange={(e) => setTerm(e.target.value)}>
                  {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
                <span className="field-note">
                  Subjects and results are kept separately for each term and session.
                </span>
              </div>
            </div>
          )}

          {tab === "subjects" && <Subjects term={term} classroom={classroom} />}
          {tab === "results" && <Results term={term} classroom={classroom} />}
          {tab === "ranking" && <RankingView classroom={classroom} session={me.session} term={term} />}
          {tab === "requests" && <ChildRequests />}
          {tab === "activity" && <ActivityLog />}
        </>
      )}
    </PortalShell>
  );
}

// --- Subjects (read only) ---------------------------------------------------

function Subjects({ term, classroom }) {
  const [data, setData] = useState(null);
  const act = useAction();

  useEffect(() => {
    if (!classroom) return;
    setData(null);
    api(`/api/staff/subjects?term=${term}&classroom=${encodeURIComponent(classroom)}`, { method: "GET" })
      .then((d) => setData(d))
      .catch((e) => act.setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, classroom]);

  if (act.error) return <Notice kind="error">{act.error}</Notice>;
  if (!data) return <Loading what="Loading subjects" />;

  return (
    <section className="form">
      <h2>Subjects for {term} term{data.classroom ? ` · ${classroomLabel(data.classroom, site.campuses)}` : ""}</h2>
      <p className="field-note">
        These are the subjects this class takes this term. Only the school administrator
        can add, change or remove them.
      </p>
      {data.subjects.length ? (
        <ul className="subject-chips">
          {data.subjects.map((s) => <li key={s.id}>{s.name}</li>)}
        </ul>
      ) : (
        <Notice>No subjects have been set for this term yet.</Notice>
      )}
    </section>
  );
}

// --- Results ----------------------------------------------------------------

function Results({ term, classroom }) {
  const [students, setStudents] = useState(null);
  const [chosen, setChosen] = useState("");
  const [sheet, setSheet] = useState(null);
  const [scores, setScores] = useState({});
  const [comment, setComment] = useState("");
  const [assessment, setAssessment] = useState(emptyAssessment());
  const act = useAction();

  useEffect(() => {
    if (!classroom) return;
    setStudents(null);
    setChosen("");
    setSheet(null);
    api(`/api/staff/students?classroom=${encodeURIComponent(classroom)}`, { method: "GET" })
      .then((d) => setStudents(d.students))
      .catch((e) => act.setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classroom]);

  // Load one pupil's sheet whenever the pupil or term changes.
  useEffect(() => {
    if (!chosen) {
      setSheet(null);
      return;
    }
    setSheet(null);
    act.setMessage("");
    api(`/api/staff/results?term=${term}&student=${chosen}`, { method: "GET" })
      .then((d) => {
        setSheet(d);
        const initial = {};
        for (const s of d.subjects) {
          const saved = d.result?.subjects?.[s.id];
          initial[s.id] = {
            ca: caOf(saved) ?? "",
            exam: saved?.exam ?? "",
          };
        }
        setScores(initial);
        setComment(d.result?.comment || "");
        setAssessment(assessmentValue(d.result?.assessment));
      })
      .catch((e) => act.setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen, term]);

  if (!students) return <Loading what="Loading your pupils" />;

  if (!students.length) {
    return <Notice kind="warn">There are no pupils in this classroom yet.</Notice>;
  }

  // The behavioural section is only sent for Nursery 1 to Year 6.
  const behavioural = hasAssessment(sheet?.student?.class);
  const payload = () => ({
    term,
    student: chosen,
    scores,
    comment,
    ...(behavioural ? { assessment } : {}),
  });

  async function save(e) {
    e.preventDefault();
    await act.run(
      () => api("/api/staff/results", { method: "PUT", body: payload() }),
      "Result saved."
    );
  }

  const index = students.findIndex((s) => s.uid === chosen);
  const next = index >= 0 && index < students.length - 1 ? students[index + 1] : null;

  return (
    <>
      <div className="field portal-termpick">
        <label htmlFor="student">Pupil</label>
        <select id="student" value={chosen} onChange={(e) => setChosen(e.target.value)}>
          <option value="">Choose a pupil…</option>
          {students.map((s) => (
            <option key={s.uid} value={s.uid}>{s.name || s.email}</option>
          ))}
        </select>
        <span className="field-note">
          {students.length} {students.length === 1 ? "pupil" : "pupils"} in this classroom.
          Upload one at a time.
        </span>
      </div>

      {act.error && <Notice kind="error">{act.error}</Notice>}

      {chosen && (
        <PassportEditor
          key={chosen}
          studentId={chosen}
          name={students.find((s) => s.uid === chosen)?.name}
        />
      )}

      {chosen && !sheet && <Loading what="Loading result" />}

      {sheet && (
        <form className="form" onSubmit={save} noValidate>
          <h2>{sheet.student.name || sheet.student.email} &middot; {term} term</h2>

          {sheet.subjects.length === 0 ? (
            <Notice kind="warn">
              The administrator has not set this term&rsquo;s subjects for this classroom yet.
            </Notice>
          ) : (
            <>
              <div className="table-scroll">
                <table className="table score-table">
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>CA <span className="muted">/{MAX_SCORES.ca}</span></th>
                      <th>Exam <span className="muted">/{MAX_SCORES.exam}</span></th>
                      <th>Total</th>
                      <th>Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheet.subjects.map((s) => {
                      const row = scores[s.id] || {};
                      const filled = row.ca !== "" || row.exam !== "";
                      const total = scoreTotal(row);
                      return (
                        <tr key={s.id}>
                          <th scope="row">{s.name}</th>
                          {["ca", "exam"].map((k) => (
                            <td key={k}>
                              <input
                                type="number"
                                min="0"
                                max={MAX_SCORES[k]}
                                step="0.5"
                                inputMode="decimal"
                                aria-label={`${s.name} ${k === "ca" ? "CA" : "exam"}`}
                                value={row[k] ?? ""}
                                onChange={(e) =>
                                  setScores((x) => ({ ...x, [s.id]: { ...x[s.id], [k]: e.target.value } }))
                                }
                              />
                            </td>
                          ))}
                          <td><strong>{filled ? total : "—"}</strong></td>
                          <td>{filled ? gradeFor(total).grade : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="field">
                <label htmlFor="comment">Teacher&rsquo;s comment <span className="hint">(optional)</span></label>
                <textarea
                  id="comment"
                  rows={3}
                  maxLength={600}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>

              {behavioural && (
                <AssessmentFields value={assessment} onChange={setAssessment} />
              )}

              {act.message && <p className="form-status" data-state="success" role="status">{act.message}</p>}

              <div className="panel-actions">
                <button type="submit" className="btn btn-primary" disabled={act.busy}>
                  {act.busy ? "Saving…" : sheet.result ? "Update result" : "Save result"}
                </button>
                {next && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={act.busy}
                    onClick={async () => {
                      const out = await act.run(
                        () => api("/api/staff/results", { method: "PUT", body: payload() }),
                        "Result saved."
                      );
                      if (out) setChosen(next.uid);
                    }}
                  >
                    Save and next pupil
                  </button>
                )}
              </div>
            </>
          )}
        </form>
      )}
    </>
  );
}
