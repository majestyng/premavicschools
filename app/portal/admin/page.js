"use client";

// Admin dashboard: create accounts, manage people, search students, settings.

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { api } from "@/lib/firebase";
import { usePortal, PortalShell, PortalMessage, Loading, Notice, useAction } from "@/components/portal/PortalShell";
import PasswordForm from "@/components/portal/PasswordForm";
import FeesAdmin from "@/components/portal/FeesAdmin";
import PaymentsAdmin from "@/components/portal/PaymentsAdmin";
import SubjectEditor from "@/components/portal/SubjectEditor";
import RankingView from "@/components/portal/RankingView";
import SignatureEditor from "@/components/portal/SignatureEditor";
import ChildRequests from "@/components/portal/ChildRequests";
import ClassroomPicker from "@/components/portal/ClassroomPicker";
import Outstanding from "@/components/portal/Outstanding";
import ActivityLog from "@/components/portal/ActivityLog";
import SignResults from "@/components/portal/SignResults";
import { CLASSES, GRADUATED, TERMS, classroomId, classroomLabel, sessionOptions, currentSession } from "@/lib/academic";
import { site } from "@/lib/site";

const TABS = [
  { id: "people", label: "People" },
  { id: "classes", label: "Classes" },
  { id: "create", label: "Create account" },
  { id: "requests", label: "Child requests" },
  { id: "sign", label: "Sign Results" },
  { id: "outstanding", label: "Outstanding" },
  { id: "activity", label: "Activity logs" },
  { id: "fees", label: "Fees" },
  { id: "payments", label: "Payments" },
  { id: "subjects", label: "Subjects" },
  { id: "rankings", label: "Rankings" },
  { id: "settings", label: "Settings" },
  { id: "account", label: "My password" },
];

