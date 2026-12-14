"use client";

// Administrator: choose a student or parent, then change the status of any of
// their school fee or other fee bills between paid and unpaid.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";
import { site } from "@/lib/site";

const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;

export default function PaymentsAdmin() {
  const [students, setStudents] = useState(null);
  const [uid, setUid] = useState("");
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const act = useAction();

  useEffect(() => {
    api("/api/admin/payments", { method: "GET" })
      .then((d) => setStudents(d.students))
      .catch((e) => setLoadError(e.message));
  }, []);

  useEffect(() => {
    setData(null);
    act.setError("");
    if (!uid) return;
    api(`/api/admin/payments?uid=${encodeURIComponent(uid)}`, { method: "GET" })
      .then(setData)
      .catch((e) => act.setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  async function setPaid(bill, paid) {
    const out = await act.run(
      () => api("/api/admin/payments", { method: "PATCH", body: { uid, feeId: bill.id, paid } }),
      `${bill.name} marked ${paid ? "paid" : "unpaid"}.`
    );
    if (out) setData((d) => ({ ...d, bills: out.bills, owed: out.owed }));
  }

  if (loadError) return <Notice kind="error">{loadError}</Notice>;
  if (!students) return <Loading what="Loading students" />;

  return (
    <section className="form">
      <h2>Payments</h2>
      <p className="field-note">
        Choose a student or parent, then change the status of any school fee or other fee bill.
        Use this when a payment was made at the school office. Changing a bill to unpaid
        locks their results again.
      </p>

      <div className="field portal-termpick">
        <label htmlFor="payment-student">Student / parent</label>
        <select id="payment-student" value={uid} onChange={(e) => setUid(e.target.value)}>
          <option value="">Choose a student…</option>
          {students.map((s) => (
            <option key={s.uid} value={s.uid}>
              {s.name || s.email}{s.campus ? ` · ${site.campuses.find((c) => c.id === s.campus)?.state || ""}` : ""}
            </option>
          ))}
        </select>
      </div>

      {act.error && <Notice kind="error">{act.error}</Notice>}
      {act.message && <p className="form-status" data-state="success" role="status">{act.message}</p>}

      {uid && !data && !act.error && <Loading what="Loading bills" />}

      {data && (
        <>
          <h3>{data.student.name || data.student.email}</h3>
          {data.bills.length === 0 ? (
            <Notice>No school or other fees apply to this student yet.</Notice>
          ) : (
            <>
              <p className="field-note">
                {data.owed > 0
                  ? <>Outstanding: <strong>{naira(data.owed)}</strong></>
                  : "All bills are paid."}
              </p>
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Fee</th>
                      <th>Type</th>
                      <th>Class</th>
                      <th>Session</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th><span className="sr-only">Change</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.bills.map((b) => (
                      <tr key={b.id}>
                        <td>{b.name}</td>
                        <td>{b.kind === "school" ? "School fees" : "Other"}</td>
                        <td>{b.class}</td>
                        <td>{b.session}</td>
                        <td>{naira(b.amount)}</td>
                        <td>
                          {b.paid ? <span className="pill pill-on">Paid</span> : <span className="pill pill-off">Unpaid</span>}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={act.busy}
                            onClick={() => setPaid(b, !b.paid)}
                          >
                            {b.paid ? "Mark as unpaid" : "Mark as paid"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
