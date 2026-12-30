"use client";

// Administrator: school fees and other fees, set for each term. Set any price,
// name any other fee, reapply last term's fees to the next term, see who has
// paid and who has not, and remind parents who owe money.

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";
import {
  CLASSES,
  GRADUATED,
  TERMS,
  assignableSessions,
  currentSession,
  sessionOptions,
} from "@/lib/academic";
import { site } from "@/lib/site";

const teachable = CLASSES.filter((c) => c !== GRADUATED);
const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const termLabel = (id) => TERMS.find((t) => t.id === id)?.label || id;

export default function FeesAdmin() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("items"); // items | defaulters
  const [session, setSession] = useState(currentSession());
  const [term, setTerm] = useState(TERMS[0].id);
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

  const sessions = sessionOptions(2026);

  const shown = useMemo(
    () =>
      report
        ? report.items.filter(
            (i) => i.session === session && (i.scope === "session" || i.term === term)
          )
        : [],
    [report, session, term]
  );

  if (error) return <Notice kind="error">{error}</Notice>;
  if (!report) return <Loading what="Loading fees" />;

  const item = shown.find((i) => i.id === selected) || null;

  async function remind(uids) {
    setSent("");
    const out = await act.run(() =>
      api("/api/admin/fees/remind", { method: "POST", body: uids ? { uids } : {} })
    );
    if (out) setSent(`Reminder sent to ${out.sent} ${out.sent === 1 ? "parent" : "parents"}. It shows on their portal.`);
  }

  return (
    <>
      <div className="form-row portal-termpick">
        <div className="field">
          <label htmlFor="fees-session">Session</label>
          <select id="fees-session" value={session} onChange={(e) => { setSession(e.target.value); setSelected(null); }}>
            {sessions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fees-term">Term</label>
          <select id="fees-term" value={term} onChange={(e) => { setTerm(e.target.value); setSelected(null); }}>
            {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
      </div>

      <ReapplyFees sessions={sessions} onDone={load} />

      <ScheduleLoader onDone={load} />

      <FeeForm key={`${session}-${term}`} session={session} term={term} onSaved={load} />

      <div className="gallery-toggle" role="group" aria-label="Fee views" style={{ marginTop: "2rem" }}>
        <button type="button" className="gallery-chip" aria-selected={view === "items"} onClick={() => setView("items")}>
          Fees for {termLabel(term)}, {session}
        </button>
        <button type="button" className="gallery-chip" aria-selected={view === "defaulters"} onClick={() => setView("defaulters")}>
          Defaulters <span>{report.defaulters.length}</span>
        </button>
      </div>

      {view === "items" && (
        <section className="panel">
          {shown.length === 0 ? (
            <Notice>No fees for {termLabel(term)}, {session} yet. Add them above, or reapply them from another term.</Notice>
          ) : (
            <>
              {shown.some((i) => i.scope === "session") && (
                <p className="field-note">
                  Fees marked <strong>Once per session</strong> (the PTA levy) are charged once
                  for the whole session rather than per term, so they are listed with every term
                  and count towards each of them. Everything else here belongs to{" "}
                  {termLabel(term)} only.
                </p>
              )}
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Fee</th>
                      <th>Kind</th>
                      <th>Class</th>
                      <th>Campus</th>
                      <th>Amount</th>
                      <th>Paid</th>
                      <th>Unpaid</th>
                      <th><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((i) => (
                      <FeeRow key={i.id} item={i} onChanged={load} onOpen={() => setSelected(i.id)} />
                    ))}
                  </tbody>
                </table>
              </div>

              {item && (
                <div className="event-day-panel" style={{ textAlign: "left", margin: "1.5rem 0 0" }}>
                  <h3>{item.name} · {item.scope === "session" ? "Whole session" : termLabel(item.term)}, {item.session}</h3>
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
            parent&rsquo;s portal. A term&rsquo;s result stays locked until that term&rsquo;s
            compulsory bills are paid in full; optional bills never lock a result.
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

function ReapplyFees({ sessions, onDone }) {
  const [fromSession, setFromSession] = useState(currentSession());
  const [fromTerm, setFromTerm] = useState("1st");
  const [toSession, setToSession] = useState(currentSession());
  const [toTerm, setToTerm] = useState("2nd");
  const [result, setResult] = useState("");
  const act = useAction();
  const targets = assignableSessions();

  async function reapply(e) {
    e.preventDefault();
    setResult("");
    const out = await act.run(() =>
      api("/api/admin/fees/copy", {
        method: "POST",
        body: { fromSession, fromTerm, toSession, toTerm },
      })
    );
    if (out) {
      setResult(
        `${out.copied} ${out.copied === 1 ? "fee" : "fees"} copied to ${termLabel(toTerm)}, ${toSession}.` +
          (out.skipped ? ` ${out.skipped} already on that term, so left as they were.` : "") +
          " Now edit any prices that have changed."
      );
      onDone();
    }
  }

  return (
    <form className="form" onSubmit={reapply} noValidate>
      <h2>Reapply fees to another term</h2>
      <p className="field-note">
        Copy every fee from one term to another, with the same names and prices. For example,
        reapply 1st term to 2nd term, or 1st or 2nd term to 3rd term. Then change any prices
        that have gone up.
      </p>
      <div className="form-row">
        <div className="field">
          <label htmlFor="from-session">From session</label>
          <select id="from-session" value={fromSession} onChange={(e) => setFromSession(e.target.value)}>
            {sessions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="from-term">From term</label>
          <select id="from-term" value={fromTerm} onChange={(e) => setFromTerm(e.target.value)}>
            {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="to-session">To session</label>
          <select id="to-session" value={toSession} onChange={(e) => setToSession(e.target.value)}>
            {targets.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="to-term">To term</label>
          <select id="to-term" value={toTerm} onChange={(e) => setToTerm(e.target.value)}>
            {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
      </div>
      {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
      {result && <p className="form-status" data-state="success" role="status">{result}</p>}
      <button type="submit" className="btn btn-primary" disabled={act.busy}>
        {act.busy ? "Copying…" : "Reapply fees"}
      </button>
    </form>
  );
}

// One click brings the session's fees up to the school's published price list:
// every class at both campuses, with the optional fees marked. A fee that
// already matches is left alone, so pressing it again changes nothing; one
// that differs — a price, or the wrong charge (per term vs per session) — is
// corrected where it stands.
function ScheduleLoader({ onDone }) {
  const [result, setResult] = useState("");
  const act = useAction();

  async function loadFees() {
    const again = result ? " Anything already set is left alone." : "";
    if (
      !confirm(
        "Set every fee for 2nd term, 2026/2027 — both campuses, every class — to the school's published prices?" +
          again
      )
    ) {
      return;
    }
    setResult("");
    const out = await act.run(() => api("/api/admin/fees/schedule", { method: "POST" }));
    if (out) {
      setResult(
        `${out.created} ${out.created === 1 ? "fee" : "fees"} added for ${out.label}` +
          (out.updated ? `, ${out.updated} corrected to the price list` : "") +
          (out.skipped ? `, ${out.skipped} already matching` : "") +
          ". Any price you change by hand stays until the price list is pressed again."
      );
      onDone();
    }
  }

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        loadFees();
      }}
      noValidate
    >
      <h2>Load the fee price list</h2>
      <p className="field-note">
        Sets every fee for 2nd term, 2026/2027 at both campuses — school fees, exam, afternoon
        lesson, career day, chess, PTA and the school bus (marked optional) — to the
        school&rsquo;s published prices. Fees that already match are left alone; one with a
        different price, or charged for the wrong period (per term vs once per session), is
        corrected where it stands, so it is safe to press again. Session-wide fees — the PTA
        levy — then show under every term of the session; everything else belongs to 2nd term
        only.
      </p>
      {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
      {result && <p className="form-status" data-state="success" role="status">{result}</p>}
      <button type="submit" className="btn btn-primary" disabled={act.busy}>
        {act.busy ? "Adding fees…" : "Load 2nd term, 2026/2027 fees"}
      </button>
    </form>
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
      <td>
        {item.name}
        {item.optional && <span className="fee-tag">Optional</span>}
      </td>
      <td>
        {item.kind === "school" ? "School fees" : "Other"}
        <div className="cell-email">
          {item.scope === "session" ? "Once per session" : termLabel(item.term)}
          {item.optional ? " · does not lock" : ""}
        </div>
      </td>
      <td>{item.class}</td>
      <td>{item.campus === "all" ? "All campuses" : site.campuses.find((c) => c.id === item.campus)?.state}</td>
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

function FeeForm({ session, term, onSaved }) {
  const [kind, setKind] = useState("school");
  const [cls, setCls] = useState("All classes");
  const [scope, setScope] = useState("term");
  const [optional, setOptional] = useState("compulsory");
  const act = useAction();

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form).entries());
    const out = await act.run(
      () =>
        api("/api/admin/fees", {
          method: "POST",
          body: {
            kind,
            name: kind === "school" ? (f.name || "School fees") : f.name,
            amount: f.amount,
            class: cls,
            campus: f.campus,
            session,
            term,
            scope,
            optional: optional === "optional",
          },
        }),
      "Fee saved."
    );
    if (out) {
      form.reset();
      setKind("school");
      setCls("All classes");
      setScope("term");
      setOptional("compulsory");
      onSaved();
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <h2>
        Add a fee for {scope === "session" ? `the whole ${session} session` : `${termLabel(term)}, ${session}`}
      </h2>
      <p className="field-note">
        School fees can be set per class, or for all classes. Other fees can be named anything
        (uniform, swimming, a trip). Parents pay them on their portal. An optional fee never
        blocks a parent from checking a result.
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
          <label htmlFor="fee-scope">Charged</label>
          <select id="fee-scope" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="term">Every term</option>
            <option value="session">Once for the whole session</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="fee-optional">Results</label>
          <select id="fee-optional" value={optional} onChange={(e) => setOptional(e.target.value)}>
            <option value="compulsory">Compulsory — unpaid locks the result</option>
            <option value="optional">Optional — never locks the result</option>
          </select>
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="fee-amount">Amount in naira</label>
          <input id="fee-amount" name="amount" type="number" min="1" step="1" required />
        </div>
        <div className="field">
          <label htmlFor="fee-class">Class</label>
          <select id="fee-class" value={cls} onChange={(e) => setCls(e.target.value)}>
            {["All classes", ...teachable].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="fee-campus">Campus</label>
        <select id="fee-campus" name="campus" defaultValue="all">
          <option value="all">All campuses</option>
          {site.campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
      {act.message && <p className="form-status" data-state="success" role="status">{act.message}</p>}
      <button type="submit" className="btn btn-primary" disabled={act.busy}>
        {act.busy ? "Saving…" : "Add fee"}
      </button>
    </form>
  );
}
