"use client";

// Student & parent: school and other fees. Pay the bills you choose through
// Paystack. School fees can be paid in parts (at least 70% first, the rest
// later); other fees are paid in full. Each term unlocks separately: a
// term's result can be checked once that term's compulsory fees are paid in
// full. Optional fees (the school bus) never lock a result.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";

const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const TERM_LABEL = { "1st": "1st term", "2nd": "2nd term", "3rd": "3rd term" };
const MIN_PART = 0.7; // school fees: at least 70% must be covered first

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
  // One line per term whose compulsory fees must be cleared for its result.
  // Optional fees (the school bus) never lock a result, so they are left out.
  const lockedTerms = Object.entries(
    unpaid
      .filter((b) => !b.optional)
      .reduce((acc, b) => {
        const key = when(b);
        acc[key] = (acc[key] || 0) + b.outstanding;
        return acc;
      }, {})
  );
  const billById = Object.fromEntries(data.bills.map((b) => [b.id, b]));
  const chosenItems = () =>
    picked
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
      ) : unpaid.length === 0 ? (
        <Notice kind="success">All fees are paid. Thank you.</Notice>
      ) : (
        <>
          <p className="field-note">
            Outstanding: <strong>{naira(data.owed)}</strong>. Each term unlocks on its own: a
            result can be checked once every compulsory fee for that term is paid in full, so
            paying off one term does not wait on another. Optional fees (marked below) are your
            choice and never lock a result. School fees can be paid in parts: at least{" "}
            {Math.round(MIN_PART * 100)}% now, the rest later. Other fees are paid in full.
          </p>

          {lockedTerms.length > 0 && (
            <div className="notice notice-warn" role="status">
              <strong>Results still locked (term fees not cleared 100%):</strong>
              <ul className="notice-list">
                {lockedTerms.map(([label, amount]) => (
                  <li key={label}>{label} — {naira(amount)} outstanding</li>
                ))}
              </ul>
            </div>
          )}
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
                {data.bills.map((b) => (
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

          {data.paymentsEnabled ? (
            <div className="panel-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={act.busy || picked.length === 0}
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
            </div>
          ) : (
            <p className="field-note">Online payment is coming soon. Please pay at the school office for now.</p>
          )}
        </>
      )}
    </section>
  );
}
