"use client";

// Administrator: school fees and other fees. Choose the session, then a term —
// or the whole session — and the tab lists one row per fee: delete it, or edit
// it class by class: campus first, then the class and the price set for it
// there. Add a new fee, or reapply last term's fees to the next one.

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
// The server keeps these in lib/server/fees, which a client file cannot import.
const ALL_CLASSES = "All classes";
const ALL_CAMPUSES = "all";
const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const termLabel = (id) => TERMS.find((t) => t.id === id)?.label || id;
// The Term picker's last option: fees charged once for the whole session
// (the PTA levy) rather than per term.
const WHOLE_SESSION = "session";

export default function FeesAdmin() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [session, setSession] = useState(currentSession());
  const [term, setTerm] = useState(TERMS[0].id);
  const [open, setOpen] = useState(null); // the fee whose prices are being edited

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

  // One row per named fee. Its prices live on separate records — one per class
  // and campus — and are edited from the row. A session-wide fee (the PTA
  // levy) belongs to no single term: it shows with every term, and gets a
  // view of its own under "Whole session".
  const sessionView = term === WHOLE_SESSION;
  const groups = useMemo(() => {
    if (!report) return [];
    const byName = new Map();
    for (const item of report.items) {
      if (item.session !== session) continue;
      if (sessionView ? item.scope !== "session" : item.scope !== "session" && item.term !== term) {
        continue;
      }
      if (!byName.has(item.name)) {
        byName.set(item.name, {
          name: item.name,
          kind: item.kind,
          scope: item.scope,
          optional: item.optional,
          items: [],
        });
      }
      byName.get(item.name).items.push(item);
    }
    return [...byName.values()]
      .map((g) => ({
        ...g,
        paid: g.items.reduce((n, i) => n + i.paid.length, 0),
        unpaid: g.items.reduce((n, i) => n + i.unpaid.length, 0),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [report, session, term]);

  if (error) return <Notice kind="error">{error}</Notice>;
  if (!report) return <Loading what="Loading fees" />;

  return (
    <>
      <div className="form-row portal-termpick">
        <div className="field">
          <label htmlFor="fees-session">Session</label>
          <select id="fees-session" value={session} onChange={(e) => { setSession(e.target.value); setOpen(null); }}>
            {sessions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fees-term">Term</label>
          <select id="fees-term" value={term} onChange={(e) => { setTerm(e.target.value); setOpen(null); }}>
            {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            <option value={WHOLE_SESSION}>Whole session</option>
          </select>
        </div>
      </div>

      <ReapplyFees sessions={sessions} onDone={load} />

      <FeeForm
        key={`${session}-${term}`}
        session={session}
        term={sessionView ? TERMS[0].id : term}
        sessionOnly={sessionView}
        onSaved={load}
      />

      <section className="panel">
        <h2>
          {sessionView
            ? `Fees for the whole ${session} session`
            : `Fees for ${termLabel(term)}, ${session}`}
        </h2>
        {groups.length === 0 ? (
          <Notice>
            {sessionView
              ? `No fees set for the whole of ${session} yet. Add them above, or reapply them from another term.`
              : `No fees for ${termLabel(term)}, ${session} yet. Add them above, or reapply them from another term.`}
          </Notice>
        ) : (
          <>
            {sessionView ? (
              <p className="field-note">
                Everything here is charged <strong>once for the whole session</strong> rather than
                per term, so it counts towards every term of {session} and is listed with each of
                them. Choose a term above to see what belongs to that term alone.
              </p>
            ) : (
              groups.some((g) => g.scope === "session") && (
                <p className="field-note">
                  Fees marked <strong>Once per session</strong> (the PTA levy) are charged once for
                  the whole session rather than per term, so they are listed with every term and
                  count towards each of them. Everything else here belongs to {termLabel(term)}{" "}
                  only. Use <strong>Whole session</strong> above to see only the session-wide fees.
                </p>
              )
            )}
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fee</th>
                    <th>Type</th>
                    <th>Prices</th>
                    <th>Paid</th>
                    <th>Unpaid</th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <FeeGroup
                      key={g.name}
                      group={g}
                      session={session}
                      term={term}
                      open={open === g.name}
                      onToggle={() => setOpen(open === g.name ? null : g.name)}
                      onClose={() => setOpen(null)}
                      onChanged={load}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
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

// One named fee for the chosen term and session, covering every class and
// campus it is set for. Edit opens its prices; Delete takes the whole fee
// away, as long as nobody has paid it.
function FeeGroup({ group, session, term, open, onToggle, onClose, onChanged }) {
  const act = useAction();

  async function remove() {
    const where =
      group.scope === "session" ? `the whole ${session} session` : `${termLabel(term)}, ${session}`;
    if (
      !confirm(
        `Remove "${group.name}" for ${where}? Every class and campus it is set for goes with it.`
      )
    ) {
      return;
    }
    const out = await act.run(
      () =>
        api("/api/admin/fees/remove", {
          method: "POST",
          body: { name: group.name, session, term, scope: group.scope },
        }),
      `${group.name} removed.`
    );
    if (out) {
      onClose();
      onChanged();
    }
  }

  return (
    <>
      <tr>
        <td>
          <strong>{group.name}</strong>
          {group.optional && <span className="fee-tag">Optional</span>}
        </td>
        <td>
          {group.kind === "school" ? "School fees" : "Other"}
          <div className="cell-email">
            {group.scope === "session" ? "Once per session" : termLabel(term)}
          </div>
        </td>
        <td>{group.items.length}</td>
        <td>{group.paid}</td>
        <td>{group.unpaid}</td>
        <td>
          <div className="panel-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-expanded={open}
              onClick={onToggle}
            >
              {open ? "Close" : "Edit"}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={act.busy}
              onClick={remove}
            >
              Delete
            </button>
          </div>
          {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
        </td>
      </tr>

      {open && (
        <tr className="row-detail">
          <td colSpan={6}>
            <FeeEditor group={group} session={session} term={term} onChanged={onChanged} />
          </td>
        </tr>
      )}
    </>
  );
}

// The prices of one fee, edited one at a time: pick a campus, then a class —
// each option showing the price set there — and change it. A class with no
// price yet can be given one; an existing price can be taken away.
function FeeEditor({ group, session, term, onChanged }) {
  // The server keeps these in lib/server/fees, which this client file cannot
  // import, so they are repeated here.
  const classesFor = (campusId) => {
    const ids = [...teachable];
    if (group.items.some((i) => i.campus === campusId && i.class === ALL_CLASSES)) {
      ids.unshift(ALL_CLASSES);
    }
    return ids;
  };
  const priceAt = (campusId, classId) =>
    group.items.find((i) => i.campus === campusId && i.class === classId) || null;

  const start = group.items[0]?.campus || site.campuses[0].id;
  const [campus, setCampus] = useState(start);
  const [cls, setCls] = useState(() => classesFor(start)[0]);
  const [amount, setAmount] = useState(() => {
    const r = priceAt(start, classesFor(start)[0]);
    return r ? String(r.amount) : "";
  });
  const act = useAction();

  const campusIds = [
    ...site.campuses.map((c) => c.id),
    ...(group.items.some((i) => i.campus === ALL_CAMPUSES) ? [ALL_CAMPUSES] : []),
  ];
  const classIds = classesFor(campus);
  const record = priceAt(campus, cls);
  const campusLabel = (id) =>
    id === ALL_CAMPUSES ? "All campuses" : site.campuses.find((c) => c.id === id)?.name || id;
  const classLabel = (id) => (id === ALL_CLASSES ? "All classes" : id);

  function pickCampus(id) {
    setCampus(id);
    const next = classesFor(id)[0];
    setCls(next);
    const r = priceAt(id, next);
    setAmount(r ? String(r.amount) : "");
  }

  function pickClass(id) {
    setCls(id);
    const r = priceAt(campus, id);
    setAmount(r ? String(r.amount) : "");
  }

  async function save(e) {
    e.preventDefault();
    const value = Math.round(Number(amount));
    const body = record
      ? { amount: value }
      : {
          name: group.name,
          kind: group.kind,
          amount: value,
          class: cls,
          campus,
          session,
          term,
          scope: group.scope,
          optional: group.optional,
        };
    const out = await act.run(
      () =>
        record
          ? api(`/api/admin/fees/${record.id}`, { method: "PATCH", body })
          : api("/api/admin/fees", { method: "POST", body }),
      record ? "Price saved." : "Price added."
    );
    if (out) onChanged();
  }

  async function removePrice() {
    if (!record) return;
    if (
      !confirm(`Remove the ${naira(record.amount)} ${classLabel(cls)} price for ${group.name}?`)
    ) {
      return;
    }
    const out = await act.run(
      () => api(`/api/admin/fees/${record.id}`, { method: "DELETE" }),
      "Price removed."
    );
    if (out) {
      setAmount("");
      onChanged();
    }
  }

  return (
    <div className="outstanding-detail">
      <p className="field-note">
        <strong>{group.name}</strong> — choose a campus, then a class, to see the price set for
        it there and change it. Every class shows its own price.
      </p>
      <form className="form" onSubmit={save} noValidate>
        <div className="form-row">
          <div className="field">
            <label htmlFor="edit-campus">Campus</label>
            <select id="edit-campus" value={campus} onChange={(e) => pickCampus(e.target.value)}>
              {campusIds.map((id) => (
                <option key={id} value={id}>{campusLabel(id)}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="edit-class">Class and price</label>
            <select id="edit-class" value={cls} onChange={(e) => pickClass(e.target.value)}>
              {classIds.map((id) => {
                const r = priceAt(campus, id);
                return (
                  <option key={id} value={id}>
                    {classLabel(id)} — {r ? naira(r.amount) : "not set"}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="field">
            <label htmlFor="edit-amount">Price in naira</label>
            <input
              id="edit-amount"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={amount}
              placeholder={record ? "" : "no price yet"}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </div>
        {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
        {act.message && (
          <p className="form-status" data-state="success" role="status">{act.message}</p>
        )}
        <div className="panel-actions">
          <button type="submit" className="btn btn-primary btn-sm" disabled={act.busy}>
            {act.busy ? "Saving…" : record ? "Save price" : "Add price"}
          </button>
          {record && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={act.busy}
              onClick={removePrice}
            >
              Remove this price
            </button>
          )}
        </div>
      </form>

      <div className="table-scroll" style={{ marginTop: "1rem" }}>
        <table className="table">
          <thead>
            <tr>
              <th>Class</th>
              <th>Price at {campusLabel(campus)}</th>
            </tr>
          </thead>
          <tbody>
            {classIds.map((id) => {
              const r = priceAt(campus, id);
              const chosen = id === cls;
              return (
                <tr
                  key={id}
                  className="row-link"
                  aria-current={chosen ? "true" : undefined}
                  tabIndex={0}
                  onClick={() => pickClass(id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      pickClass(id);
                    }
                  }}
                >
                  <td>
                    {classLabel(id)}
                    {chosen && <span className="fee-tag">Editing</span>}
                  </td>
                  <td>
                    {r ? <strong>{naira(r.amount)}</strong> : <span className="muted">not set</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="field-note">
        Click a class to edit its price above. A class shown as <em>not set</em> is not charged
        this fee.
      </p>
    </div>
  );
}

// Add one fee. In the "Whole session" view it can only add a session-wide fee
// (no term of its own); otherwise the admin chooses the charge in "Charged".
function FeeForm({ session, term, sessionOnly = false, onSaved }) {
  const [kind, setKind] = useState("school");
  const [cls, setCls] = useState("All classes");
  const [scope, setScope] = useState(sessionOnly ? "session" : "term");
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
        {!sessionOnly && (
          <div className="field">
            <label htmlFor="fee-scope">Charged</label>
            <select id="fee-scope" value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="term">Every term</option>
              <option value="session">Once for the whole session</option>
            </select>
          </div>
        )}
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
