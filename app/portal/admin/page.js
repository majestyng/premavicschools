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
import { CLASSES, GRADUATED, TERMS, classroomId, classroomLabel, assignableSessions } from "@/lib/academic";
import { site } from "@/lib/site";

const TABS = [
  { id: "people", label: "People" },
  { id: "create", label: "Create account" },
  { id: "requests", label: "Child requests" },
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
      {tab === "create" && <CreateAccount onCreated={loadUsers} />}
      {tab === "requests" && <ChildRequests />}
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

function People({ users, reload }) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("student");

  const rows = useMemo(() => {
    if (!users) return [];
    const needle = q.trim().toLowerCase();
    return users
      .filter((u) => u.role === role)
      .filter(
        (u) =>
          !needle ||
          (u.name || "").toLowerCase().includes(needle) ||
          (u.email || "").toLowerCase().includes(needle)
      )
      .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
  }, [users, q, role]);

  if (!users) return <Loading what="Loading people" />;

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
          <select id="role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="student">Students</option>
            <option value="staff">Staff</option>
            <option value="admin">Administrators</option>
          </select>
        </div>
      </div>

      <p className="portal-count">{rows.length} {rows.length === 1 ? "account" : "accounts"}</p>

      {rows.length === 0 ? (
        <Notice>No matching accounts.</Notice>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                {role === "student" && <><th>Class</th><th>Campus</th></>}
                {role === "staff" && <th>Classroom</th>}
                <th>Status</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.uid}>
                  <td>{u.name || <span className="muted">Not set</span>}</td>
                  <td className="cell-email">{u.email}</td>
                  {role === "student" && (
                    <>
                      <td>{u.class || <span className="muted">—</span>}</td>
                      <td>{site.campuses.find((c) => c.id === u.campus)?.state || u.campus}</td>
                    </>
                  )}
                  {role === "staff" && (
                    <td>
                      {u.classroom
                        ? classroomLabel(u.classroom, site.campuses)
                        : <span className="muted">Not assigned</span>}
                    </td>
                  )}
                  <td>
                    {u.isWard ? (
                      <span className="pill pill-wait">Child on account</span>
                    ) : u.disabled ? (
                      <span className="pill pill-off">Disabled</span>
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
      <p className="portal-back">
        <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>Refresh</button>
      </p>
    </>
  );
}

// --- Create account ---------------------------------------------------------

function CreateAccount({ onCreated }) {
  const [role, setRole] = useState("student");
  const [created, setCreated] = useState(null);
  const { busy, error, run } = useAction();

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form).entries());
    setCreated(null);

    const body =
      role === "student"
        ? { role, email: f.email, campus: f.campus, class: f.class, classSession: f.classSession }
        : {
            role,
            email: f.email,
            name: f.name,
            classroom: f.classroom || null,
          };

    const out = await run(() => api("/api/admin/users", { body }));
    if (out) {
      setCreated(out);
      form.reset();
      onCreated?.();
    }
  }

  const teachable = CLASSES.filter((c) => c !== GRADUATED);
  const sessions = assignableSessions();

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
            <option value="student">Student / parent</option>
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
            <div className="field">
              <label htmlFor="new-classroom">Classroom <span className="hint">(can be set later)</span></label>
              <select id="new-classroom" name="classroom" defaultValue="">
                <option value="">Not assigned yet</option>
                {site.campuses.map((c) =>
                  teachable.map((cls) => (
                    <option key={`${cls}-${c.id}`} value={classroomId(cls, c.id)}>
                      {cls} — {c.state}
                    </option>
                  ))
                )}
              </select>
            </div>
          </>
        ) : (
          <>
            <div className="field">
              <label htmlFor="new-campus">Campus</label>
              <select id="new-campus" name="campus" required defaultValue={site.campuses[0].id}>
                {site.campuses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} — {c.state}</option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="new-class">Class</label>
                <select id="new-class" name="class" required defaultValue="KG 1">
                  {teachable.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="new-class-session">For session</label>
                <select id="new-class-session" name="classSession" defaultValue={sessions[0]}>
                  {sessions.map((s, i) => (
                    <option key={s} value={s}>{s}{i === 0 ? " (current)" : " (next)"}</option>
                  ))}
                </select>
              </div>
            </div>
            <span className="field-note">
              The class moves up by itself each 1 September, and you can change it at any
              time. Enrolling in August for the coming year? Choose the next session, so the
              pupil isn&rsquo;t promoted a second time on 1 September.
            </span>
            <p className="field-note">
              The student fills in their bio data (full name, date of birth and so on)
              the first time they sign in.
            </p>
          </>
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
