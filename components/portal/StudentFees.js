"use client";

// Student & parent: school and other fees. Pay the bills you choose through
// Paystack. School fees can be paid in parts (at least 70% first, the rest
// later); other fees are paid in full. The list can be narrowed to one session
// and one term with the two pickers above it. This page shows the bills and
// their status only — which of them have to be cleared before a term's result
// can be checked is shown when that result is checked, never here.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";

const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const TERM_LABEL = { "1st": "1st term", "2nd": "2nd term", "3rd": "3rd term" };
const TERM_ORDER = ["1st", "2nd", "3rd"];
const MIN_PART = 0.7; // school fees: at least 70% must be covered first
const ALL = "all"; // the term picker can show every term of the chosen session

// The smallest part payment the server will accept for this bill.
function minPart(bill) {
  const minimum = Math.ceil(bill.amount * MIN_PART);
  return Math.min(Math.max(minimum - bill.paidAmount, 1), bill.outstanding);
}

export default function StudentFees() {
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState([]);
  const [amounts, setAmounts] = useState({});
  const [loadError, setLoadError] = useState("");
  // Which session and term the list is showing. The session is always one
  // concrete session; the term defaults to the latest term that has bills.
  const [feeSession, setFeeSession] = useState(null);
  const [feeTerm, setFeeTerm] = useState(null);
  const act = useAction();

  async function load() {
    try {
      const d = await api("/api/student/fees", { method: "GET" });
      setData(d);
      setPicked((p) => p.filter((id) => d.bills.some((b) => b.id === id && !b.paid)));
    } catch (e) {
      setLoadError(e.message);
    }
  }

  useEffect(() => {
    // Back from Paystack after paying a fee: confirm it with the server.
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference") || params.get("trxref");
    const fromFees = params.get("payment") === "fees";
    if (fromFees && reference) {
      window.history.replaceState(null, "", window.location.pathname);
      act.run(() => api("/api/student/fees", { body: { reference } }), "Payment received. Thank you.")
        .then(load);
    } else {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loadError) return <section className="panel"><Notice kind="error">{loadError}</Notice></section>;
  if (!data) return <section className="panel"><Loading what="Checking your fees" /></section>;

  const unpaid = data.bills.filter((b) => !b.paid);
  // Session fees (PTA) belong to no single term: they show as a whole session.
  const when = (b) =>
    b.scope === "session"
      ? `Whole session, ${b.session}`
      : `${TERM_LABEL[b.term] || b.term}, ${b.session}`;

  // The pickers: every session this child has bills for (latest first), and
  // the terms that have bills in the chosen session. There is no "all
  // sessions" choice: the latest session and its latest term are picked to
  // start with. A session fee applies to every term of its session, so it
  // stays in view whichever term is chosen.
  const sessions = [...new Set(data.bills.map((b) => b.session).filter(Boolean))].sort(
    (a, b) => String(b).localeCompare(String(a))
  );
  const session = feeSession && sessions.includes(feeSession) ? feeSession : sessions[0];
  const terms = TERM_ORDER.filter((t) =>
    data.bills.some((b) => b.session === session && b.term === t)
  );
  const latestTerm = [...terms].reverse()[0] || ALL;
  const term =
    feeTerm === null
      ? latestTerm
      : feeTerm === ALL || terms.includes(feeTerm)
        ? feeTerm
        : latestTerm;
  const shown = data.bills.filter(
    (b) =>
      b.session === session &&
      (term === ALL || b.term === term || b.scope === "session")
  );
  const shownUnpaid = shown.filter((b) => !b.paid);
  const shownOwed = shownUnpaid.reduce((n, b) => n + b.outstanding, 0);
  const narrowed = shown.length < data.bills.length;

  const billById = Object.fromEntries(data.bills.map((b) => [b.id, b]));
  const chosenItems = () =>
    picked
      .filter((id) => shown.some((b) => b.id === id)) // nothing hidden gets paid
      .map((id) => {
        const bill = billById[id];
        if (!bill || bill.paid) return null;
        const typed = Number(amounts[id]);
        const amount =
          bill.kind === "school" && Number.isFinite(typed) && typed > 0 ? typed : bill.outstanding;
        return { id, amount };
      })
      .filter(Boolean);
  const chosenTotal = chosenItems().reduce((n, i) => n + i.amount, 0);

  function toggle(bill) {
    if (picked.includes(bill.id)) {
      setPicked(picked.filter((x) => x !== bill.id));
      return;
    }
    setPicked([...picked, bill.id]);
    setAmounts((a) => ({ ...a, [bill.id]: String(bill.outstanding) }));
  }

  async function pay(items) {
    const out = await act.run(() => api("/api/student/fees", { body: { action: "pay", items } }));
    if (out?.url) window.location.href = out.url;
  }

  return (
    <section className="panel">
      <h2>School and other fees</h2>

      {act.error && <Notice kind="error">{act.error}</Notice>}
      {act.message && <p className="form-status" data-state="success" role="status">{act.message}</p>}

      {data.reminders.length > 0 && (
        <div className="notice notice-warn" role="status">
          <strong>Reminder from the school:</strong> {data.reminders[0].message}
        </div>
      )}

      {data.bills.length === 0 ? (
        <p className="muted">No fees have been set for your child yet.</p>
      ) : (
        <>
          {unpaid.length === 0 && (
            <Notice kind="success">All fees are paid. Thank you.</Notice>
          )}

          {unpaid.length > 0 && (
            <p className="field-note">
              {narrowed ? (
                <>
                  Showing <strong>{shown.length}</strong> of {data.bills.length} bills —{" "}
                  <strong>{naira(shownOwed)}</strong> still due in this view, {naira(data.owed)}{" "}
                  in total.{" "}
                </>
              ) : (
                <>
                  Outstanding: <strong>{naira(data.owed)}</strong>.{" "}
                </>
              )}
              School fees can be paid in parts: at least {Math.round(MIN_PART * 100)}% now, the
              rest later. Other fees are paid in full. Which fees have to be cleared before a
              result can be checked is shown when you check it.
            </p>
          )}

          <div className="portal-filters">
            <div className="field">
              <label htmlFor="fees-session">Session</label>
              <select
                id="fees-session"
                value={session || ""}
                onChange={(e) => {
                  setFeeSession(e.target.value);
                  setFeeTerm(null);
                }}
              >
                {sessions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="fees-term">Term</label>
              <select
                id="fees-term"
                value={term}
                onChange={(e) => setFeeTerm(e.target.value)}
              >
                <option value={ALL}>All terms</option>
                {terms.map((t) => (
                  <option key={t} value={t}>
                    {TERM_LABEL[t] || t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {shown.length === 0 ? (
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
                    <th><span className="sr-only">Choose</span></th>
                    <th>Fee</th>
                    <th>Term</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((b) => (
                    <tr key={b.id}>
                      <td>
                        {!b.paid && (
                          <input
                            type="checkbox"
                            aria-label={`Pay ${b.name}`}
                            checked={picked.includes(b.id)}
                            onChange={() => toggle(b)}
                          />
                        )}
                      </td>
                      <td>
                        {b.name}
                        {b.optional && <span className="fee-tag">Optional</span>}
                        {!b.paid && picked.includes(b.id) && b.kind === "school" && b.outstanding > 0 && (
                          <div className="fee-part">
                            <label htmlFor={`part-${b.id}`}>Paying now</label>
                            <input
                              id={`part-${b.id}`}
                              type="number"
                              inputMode="numeric"
                              min={minPart(b)}
                              max={b.outstanding}
                              step="50"
                              value={amounts[b.id] ?? String(b.outstanding)}
                              onChange={(e) =>
                                setAmounts((a) => ({ ...a, [b.id]: e.target.value }))
                              }
                            />
                            <span className="hint">
                              Up to {naira(b.outstanding)}. At least {naira(minPart(b))} unless
                              this clears the bill.
                            </span>
                          </div>
                        )}
                      </td>
                      <td>{when(b)}</td>
                      <td>{naira(b.amount)}</td>
                      <td>
                        {b.paid ? (
                          <span className="pill pill-on">Paid</span>
                        ) : b.paidAmount > 0 ? (
                          <span className="pill pill-wait">
                            {naira(b.paidAmount)} of {naira(b.amount)} paid
                          </span>
                        ) : (
                          <span className="pill pill-off">Unpaid</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {unpaid.length > 0 && (data.paymentsEnabled ? (
            <div className="panel-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={act.busy || chosenItems().length === 0}
                onClick={() => pay(chosenItems())}
              >
                {act.busy ? "Opening payment…" : `Pay ${naira(chosenTotal)} selected`}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={act.busy}
                onClick={() => pay(unpaid.map((b) => ({ id: b.id, amount: b.outstanding })))}
              >
                Pay all {naira(data.owed)}
              </button>
              {narrowed && (
                <span className="field-note">
                  Paying all clears every fee, not only those shown here.
                </span>
              )}
            </div>
          ) : (
            <p className="field-note">Online payment is coming soon. Please pay at the school office for now.</p>
          ))}
        </>
      )}
    </section>
  );
}
