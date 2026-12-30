"use client";

// One person, everything about them. Students: bio data, class, every result,
// PINs. Staff: classroom. Everyone: reset password, disable, delete.

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/firebase";
import { usePortal, PortalShell, PortalMessage, Loading, Notice, useAction } from "@/components/portal/PortalShell";
import ResultSheet from "@/components/portal/ResultSheet";
import PassportEditor from "@/components/portal/PassportEditor";
import AssessmentFields from "@/components/portal/AssessmentFields";
import ResultAudit from "@/components/portal/ResultAudit";
import BillActions from "@/components/portal/BillActions";
import { assessmentValue, hasAssessment } from "@/lib/assessment";
import { CLASSES, GRADUATED, MAX_SCORES, TERMS, caOf, classroomLabel, assignableSessions, currentSession, previousClass } from "@/lib/academic";
import ClassroomPicker from "@/components/portal/ClassroomPicker";
import { site } from "@/lib/site";

const ALL = "all"; // the term picker can show every term of the chosen session
const TERM_LABEL = { "1st": "1st term", "2nd": "2nd term", "3rd": "3rd term" };
const TERM_ORDER = ["1st", "2nd", "3rd"];

export default function AdminUser({ params }) {
  const { uid } = use(params);
  const { me, loading, error } = usePortal("admin");
  const [user, setUser] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [password, setPassword] = useState(null);
  // Which session and term the "School and other fees" list is showing. The
  // session always starts on the latest session with bills and its latest term.
  const [feeSession, setFeeSession] = useState(null);
  const [feeTerm, setFeeTerm] = useState(null);
  const act = useAction();

  async function load() {
    try {
      const data = await api(`/api/admin/users/${uid}`, { method: "GET" });
      setUser(data.user);
    } catch (err) {
      setLoadError(err.message);
    }
  }

  useEffect(() => {
    if (me?.role === "admin") load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.role, uid]);

  async function patch(body, message) {
    const out = await act.run(
      () => api(`/api/admin/users/${uid}`, { method: "PATCH", body }),
      message
    );
    if (out) load();
  }

  async function resetPassword() {
    if (!confirm("Issue a new password? The old one will stop working straight away.")) return;
    setPassword(null);
    const out = await act.run(() =>
      api(`/api/admin/users/${uid}`, { body: { action: "reset-password" } })
    );
    if (out) setPassword(out.password);
  }

  if (loading) return <section className="section"><div className="wrap"><Loading /></div></section>;
  if (error) return <PortalMessage kind="error">{error}</PortalMessage>;

  const isStudent = user?.role === "student";
  const isStaff = user?.role === "staff";
  const currentClass =
    user?.placement?.class || user?.student?.baseline?.class || user?.student?.class || null;
  const repeatTo = currentClass && currentClass !== GRADUATED
    ? previousClass(currentClass === "Year 5" ? "Year 6" : currentClass)
    : null;
  const sessions = assignableSessions();
  // The fee list: which sessions and terms this student actually has bills for,
  // and which of them the pickers are showing. There is no "all sessions"
  // choice: the latest session and its latest term are picked to start with.
  // A session fee applies to every term of its session, so it stays in view
  // whichever term is chosen.
  const fees = user?.fees || [];
  const feeSessions = [...new Set(fees.map((b) => b.session).filter(Boolean))].sort(
    (a, b) => String(b).localeCompare(String(a))
  );
  const activeFeeSession =
    feeSession && feeSessions.includes(feeSession) ? feeSession : feeSessions[0];
  const feeTerms = TERM_ORDER.filter((t) =>
    fees.some((b) => b.session === activeFeeSession && b.term === t)
  );
  const latestFeeTerm = [...feeTerms].reverse()[0] || ALL;
  const activeFeeTerm =
    feeTerm === null
      ? latestFeeTerm
      : feeTerm === ALL || feeTerms.includes(feeTerm)
        ? feeTerm
        : latestFeeTerm;
  const shownFees = fees.filter(
    (b) =>
      b.session === activeFeeSession &&
      (activeFeeTerm === ALL || b.term === activeFeeTerm || b.scope === "session")
  );
  const feesOwed = (bills) =>
    bills.filter((b) => !b.paid).reduce((n, b) => n + (b.outstanding ?? b.amount), 0);
  const feeNarrowed = shownFees.length < fees.length;
  const title = user
    ? (isStudent ? user.student?.bio?.fullName : user.name) || user.email
    : "Loading…";

  return (
    <PortalShell me={me} title={title} subtitle={user?.email}>
      <p className="portal-back"><Link href="/portal/admin">&larr; Back to dashboard</Link></p>
      <Notice kind="error">{loadError}</Notice>
      <Notice kind="error">{act.error}</Notice>
      <Notice kind="success">{act.message}</Notice>

      {!user ? (
        <Loading />
      ) : (
        <div className="portal-stack">
          <section className="panel">
            <h2>Account</h2>
            <dl className="details">
              <dt>Type</dt>
              <dd>
                {user.isWard
                  ? "Child on a student / parent account"
                  : isStudent
                    ? "Student / parent"
                    : isStaff
                      ? "Staff"
                      : "Administrator"}
              </dd>
              <dt>{user.isWard ? "Parent account" : "Email"}</dt>
              <dd>{user.email}</dd>
              <dt>Created</dt>
              <dd>{user.createdAt ? new Date(user.createdAt).toLocaleDateString("en-GB") : "—"}</dd>
              <dt>Status</dt>
              <dd>{user.disabled ? "Disabled" : "Active"}</dd>
            </dl>
            <div className="panel-actions">
              {user.role !== "admin" && !user.isWard && (
                <button type="button" className="btn btn-outline btn-sm" onClick={resetPassword} disabled={act.busy}>
                  Reset password
                </button>
              )}
              {user.role !== "admin" && !user.isWard && (
                <button
                  type="button"
                  className={`btn btn-sm ${user.disabled ? "btn-primary" : "btn-caution"}`}
                  disabled={act.busy}
                  onClick={() =>
                    patch(
                      { disabled: !user.disabled },
                      user.disabled ? "Account enabled." : "Account disabled."
                    )
                  }
                >
                  {user.disabled ? "Enable account" : "Disable account"}
                </button>
              )}
            </div>
            {password && (
              <div className="credential-card">
                <p>New password, shown only once:</p>
                <code className="credential">{password}</code>
              </div>
            )}
          </section>

          {isStaff && (
            <StaffClassroomsForm
              key={(user.classrooms?.length ? user.classrooms : user.staff?.classroom ? [user.staff.classroom] : []).join("|")}
              user={user}
              busy={act.busy}
              onSave={(classrooms) => patch({ classrooms }, "Classrooms updated.")}
            />
          )}

          {isStudent && user.hasOwnStudent === false && (
            <section className="panel">
              <h2>Children</h2>
              <p className="field-note">
                This is a parent account. The parent adds each child from their dashboard;
                an approved child appears in the People list with its own class, bio data
                and passport.
              </p>
            </section>
          )}

          {isStudent && user.hasOwnStudent !== false && (
            <>
              <section className="panel">
                <h2>Class and campus</h2>
                <p className="field-note">
                  Currently <strong>{user.placement?.class || "—"}</strong> at{" "}
                  {site.campuses.find((c) => c.id === user.student?.campus)?.name || "—"}.
                  The class moves up by itself every 1 September, through to Graduated.
                </p>
                <form
                  className="inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = Object.fromEntries(new FormData(e.currentTarget).entries());
                    const body = {};
                    if (f.class !== user.placement?.class || f.classSession !== sessions[0]) {
                      body.class = f.class;
                      body.classSession = f.classSession;
                    }
                    if (f.campus !== user.student?.campus) body.campus = f.campus;
                    if (!Object.keys(body).length) return;
                    patch(body, "Class and campus updated.");
                  }}
                  key={`${user.placement?.class}-${user.student?.campus}-${user.baseline?.session}`}
                >
                  <div className="field">
                    <label htmlFor="class">Class</label>
                    <select id="class" name="class" defaultValue={user.placement?.class || "KG 1"}>
                      {CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="classSession">For session</label>
                    <select id="classSession" name="classSession" defaultValue={sessions[0]}>
                      {sessions.map((s, i) => (
                        <option key={s} value={s}>{s}{i === 0 ? " (current)" : " (next)"}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="campus">Campus</label>
                    <select id="campus" name="campus" defaultValue={user.student?.campus}>
                      {site.campuses.map((c) => <option key={c.id} value={c.id}>{c.state}</option>)}
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={act.busy}>Save</button>
                </form>
                {user.baseline?.session && user.baseline.session !== sessions[0] && (
                  <p className="field-note">
                    Already placed in <strong>{user.baseline.class}</strong> for the{" "}
                    {user.baseline.session} session.
                  </p>
                )}
                <div className="panel-actions" style={{ marginTop: "1rem", alignItems: "flex-start", flexDirection: "column" }}>
                  {repeatTo ? (
                    <button
                      type="button"
                      className="btn btn-caution btn-sm"
                      disabled={act.busy}
                      onClick={() => {
                        const name = user.student?.bio?.fullName || "this pupil";
                        if (!confirm(`Move ${name} down to ${repeatTo} to repeat the previous class? This is only for extremely poor grades.`)) return;
                        patch({ action: "repeat" }, `Pupil moved down to ${repeatTo} to repeat.`);
                      }}
                    >
                      Repeat previous class ({repeatTo})
                    </button>
                  ) : (
                    <p className="field-note">
                      This pupil cannot be moved down any further.
                    </p>
                  )}
                  <p className="field-note">
                    Only use <strong>Repeat previous class</strong> when a pupil must repeat a
                    year because of extremely poor grades. It moves them down one class now;
                    they move up again on 1 September.
                  </p>
                </div>
              </section>

              <PassportEditor studentId={uid} name={user.student?.bio?.fullName} />

              <BioPanel user={user} onSave={(bio) => patch({ bio }, "Bio data saved.")} busy={act.busy} />

              <section className="panel">
                <h2>Result-checker PINs</h2>
                {user.pins?.length ? (
                  <ul className="plain-list">
                    {user.pins.map((p) => (
                      <li key={p.session}>
                        <strong>{p.session}</strong> — bought{" "}
                        {p.issuedAt ? new Date(p.issuedAt).toLocaleDateString("en-GB") : ""}
                        {p.amount ? ` for ₦${Number(p.amount).toLocaleString()}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">No PINs bought yet.</p>
                )}
              </section>

              <section className="panel">
                <h2>School and other fees</h2>
                {user.fees?.length ? (
                  <>
                    <div className="portal-filters">
                      <div className="field">
                        <label htmlFor="admin-fee-session">Session</label>
                        <select
                          id="admin-fee-session"
                          value={activeFeeSession || ""}
                          onChange={(e) => {
                            setFeeSession(e.target.value);
                            setFeeTerm(null);
                          }}
                        >
                          {feeSessions.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="admin-fee-term">Term</label>
                        <select
                          id="admin-fee-term"
                          value={activeFeeTerm}
                          onChange={(e) => setFeeTerm(e.target.value)}
                        >
                          <option value={ALL}>All terms</option>
                          {feeTerms.map((t) => (
                            <option key={t} value={t}>
                              {TERM_LABEL[t] || t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <p className="portal-count">
                      {feeNarrowed
                        ? `Showing ${shownFees.length} of ${fees.length} bills`
                        : `${fees.length} bill${fees.length === 1 ? "" : "s"}`}
                    </p>

                    {shownFees.length === 0 ? (
                      <Notice>
                        No bills for this session and term.{" "}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setFeeSession(null);
                            setFeeTerm(null);
                          }}
                        >
                          Show latest term
                        </button>
                      </Notice>
                    ) : (
                    <div className="table-scroll">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Fee</th>
                            <th>Session</th>
                            <th>Term</th>
                            <th>Amount</th>
                            <th>Status</th>
                            <th><span className="sr-only">Change</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {shownFees.map((b) => (
                            <tr key={`${b.id}`}>
                              <td>
                                {b.name}
                                {b.optional && <span className="fee-tag">Optional</span>}
                              </td>
                              <td>{b.session}</td>
                              <td>
                                {b.scope === "session"
                                  ? "Whole session"
                                  : TERM_LABEL[b.term] || b.term || "—"}
                              </td>
                              <td>₦{b.amount.toLocaleString()}</td>
                              <td>
                                {b.paid ? (
                                  <span className="pill pill-on">Paid</span>
                                ) : b.paidAmount > 0 ? (
                                  <span className="pill pill-wait">
                                    Part paid · ₦{b.paidAmount.toLocaleString()} of ₦{b.amount.toLocaleString()}
                                  </span>
                                ) : (
                                  <span className="pill pill-off">Unpaid</span>
                                )}
                              </td>
                              <td>
                                <BillActions uid={uid} bill={b} onSaved={load} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    )}
                    <p className="field-note">
                      {feesOwed(fees) > 0
                        ? <>Outstanding: <strong>₦{feesOwed(fees).toLocaleString()}</strong>{feeNarrowed ? <> (₦{feesOwed(shownFees).toLocaleString()} of it in this view)</> : null}. A term&rsquo;s result stays locked until that term&rsquo;s compulsory fees are paid in full; other terms are unaffected, and optional fees never lock a result.</>
                        : "All fees are paid."}{" "}
                      Use the buttons on a row to mark a bill paid, or to record what was
                      handed in at the office — school fees can be part paid.
                    </p>
                  </>
                ) : (
                  <p className="muted">No fees apply to this student yet.</p>
                )}
              </section>

              <section className="panel">
                <h2>Results</h2>
                <p className="field-note">
                  Staff can only enter results for the current session. Choose a session and
                  term, then use Correct to fix that result or write the Head Teacher&rsquo;s
                  remark. The signature is set in Settings.
                </p>
                {user.results?.length ? (
                  <AdminResults user={user} uid={uid} onSaved={load} />
                ) : (
                  <p className="muted">No results recorded yet.</p>
                )}
              </section>
            </>
          )}

          {user.role !== "admin" && <DeletePanel user={user} uid={uid} />}
        </div>
      )}
    </PortalShell>
  );
}

// --- Delete an account ------------------------------------------------------

/**
 * Deleting is permanent and takes a pupil's results with it, so the admin has
 * to type the account's email address before the button does anything.
 */
function DeletePanel({ user, uid }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const act = useAction();

  const matches = typed.trim().toLowerCase() === String(user.email).trim().toLowerCase();
  const results = user.results?.length || 0;

  async function onDelete(e) {
    e.preventDefault();
    const out = await act.run(() =>
      api(`/api/admin/users/${uid}`, { method: "DELETE", body: { confirmEmail: typed } })
    );
    if (out) router.replace("/portal/admin?deleted=" + encodeURIComponent(user.email));
  }

  return (
    <section className="panel panel-danger">
      <h2>Delete this account</h2>
      <p className="field-note">
        {user.isWard ? (
          <>
            This removes the child from their parent&rsquo;s account, along with the bio
            data and{" "}
            {results ? (
              <strong>
                {results} {results === 1 ? "result" : "results"}
              </strong>
            ) : (
              "any results"
            )}{" "}
            and the passport photograph. The parent keeps their own sign-in. It cannot be
            undone.
          </>
        ) : user.role === "student" ? (
          <>
            This removes the sign-in, the bio data and{" "}
            {results ? (
              <strong>
                {results} {results === 1 ? "result" : "results"}
              </strong>
            ) : (
              "any results"
            )}{" "}
            for every session, along with any result-checker PINs bought and any children
            on the account. It cannot be undone. To keep the records but stop the sign-in,
            disable the account instead.
          </>
        ) : (
          <>
            This removes the sign-in and the staff record. Results this member of staff
            uploaded stay with the pupils, and the classroom keeps its subject list for
            whoever takes over. It cannot be undone. To stop the sign-in without deleting,
            disable the account instead.
          </>
        )}
      </p>

      {!open ? (
        <div className="panel-actions">
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setOpen(true)}>
            Delete account…
          </button>
        </div>
      ) : (
        <form className="form-plain" onSubmit={onDelete} noValidate>
          <div className="field">
            <label htmlFor="confirm-email">
              Type <strong>{user.email}</strong> to confirm
            </label>
            <input
              id="confirm-email"
              type="email"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
          <div className="panel-actions">
            <button type="submit" className="btn btn-danger" disabled={!matches || act.busy}>
              {act.busy ? "Deleting…" : "Delete permanently"}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={act.busy}
              onClick={() => {
                setOpen(false);
                setTyped("");
                act.setError("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

// Pick the session and term first, then see that one result: an admin
// correcting an old result should not have to scroll past every other term.
function AdminResults({ user, uid, onSaved }) {
  const results = user.results || [];
  const [session, setSession] = useState(results[0]?.session || currentSession());
  const [term, setTerm] = useState(results[0]?.term || "1st");

  const sessions = [...new Set([currentSession(), ...results.map((r) => r.session)])];
  const shown = results.find((r) => r.session === session && r.term === term);

  return (
    <>
      <div className="form-row portal-termpick">
        <div className="field">
          <label htmlFor="result-session">Session</label>
          <select id="result-session" value={session} onChange={(e) => setSession(e.target.value)}>
            {sessions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="result-term">Term</label>
          <select id="result-term" value={term} onChange={(e) => setTerm(e.target.value)}>
            {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
      </div>

      {shown ? (
        <ResultBlock
          key={`${shown.session}-${shown.term}`}
          uid={uid}
          result={shown}
          name={user.student?.bio?.fullName}
          email={user.email}
          signature={user.headSignature}
          passport={user.passport}
          classFallback={user.placement?.class}
          onSaved={onSaved}
        />
      ) : (
        <Notice>
          No result has been recorded for {TERMS.find((t) => t.id === term)?.label}, {session} yet.
        </Notice>
      )}
    </>
  );
}

function ResultBlock({ uid, result, name, email, signature, passport, onSaved, classFallback }) {
  const [editing, setEditing] = useState(false);
  const entries = Object.entries(result.subjects || {})
    .map(([id, s]) => ({ id, ...s, ca: caOf(s) ?? "" }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const [rows, setRows] = useState(entries);
  const [comment, setComment] = useState(result.comment || "");
  const [headRemark, setHeadRemark] = useState(result.headRemark || "");
  const [assessment, setAssessment] = useState(assessmentValue(result.assessment));
  const act = useAction();
  // Old results may not carry a class; fall back to where the pupil is now.
  const behavioural = hasAssessment(result.class || classFallback);

  function begin() {
    setRows(entries);
    setComment(result.comment || "");
    setHeadRemark(result.headRemark || "");
    setAssessment(assessmentValue(result.assessment));
    setEditing(true);
  }

  async function save(e) {
    e.preventDefault();
    const subjects = rows.map((r, i) => ({ id: r.id, name: r.name, order: i }));
    const scores = Object.fromEntries(
      rows.map((r) => [r.id, { ca: r.ca ?? "", exam: r.exam ?? "" }])
    );
    const out = await act.run(() =>
      api("/api/admin/results", {
        method: "PUT",
        body: {
          uid,
          session: result.session,
          term: result.term,
          subjects,
          scores,
          comment,
          headRemark,
          ...(behavioural ? { assessment } : {}),
        },
      })
    );
    if (out) {
      setEditing(false);
      onSaved?.();
    }
  }

  const set = (i, k, v) => setRows((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  if (!editing) {
    return (
      <div>
        <ResultSheet session={result.session} term={result.term} name={name} email={email} result={result} signature={signature} passport={passport} downloadable />
        <ResultAudit result={result} />
        <div className="panel-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={begin}>Correct this result</button>
        </div>
      </div>
    );
  }

  return (
    <form className="result-sheet" onSubmit={save} noValidate>
      <h3>Correcting {result.term} term, {result.session}</h3>
      <p className="field-note">Clear all three scores of a subject to remove it from this sheet.</p>
      <div className="table-scroll">
        <table className="table score-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>CA <span className="muted">/{MAX_SCORES.ca}</span></th>
              <th>Exam <span className="muted">/{MAX_SCORES.exam}</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td>
                  <input
                    type="text"
                    className="subject-input"
                    aria-label="Subject name"
                    value={r.name}
                    onChange={(e) => set(i, "name", e.target.value)}
                  />
                </td>
                {["ca", "exam"].map((k) => (
                  <td key={k}>
                    <input
                      type="number"
                      min="0"
                      max={MAX_SCORES[k]}
                      step="0.5"
                      aria-label={`${r.name} ${k}`}
                      value={r[k] ?? ""}
                      onChange={(e) => set(i, k, e.target.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() =>
          setRows((xs) => [...xs, { id: `new${Date.now()}`, name: "", ca: "", exam: "" }])
        }
      >
        Add a subject
      </button>
      <div className="field">
        <label htmlFor={`comment-${result.session}-${result.term}`}>Class Teacher&rsquo;s Comments</label>
        <textarea
          id={`comment-${result.session}-${result.term}`}
          rows={3}
          maxLength={600}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={`head-remark-${result.session}-${result.term}`}>Head Teacher&rsquo;s remark</label>
        <textarea
          id={`head-remark-${result.session}-${result.term}`}
          rows={3}
          maxLength={600}
          value={headRemark}
          onChange={(e) => setHeadRemark(e.target.value)}
        />
      </div>
      {behavioural && (
        <AssessmentFields value={assessment} onChange={setAssessment} canHeadRemark />
      )}
      {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
      <div className="panel-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={act.busy}>
          {act.busy ? "Saving…" : "Save correction"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </form>
  );
}

function StaffClassroomsForm({ user, onSave, busy }) {
  const assigned = Array.isArray(user.classrooms)
    ? user.classrooms
    : Array.isArray(user.staff?.classrooms)
      ? user.staff.classrooms
      : user.staff?.classroom
        ? [user.staff.classroom]
        : [];
  const [selected, setSelected] = useState(assigned);

  return (
    <section className="panel">
      <h2>Classrooms</h2>
      <p className="field-note">
        Tick every class this staff member teaches. A staff member can teach several
        classes, and several staff members can teach the same class. Saving takes effect
        at once: unticked classes are locked out straight away.
      </p>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(selected);
        }}
      >
        <ClassroomPicker selected={selected} onChange={setSelected} label="Currently teaching" />
        <div className="panel-actions">
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            Save classrooms
          </button>
        </div>
      </form>
      <p className="field-note">
        Now:{" "}
        {assigned.length
          ? assigned.map((room) => classroomLabel(room, site.campuses)).join(" · ")
          : "not assigned"}
      </p>
    </section>
  );
}

function BioPanel({ user, onSave, busy }) {
  const [editing, setEditing] = useState(false);
  const bio = user.student?.bio || {};
  const fields = user.bioFields || [];

  return (
    <section className="panel">
      <h2>Bio data</h2>
      {!user.student?.bioComplete && (
        <p className="notice notice-warn">The student has not completed their bio data yet.</p>
      )}
      {editing ? (
        <form
          className="form-plain"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(Object.fromEntries(new FormData(e.currentTarget).entries()));
            setEditing(false);
          }}
        >
          {fields.map((f) => (
            <div className="field" key={f.id}>
              <label htmlFor={`bio-${f.id}`}>{f.label}</label>
              {f.type === "textarea" ? (
                <textarea id={`bio-${f.id}`} name={f.id} defaultValue={bio[f.id] || ""} />
              ) : (
                <input id={`bio-${f.id}`} name={f.id} type={f.type} defaultValue={bio[f.id] || ""} />
              )}
            </div>
          ))}
          <div className="panel-actions">
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save bio data</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <dl className="details">
            {fields.map((f) => (
              <div key={f.id} className="details-row">
                <dt>{f.label}</dt>
                <dd>{bio[f.id] || <span className="muted">—</span>}</dd>
              </div>
            ))}
            {/* answers to fields that have since been removed */}
            {Object.keys(bio)
              .filter((k) => !fields.some((f) => f.id === k))
              .map((k) => (
                <div key={k} className="details-row">
                  <dt>{k} <span className="muted">(removed field)</span></dt>
                  <dd>{bio[k]}</dd>
                </div>
              ))}
          </dl>
          <div className="panel-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(true)}>
              Edit bio data
            </button>
          </div>
        </>
      )}
    </section>
  );
}