export default function AdminDashboard() {
  const { me, loading, error, refresh } = usePortal("admin");
  const [tab, setTab] = useState("people");
  const [users, setUsers] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [deleted, setDeleted] = useState("");

  // Back from deleting someone: say so once, then tidy the address bar.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const who = params.get("deleted");
    if (who) {
      setDeleted(who);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  async function loadUsers() {
    try {
      const data = await api("/api/admin/users", { method: "GET" });
      setUsers(data.users);
    } catch (err) {
      setLoadError(err.message);
    }
  }

  useEffect(() => {
    if (me?.role === "admin") loadUsers();
  }, [me?.role]);

  if (loading) return <section className="section"><div className="wrap"><Loading /></div></section>;
  if (error) return <PortalMessage kind="error">{error}</PortalMessage>;

  return (
    <PortalShell
      me={me}
      title="Administrator dashboard"
      nav={TABS.map((t) => (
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
      <Notice kind="error">{loadError}</Notice>
      {deleted && <Notice kind="success">{deleted} has been deleted.</Notice>}
      {tab === "people" && <People users={users} reload={loadUsers} />}
      {tab === "classes" && <ClassesTab />}
      {tab === "create" && <CreateAccount onCreated={loadUsers} />}
      {tab === "requests" && <ChildRequests />}
      {tab === "sign" && <SignResults />}
      {tab === "outstanding" && <Outstanding />}
      {tab === "activity" && <ActivityLog />}
      {tab === "fees" && <FeesAdmin />}
      {tab === "payments" && <PaymentsAdmin />}
      {tab === "subjects" && <SubjectEditor />}
      {tab === "rankings" && <RankingsTab />}
      {tab === "settings" && <Settings />}
      {tab === "account" && (
        <div className="panel portal-narrow">
          <PasswordForm me={me} onChanged={refresh} />
        </div>
      )}
    </PortalShell>
  );
}

// --- People -----------------------------------------------------------------

// Each "Showing" option is one group. Pupils are the children on an account
// (and any pupil who signs in themselves); parents are the accounts that only
// manage their children, so they never carry a class.
const isPupil = (u) => u.role === "student" && Boolean(u.isWard || u.hasOwnStudent);

const PEOPLE_VIEWS = [
  { id: "current", label: "Students (current)", noun: ["current student", "current students"], match: (u) => isPupil(u) && u.class !== GRADUATED },
  { id: "students", label: "Students (overall)", noun: ["student", "students"], match: isPupil },
  { id: "parents", label: "Parents", noun: ["parent", "parents"], match: (u) => u.role === "student" && !isPupil(u) },
  { id: "staff", label: "Staff", noun: ["staff member", "staff members"], match: (u) => u.role === "staff" },
  { id: "admin", label: "Administrators", noun: ["administrator", "administrators"], match: (u) => u.role === "admin" },
];

function People({ users, reload }) {
  const [q, setQ] = useState("");
  const [view, setView] = useState("current");
  const shown = PEOPLE_VIEWS.find((v) => v.id === view) || PEOPLE_VIEWS[0];
  const rows = useMemo(() => {
    if (!users) return [];
    const needle = q.trim().toLowerCase();
    return users
      .filter(shown.match)
      .filter(
        (u) =>
          !needle ||
          (u.name || "").toLowerCase().includes(needle) ||
          (u.email || "").toLowerCase().includes(needle)
      )
      .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, q, view]);

  if (!users) return <Loading what="Loading people" />;

  const showClass = view === "current" || view === "students";

  return (
    <>
      <div className="portal-filters">
        <div className="field">
          <label htmlFor="search">Search by name or email</label>
          <input
            id="search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. Ada, or ada@example.com"
          />
        </div>
        <div className="field">
          <label htmlFor="role">Showing</label>
          <select id="role" value={view} onChange={(e) => setView(e.target.value)}>
            {PEOPLE_VIEWS.map((v) => (
              <option key={v.id} value={v.id}>{v.label}</option>
            ))}
          </select>
        </div>
      </div>

      <p className="portal-count">
        {rows.length} {rows.length === 1 ? shown.noun[0] : shown.noun[1]}
      </p>

      <p className="portal-back">
        <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>Refresh</button>
      </p>

      {rows.length === 0 ? (
        <Notice>No matching accounts.</Notice>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                {showClass && <><th>Class</th><th>Campus</th></>}
                {view === "staff" && <th>Classrooms</th>}
                <th>Status</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.uid}>
                  <td>{u.name || <span className="muted">Not set</span>}</td>
                  <td className="cell-email">{u.email}</td>
                  {showClass && (
                    <>
                      <td>{u.class || <span className="muted">—</span>}</td>
                      <td>{site.campuses.find((c) => c.id === u.campus)?.state || u.campus}</td>
                    </>
                  )}
                  {view === "staff" && (
                    <td>
                      {(u.classrooms?.length ? u.classrooms : u.classroom ? [u.classroom] : []).length ? (
                        (u.classrooms?.length ? u.classrooms : [u.classroom]).map((room) => (
                          <span key={room} style={{ display: "block" }}>
                            {classroomLabel(room, site.campuses)}
                          </span>
                        ))
                      ) : (
                        <span className="muted">Not assigned</span>
                      )}
                    </td>
                  )}
                  <td>
                    {u.disabled ? (
                      <span className="pill pill-off">Disabled</span>
                    ) : u.class === GRADUATED ? (
                      <span className="pill pill-on">Graduated</span>
                    ) : u.isWard ? (
                      <span className="pill pill-wait">Child on account</span>
                    ) : view === "parents" ? (
                      <span className="pill pill-on">Parent</span>
                    ) : u.role === "student" && !u.bioComplete ? (
                      <span className="pill pill-wait">Bio data pending</span>
                    ) : (
                      <span className="pill pill-on">Active</span>
                    )}
                  </td>
                  <td>
                    <Link className="btn btn-outline btn-sm" href={`/portal/admin/user/${u.uid}`}>
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// --- Classes ----------------------------------------------------------------

function ClassesTab() {
  const teachable = CLASSES.filter((c) => c !== GRADUATED);
  const [campus, setCampus] = useState(site.campuses[0].id);
  const [cls, setCls] = useState(teachable[0]);
  const [session, setSession] = useState(currentSession());
  const [data, setData] = useState(null);
  const act = useAction();

  const classroom = classroomId(cls, campus);
  const sessions = sessionOptions(2026);

  useEffect(() => {
    setData(null);
    act.setError("");
    api(`/api/admin/classes?classroom=${encodeURIComponent(classroom)}&session=${encodeURIComponent(session)}`, {
      method: "GET",
    })
      .then((d) => setData(d))
      .catch((e) => act.setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classroom, session]);

  return (
    <>
      <Notice kind="error">{act.error}</Notice>

      <div className="portal-filters" style={{ marginBottom: "1.5rem" }}>
        <div className="field">
          <label htmlFor="class-campus">Campus</label>
          <select id="class-campus" value={campus} onChange={(e) => setCampus(e.target.value)}>
            {site.campuses.map((c) => (
              <option key={c.id} value={c.id}>{c.name} · {c.state}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="class-name">Class</label>
          <select id="class-name" value={cls} onChange={(e) => setCls(e.target.value)}>
            {teachable.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="class-session">Session</label>
          <select id="class-session" value={session} onChange={(e) => setSession(e.target.value)}>
            {sessions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {!data ? (
        <Loading what="Loading class" />
      ) : (
        <>
          <p className="field-note">
            Pupils in <strong>{classroomLabel(classroom, site.campuses)}</strong> for the{" "}
            <strong>{data.session}</strong> session. Selecting a pupil opens their page, where
            you can correct results, edit bio data, change class or campus, and more.
          </p>
          <p className="field-note">
            Teachers of this class:{" "}
            {data.staff.length ? (
              data.staff.map((s, i) => (
                <span key={s.uid}>
                  {i > 0 && " · "}
                  <Link href={`/portal/admin/user/${s.uid}`}>{s.name || s.email}</Link>
                </span>
              ))
            ) : (
              <span className="muted">no staff assigned yet</span>
            )}
          </p>

          <p className="portal-count">
            {data.students.length} {data.students.length === 1 ? "pupil" : "pupils"}
          </p>

          {data.students.length === 0 ? (
            <Notice>No pupils are in this class for this session yet.</Notice>
          ) : (
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((s) => (
                    <tr key={s.uid}>
                      <td>
                        <Link href={`/portal/admin/user/${s.uid}`}>{s.name || <span className="muted">Not set</span>}</Link>
                      </td>
                      <td className="cell-email">
                        {s.email}
                        {s.isWard && <span className="muted"> · parent account</span>}
                      </td>
                      <td>
                        {s.disabled ? (
                          <span className="pill pill-off">Disabled</span>
                        ) : s.isWard ? (
                          <span className="pill pill-wait">Child on account</span>
                        ) : !s.bioComplete ? (
                          <span className="pill pill-wait">Bio data pending</span>
                        ) : (
                          <span className="pill pill-on">Active</span>
                        )}
                      </td>
                      <td>
                        <Link className="btn btn-outline btn-sm" href={`/portal/admin/user/${s.uid}`}>
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}

// --- Create account ---------------------------------------------------------

function CreateAccount({ onCreated }) {
  const [role, setRole] = useState("student");
  const [created, setCreated] = useState(null);
  const [classrooms, setClassrooms] = useState([]);
  const { busy, error, run } = useAction();

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form).entries());
    setCreated(null);

    const body =
      role === "student"
        ? { role, email: f.email }
        : {
            role,
            email: f.email,
            name: f.name,
            classrooms,
          };

    const out = await run(() => api("/api/admin/users", { body }));
    if (out) {
      setCreated(out);
      form.reset();
      setClassrooms([]);
      onCreated?.();
    }
  }

  return (
    <div className="split">
      <form className="form" onSubmit={onSubmit} noValidate>
        <h2>Create an account</h2>
        <p className="field-note">
          The portal has no sign-up. You create the account, then pass the email and
          generated password to the user. They can change the password themselves.
        </p>

        <div className="field">
          <label htmlFor="new-role">Account type</label>
          <select id="new-role" name="role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="student">Parent account</option>
            <option value="staff">Staff</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="new-email">Email address</label>
          <input id="new-email" name="email" type="email" required autoComplete="off" />
        </div>

        {role === "staff" ? (
          <>
            <div className="field">
              <label htmlFor="new-name">Full name</label>
              <input id="new-name" name="name" type="text" required />
            </div>
            <ClassroomPicker
              selected={classrooms}
              onChange={setClassrooms}
              label="Classrooms"
              hint="tick one or more — can be set later"
            />
          </>
        ) : (
          <p className="field-note">
            The parent adds each child from their own dashboard, with the child&rsquo;s bio
            data, class and campus. Staff or an admin then approve the child before they are
            placed in a class.
          </p>
        )}

        {error && <p className="form-status" data-state="error" role="alert">{error}</p>}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>

      <div>
        {created && (
          <div className="credential-card">
            <h3>Account created</h3>
            <p>Give these details to the user. The password is shown only once.</p>
            <dl>
              <dt>Email</dt>
              <dd>{created.email}</dd>
              <dt>Password</dt>
              <dd><code className="credential">{created.password}</code></dd>
            </dl>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() =>
                navigator.clipboard?.writeText(
                  `Premavic Schools portal\nSign in: ${location.origin}/portal\nEmail: ${created.email}\nPassword: ${created.password}`
                )
              }
            >
              Copy sign-in details
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Rankings ---------------------------------------------------------------

function RankingsTab() {
  const teachable = CLASSES.filter((c) => c !== GRADUATED);
  const [classroom, setClassroom] = useState(classroomId(teachable[0], site.campuses[0].id));
  const [term, setTerm] = useState(TERMS[0].id);

  return (
    <>
      <div className="form-row portal-termpick">
        <div className="field">
          <label htmlFor="rank-class">Classroom</label>
          <select id="rank-class" value={classroom} onChange={(e) => setClassroom(e.target.value)}>
            {site.campuses.map((c) =>
              teachable.map((cls) => (
                <option key={`${cls}-${c.id}`} value={classroomId(cls, c.id)}>{cls} — {c.state}</option>
              ))
            )}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rank-term">Term</label>
          <select id="rank-term" value={term} onChange={(e) => setTerm(e.target.value)}>
            {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
      </div>
      <RankingView classroom={classroom} term={term} />
    </>
  );
}

// --- Settings ---------------------------------------------------------------

function Settings() {
  const [data, setData] = useState(null);
  const [fields, setFields] = useState([]);
  const price = useAction();
  const bio = useAction();
  const sig = useAction();

  useEffect(() => {
    api("/api/admin/settings", { method: "GET" })
      .then((d) => {
        setData(d);
        setFields(d.bioFields.filter((f) => !f.fixed));
      })
      .catch((e) => price.setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!data) return <Loading what="Loading settings" />;

  async function saveSignature(headSignature) {
    const out = await sig.run(
      () => api("/api/admin/settings", { method: "PATCH", body: { headSignature } }),
      headSignature ? "Signature saved. It will print on every result." : "Signature removed."
    );
    if (out) setData((d) => ({ ...d, headSignature: out.headSignature }));
  }

  async function savePrice(e) {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get("pinPrice");
    const out = await price.run(
      () => api("/api/admin/settings", { method: "PATCH", body: { pinPrice: value } }),
      "Result-checker price updated."
    );
    if (out) setData((d) => ({ ...d, pinPrice: out.pinPrice }));
  }

  async function saveFields(e) {
    e.preventDefault();
    const out = await bio.run(
      () =>
        api("/api/admin/settings", {
          method: "PATCH",
          body: { bioFields: fields.map((f) => ({ id: f.id, label: f.label, type: f.type, required: f.required })) },
        }),
      "Bio-data fields saved."
    );
    if (out) setFields(out.bioFields.filter((f) => !f.fixed));
  }

  return (
    <div className="split">
      <form className="form" onSubmit={savePrice} noValidate>
        <h2>Result-checker PIN</h2>
        <p className="field-note">
          A PIN is valid for one session only. When a new session begins, students buy
          a new one. You can change the price at any time; it applies to purchases from
          then on.
        </p>
        <div className="field">
          <label htmlFor="pinPrice">Price in naira</label>
          <input
            id="pinPrice"
            name="pinPrice"
            type="number"
            min="1"
            step="1"
            defaultValue={data.pinPrice}
            required
          />
        </div>
        {price.error && <p className="form-status" data-state="error" role="alert">{price.error}</p>}
        {price.message && <p className="form-status" data-state="success" role="status">{price.message}</p>}
        <button type="submit" className="btn btn-primary" disabled={price.busy}>
          {price.busy ? "Saving…" : "Save price"}
        </button>
      </form>

      <form className="form" onSubmit={saveFields} noValidate>
        <h2>Bio-data fields</h2>
        <p className="field-note">
          What a student fills in on first sign-in. Full name is always asked for and
          cannot be removed. Removing a field hides it; answers already given are kept.
        </p>

        {fields.map((f, i) => (
          <div className="bio-field-row" key={f.id || i}>
            <div className="field">
              <label htmlFor={`label-${i}`}>Label</label>
              <input
                id={`label-${i}`}
                type="text"
                value={f.label}
                onChange={(e) =>
                  setFields((xs) => xs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))
                }
                required
              />
            </div>
            <div className="field">
              <label htmlFor={`type-${i}`}>Type</label>
              <select
                id={`type-${i}`}
                value={f.type}
                onChange={(e) =>
                  setFields((xs) => xs.map((x, j) => (j === i ? { ...x, type: e.target.value } : x)))
                }
              >
                {data.bioTypes.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={!!f.required}
                onChange={(e) =>
                  setFields((xs) => xs.map((x, j) => (j === i ? { ...x, required: e.target.checked } : x)))
                }
              />
              Required
            </label>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setFields((xs) => xs.filter((_, j) => j !== i))}
            >
              Remove
            </button>
          </div>
        ))}

        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setFields((xs) => [...xs, { label: "", type: "text", required: false }])}
        >
          Add a field
        </button>

        {bio.error && <p className="form-status" data-state="error" role="alert">{bio.error}</p>}
        {bio.message && <p className="form-status" data-state="success" role="status">{bio.message}</p>}
        <button type="submit" className="btn btn-primary" disabled={bio.busy}>
          {bio.busy ? "Saving…" : "Save fields"}
        </button>
      </form>

      <section className="form">
        <h2>Head Teacher&rsquo;s signature</h2>
        <p className="field-note">
          Printed on every result, whether a pupil downloads it or prints it. Draw the signature
          or upload an image of it.
        </p>
        {sig.error && <p className="form-status" data-state="error" role="alert">{sig.error}</p>}
        {sig.message && <p className="form-status" data-state="success" role="status">{sig.message}</p>}
        <SignatureEditor
          current={data.headSignature}
          busy={sig.busy}
          onSave={saveSignature}
          onRemove={() => saveSignature(null)}
        />
      </section>
    </div>
  );
}
