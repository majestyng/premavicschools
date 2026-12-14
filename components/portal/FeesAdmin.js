"use client";

// Administrator: school fees and other fees. Set any price, name any other
// fee, see who has paid and who has not, and remind parents who owe money.

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";
import { CLASSES, GRADUATED, assignableSessions } from "@/lib/academic";
import { site } from "@/lib/site";

const teachable = CLASSES.filter((c) => c !== GRADUATED);
const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;

export default function FeesAdmin() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("items"); // items | paid | defaulters
  const [selected, setSelected] = useState(null);
  const [sent, setSent] = useState("");
  const act = useAction();

  async function load() {
    try {
      setReport(await api("/api/admin/fees", { method: "GET" }));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  if (error) return <Notice kind="error">{error}</Notice>;
  if (!report) return <Loading what="Loading fees" />;

  const item = report.items.find((i) => i.id === selected) || null;

  async function remind(uids) {
    setSent("");
    const out = await act.run(() =>
      api("/api/admin/fees/remind", { method: "POST", body: uids ? { uids } : {} })
    );
    if (out) setSent(`Reminder sent to ${out.sent} ${out.sent === 1 ? "parent" : "parents"}. It shows on their portal.`);
  }

  return (
    <>
      <FeeForm onSaved={load} />

      <div className="gallery-toggle" role="group" aria-label="Fee views" style={{ marginTop: "2rem" }}>
        <button type="button" className="gallery-chip" aria-selected={view === "items"} onClick={() => setView("items")}>
          Fees and payments
        </button>
        <button type="button" className="gallery-chip" aria-selected={view === "defaulters"} onClick={() => setView("defaulters")}>
          Defaulters <span>{report.defaulters.length}</span>
        </button>
      </div>

      {view === "items" && (
        <section className="panel">
          {report.items.length === 0 ? (
            <Notice>No fees yet. Add school fees or another fee above.</Notice>
          ) : (
            <>
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Fee</th>
                      <th>Kind</th>
                      <th>Class</th>
                      <th>Campus</th>
                      <th>Session</th>
                      <th>Amount</th>
                      <th>Paid</th>
                      <th>Unpaid</th>
                      <th><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.items.map((i) => (
                      <FeeRow key={i.id} item={i} onChanged={load} onOpen={() => setSelected(i.id)} />
                    ))}
                  </tbody>
                </table>
              </div>

              {item && (
                <div className="event-day-panel" style={{ textAlign: "left", margin: "1.5rem 0 0" }}>
                  <h3>{item.name} · {item.session}</h3>
                  <div className="split">
                    <div>
                      <h4>Paid ({item.paid.length})</h4>
                      {item.paid.length ? (
                        <ul className="plain-list">{item.paid.map((p) => <li key={p.uid}>{p.name}</li>)}</ul>
                      ) : <p className="muted">Nobody has paid yet.</p>}
                    </div>
                    <div>
                      <h4>Not paid ({item.unpaid.length})</h4>
                      {item.unpaid.length ? (
                        <ul className="plain-list">{item.unpaid.map((p) => <li key={p.uid}>{p.name}</li>)}</ul>
                      ) : <p className="muted">Everyone has paid.</p>}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {view === "defaulters" && (
        <section className="panel">
          <h2>Parents with outstanding payments</h2>
          <p className="field-note">
            Send a reminder to one parent or to everyone here. Reminders appear on the
            parent&rsquo;s portal. Results stay locked until the bills are paid.
          </p>
          {report.defaulters.length === 0 ? (
            <Notice kind="success">Nobody has an outstanding payment.</Notice>
          ) : (
            <>
              <div className="panel-actions">
                <button type="button" className="btn btn-primary btn-sm" disabled={act.busy} onClick={() => remind(null)}>
                  {act.busy ? "Sending…" : `Remind all ${report.defaulters.length}`}
                </button>
              </div>
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Parent / pupil</th>
                      <th>Owes</th>
                      <th>For</th>
                      <th><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.defaulters.map((d) => (
                      <tr key={d.uid}>
                        <td>{d.name || <span className="muted">Not set</span>}<div className="cell-email">{d.email}</div></td>
                        <td><strong>{naira(d.owed)}</strong></td>
                        <td>{d.unpaid.join(", ")}</td>
                        <td>
                          <button type="button" className="btn btn-outline btn-sm" disabled={act.busy} onClick={() => remind([d.uid])}>
                            Remind
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {act.error && <Notice kind="error">{act.error}</Notice>}
          {sent && <p className="form-status" data-state="success" role="status">{sent}</p>}
        </section>
      )}
    </>
  );
}

function FeeRow({ item, onChanged, onOpen }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(item.amount);
  const act = useAction();

  async function saveAmount(e) {
    e.preventDefault();
    const out = await act.run(() => api(`/api/admin/fees/${item.id}`, { method: "PATCH", body: { amount } }));
    if (out) {
      setEditing(false);
      onChanged();
    }
  }

  async function remove() {
    if (!confirm(`Remove "${item.name}"?`)) return;
    const out = await act.run(() => api(`/api/admin/fees/${item.id}`, { method: "DELETE" }));
    if (out) onChanged();
  }

  return (
    <tr>
      <td>{item.name}</td>
      <td>{item.kind === "school" ? "School fees" : "Other"}</td>
      <td>{item.class}</td>
      <td>{item.campus === "all" ? "All campuses" : site.campuses.find((c) => c.id === item.campus)?.state}</td>
      <td>{item.session}</td>
      <td>
        {editing ? (
          <form className="inline-form" onSubmit={saveAmount}>
            <input
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-label={`New amount for ${item.name}`}
              style={{ width: "8rem" }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={act.busy}>Save</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>
          </form>
        ) : (
          naira(item.amount)
        )}
        {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
      </td>
      <td>{item.paid.length}</td>
      <td>{item.unpaid.length}</td>
      <td>
        <div className="panel-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={onOpen}>View</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(true)}>Change price</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={remove} disabled={act.busy}>Remove</button>
        </div>
      </td>
    </tr>
  );
}

function FeeForm({ onSaved }) {
  const [kind, setKind] = useState("school");
  const [cls, setCls] = useState("All classes");
  const sessions = assignableSessions();
  const act = useAction();

  const classes = useMemo(() => ["All classes", ...teachable], []);

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form).entries());
    const out = await act.run(() =>
      api("/api/admin/fees", {
        method: "POST",
        body: {
          kind,
          name: kind === "school" ? (f.name || "School fees") : f.name,
          amount: f.amount,
          class: cls,
          campus: f.campus,
          session: f.session,
        },
      }),
      "Fee saved."
    );
    if (out) {
      form.reset();
      setKind("school");
      setCls("All classes");
      onSaved();
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <h2>Add a fee</h2>
      <p className="field-note">
        School fees can be set per class, or for all classes. Other fees can be named anything
        (uniform, swimming, a trip). Parents pay them on their portal.
      </p>

      <div className="form-row">
        <div className="field">
          <label htmlFor="fee-kind">Type</label>
          <select id="fee-kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="school">School fees</option>
            <option value="other">Other fee</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="fee-name">Name {kind === "school" && <span className="hint">(blank = School fees)</span>}</label>
          <input id="fee-name" name="name" type="text" placeholder={kind === "school" ? "School fees" : "e.g. Uniform, swimming"} maxLength={80} />
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="fee-amount">Amount in naira</label>
          <input id="fee-amount" name="amount" type="number" min="1" step="1" required />
        </div>
        <div className="field">
          <label htmlFor="fee-session">Session</label>
          <select id="fee-session" name="session" defaultValue={sessions[0]}>
            {sessions.map((s, i) => <option key={s} value={s}>{s}{i === 0 ? " (current)" : " (next)"}</option>)}
          </select>
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="fee-class">Class</label>
          <select id="fee-class" value={cls} onChange={(e) => setCls(e.target.value)}>
            {classes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fee-campus">Campus</label>
          <select id="fee-campus" name="campus" defaultValue="all">
            <option value="all">All campuses</option>
            {site.campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
      {act.message && <p className="form-status" data-state="success" role="status">{act.message}</p>}
      <button type="submit" className="btn btn-primary" disabled={act.busy}>
        {act.busy ? "Saving…" : "Add fee"}
      </button>
    </form>
  );
}
