"use client";

// Student & parent: school and other fees. Pay the bills you choose through
// Paystack. Results stay locked until every bill is paid.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";

const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const TERM_LABEL = { "1st": "1st term", "2nd": "2nd term", "3rd": "3rd term" };

export default function StudentFees() {
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState([]);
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
  const chosenTotal = unpaid
    .filter((b) => picked.includes(b.id))
    .reduce((n, b) => n + b.amount, 0);

  function toggle(id) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  async function pay(itemIds) {
    const out = await act.run(() => api("/api/student/fees", { body: { action: "pay", itemIds } }));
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
            Outstanding: <strong>{naira(data.owed)}</strong>. Results are locked until every
            bill below is paid.
          </p>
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
                          onChange={() => toggle(b.id)}
                        />
                      )}
                    </td>
                    <td>{b.name}</td>
                    <td>{TERM_LABEL[b.term] || b.term}, {b.session}</td>
                    <td>{naira(b.amount)}</td>
                    <td>
                      {b.paid ? <span className="pill pill-on">Paid</span> : <span className="pill pill-off">Unpaid</span>}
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
                onClick={() => pay(picked)}
              >
                {act.busy ? "Opening payment…" : `Pay ${naira(chosenTotal)} selected`}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={act.busy}
                onClick={() => pay(unpaid.map((b) => b.id))}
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
