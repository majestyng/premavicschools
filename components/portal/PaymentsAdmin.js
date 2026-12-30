"use client";

// Administrator: search for a student or parent, pick the session and term,
// then change the status of their school fee and other fee bills between paid
// and unpaid.

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";
import { TERMS, currentSession, sessionOptions } from "@/lib/academic";
import { site } from "@/lib/site";

const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const termLabel = (id) => TERMS.find((t) => t.id === id)?.label || id;

export default function PaymentsAdmin() {
  const [students, setStudents] = useState(null);
  const [query, setQuery] = useState("");
  const [uid, setUid] = useState("");
  const [session, setSession] = useState(currentSession());
  const [term, setTerm] = useState(TERMS[0].id);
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

  const matches = useMemo(() => {
    if (!students) return [];
    const q = query.trim().toLowerCase();
    return students.filter(
      (s) => !q || (s.name || "").toLowerCase().includes(q) || (s.email || "").toLowerCase().includes(q)
    );
  }, [students, query]);

  const bills = useMemo(
    () =>
      data
        ? data.bills.filter(
            (b) => b.session === session && (b.scope === "session" || b.term === term)
          )
        : [],
    [data, session, term]
  );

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
        Search for a student or parent, choose the session and term, then change the status of
        any school fee or other fee bill. Use this when a payment was made at the school office.
        Changing a bill to unpaid locks their results again.
      </p>

      <div className="form-row">
        <div className="field">
          <label htmlFor="payment-search">Search by name or email</label>
          <input
            id="payment-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Ada, or ada@example.com"
          />
        </div>
        <div className="field">
          <label htmlFor="payment-student">Student / parent</label>
          <select id="payment-student" value={uid} onChange={(e) => setUid(e.target.value)}>
            <option value="">{matches.length ? "Choose a student…" : "No matching students"}</option>
            {matches.map((s) => (
              <option key={s.uid} value={s.uid}>
                {s.name || s.email}{s.campus ? ` · ${site.campuses.find((c) => c.id === s.campus)?.state || ""}` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="payment-session">Session</label>
          <select id="payment-session" value={session} onChange={(e) => setSession(e.target.value)}>
            {sessionOptions(2026).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="payment-term">Term</label>
          <select id="payment-term" value={term} onChange={(e) => setTerm(e.target.value)}>
            {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
      </div>

      {act.error && <Notice kind="error">{act.error}</Notice>}
      {act.message && <p className="form-status" data-state="success" role="status">{act.message}</p>}

      {uid && !data && !act.error && <Loading what="Loading bills" />}

      {data && (
        <>
          <h3>{data.student.name || data.student.email} · {termLabel(term)}, {session}</h3>
          {bills.length === 0 ? (
            <Notice>No school or other fees for {termLabel(term)}, {session}.</Notice>
          ) : (
            <>
              <p className="field-note">
                Outstanding across all terms: {data.owed > 0
                  ? <strong>{naira(data.owed)}</strong>
                  : "nothing. All bills are paid."}
              </p>
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Fee</th>
                      <th>Type</th>
                      <th>Class</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th><span className="sr-only">Change</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills.map((b) => (
                      <tr key={b.id}>
                        <td>
                          {b.name}
                          {b.optional && <span className="fee-tag">Optional</span>}
                        </td>
                        <td>{b.kind === "school" ? "School fees" : "Other"}</td>
                        <td>{b.class}</td>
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
