"use client";

// Admin: every student who still owes on any bill, with a search box to find
// one. One click on a student opens their unpaid bills — the fee, the term and
// session it belongs to, what has been paid and what is still due — and from
// there a bill can be marked paid, or what was handed in at the office
// recorded against it. Sorted by the largest balance.

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";
import BillActions from "@/components/portal/BillActions";
import { site } from "@/lib/site";

const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const TERM_LABEL = { "1st": "1st term", "2nd": "2nd term", "3rd": "3rd term" };
// A session fee (PTA) has no term of its own; it shows as a whole session.
const when = (b) =>
  b.scope === "session" ? "Whole session" : TERM_LABEL[b.term] || b.term || "—";

export default function Outstanding() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(""); // find one student among those owing
  const [open, setOpen] = useState(null); // uid of the student whose bills are shown
  const [sent, setSent] = useState("");
  const act = useAction();

  async function load() {
    setError("");
    try {
      const d = await api("/api/admin/payments?report=outstanding", { method: "GET" });
      // Never blank the list over a response we did not understand: keep what
      // is on screen and say so instead.
      if (!Array.isArray(d.students)) {
        throw new Error("The list of students owing money could not be read. Try again.");
      }
      setRows(d.students);
      setOpen((cur) => (d.students.some((s) => s.uid === cur) ? cur : null));
    } catch (e) {
      setError(e.message);
    }
  }

  /**
   * One of a student's bills was changed. Take the server's own answer for
   * that student and put it straight into their row, rather than reloading
   * the whole tab: the row stays where it is, the student stays on the list
   * for as long as they still owe, and only the fee that was settled leaves
   * their bills.
   */
  function billChanged(uid, out) {
    if (!out || !Array.isArray(out.bills)) {
      load(); // something unexpected came back — fall back to a full refresh
      return;
    }
    const unpaid = out.bills.filter((b) => !b.paid);
    const owed = unpaid.reduce((n, b) => n + (Number(b.outstanding) || 0), 0);
    setRows((cur) =>
      Array.isArray(cur)
        ? cur
            .map((r) => (r.uid === uid ? { ...r, bills: unpaid, owed } : r))
            .filter((r) => Array.isArray(r.bills) && r.bills.length > 0)
        : cur
    );
    // Nothing left owing: the row is gone, so the open panel goes with it.
    if (!unpaid.length) setOpen((cur) => (cur === uid ? null : cur));
  }

  // One reminder per parent, shown once on their portal.
  async function remind(uids) {
    setSent("");
    const out = await act.run(() =>
      api("/api/admin/fees/remind", { method: "POST", body: uids ? { uids } : {} })
    );
    if (out) {
      setSent(
        `Reminder sent to ${out.sent} ${out.sent === 1 ? "parent" : "parents"}. It shows on their portal.`
      );
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // With no list yet there is nothing to keep on screen; once it is there, a
  // failed refresh is reported above it rather than wiping it out.
  if (!rows) {
    return (
      <section className="form">
        <h2>Outstanding</h2>
        {error ? <Notice kind="error">{error}</Notice> : <Loading what="Loading outstanding fees" />}
      </section>
    );
  }

  const total = rows.reduce((n, r) => n + r.owed, 0);
  const q = query.trim().toLowerCase();
  // The search narrows the list; the totals above always cover everyone.
  const shown = q
    ? rows.filter(
        (r) =>
          (r.name || "").toLowerCase().includes(q) ||
          (r.email || "").toLowerCase().includes(q)
      )
    : rows;

  return (
    <section className="form">
      <h2>Outstanding</h2>
      {error && <Notice kind="error">{error}</Notice>}
      <p className="field-note">
        Every student who has not cleared all of their bills:{" "}
        <strong>{rows.length}</strong> student{rows.length === 1 ? "" : "s"} owing{" "}
        <strong>{naira(total)}</strong> in total. Search by name or email, then click a
        student to see each bill and the term it is for, mark one paid, or record a part
        payment.
      </p>

      <div className="field">
        <label htmlFor="outstanding-search">Search students</label>
        <input
          id="outstanding-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. Ada, or ada@example.com"
        />
      </div>

      <div className="panel-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
          Refresh
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={act.busy || shown.length === 0}
          onClick={() => remind(shown.map((r) => r.uid))}
        >
          {act.busy
            ? "Sending…"
            : q
              ? `Remind ${shown.length} matching`
              : `Remind all ${shown.length}`}
        </button>
      </div>
      {act.error && <Notice kind="error">{act.error}</Notice>}
      {sent && <p className="form-status" data-state="success" role="status">{sent}</p>}

      {rows.length === 0 ? (
        <Notice kind="success">Every student has cleared their bills.</Notice>
      ) : shown.length === 0 ? (
        <Notice>No student owing money matches &ldquo;{query.trim()}&rdquo;.</Notice>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Contact</th>
                <th>Bills owed</th>
                <th>Outstanding</th>
                <th><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <OutstandingRow
                  key={r.uid}
                  row={r}
                  open={open === r.uid}
                  act={act}
                  onToggle={() => setOpen(open === r.uid ? null : r.uid)}
                  onRemind={() => remind([r.uid])}
                  onSaved={(out) => billChanged(r.uid, out)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// act, onRemind and onSaved come from the parent: this row only reports on
// one student, but can nudge that parent, and change a bill, from here too.
function OutstandingRow({ row, open, onToggle, act, onRemind, onSaved }) {
  const bills = Array.isArray(row.bills) ? row.bills : [];
  const terms = [...new Set(bills.map(when))];

  return (
    <>
      <tr
        className="row-link"
        aria-expanded={open}
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
      >
        <td>
          <strong>{row.name || <span className="muted">Not set</span>}</strong>
          <span className="muted"> · {row.campus ? site.campuses.find((c) => c.id === row.campus)?.state || row.campus : "—"}</span>
        </td>
        <td className="cell-email">{row.email || "–"}</td>
        <td>
          {bills.length} bill{bills.length === 1 ? "" : "s"} · {terms.join(", ")}
        </td>
        <td><strong>{naira(row.owed)}</strong></td>
        <td className="row-link-toggle">
          {open ? "Hide bills" : "View bills"}
          <span aria-hidden="true">{open ? " ▲" : " ▼"}</span>
        </td>
      </tr>

      {open && (
        <tr className="row-detail">
          <td colSpan={5}>
            <div className="outstanding-detail">
              <p className="field-note">
                Unpaid bills for {row.name || row.email}. Mark one paid once the money is in,
                or record what has been handed in for a school fee — any amount up to what is
                still due, so a part payment made at the office can be written down here.
                Other fees are settled in full. A term&rsquo;s result stays locked until that
                term&rsquo;s compulsory bills are paid in full; optional bills never lock a
                result.
              </p>
              <div className="panel-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={act.busy}
                  onClick={onRemind}
                >
                  Remind {row.name || "this parent"}
                </button>
              </div>
              <div className="table-scroll">
                <table className="table table-inner">
                  <thead>
                    <tr>
                      <th>Fee</th>
                      <th>Type</th>
                      <th>Term</th>
                      <th>Session</th>
                      <th>Class</th>
                      <th>Amount</th>
                      <th>Paid</th>
                      <th>Still due</th>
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
                        <td>{when(b)}</td>
                        <td>{b.session}</td>
                        <td>{b.class}</td>
                        <td>{naira(b.amount)}</td>
                        <td>{b.paidAmount > 0 ? naira(b.paidAmount) : <span className="muted">—</span>}</td>
                        <td>
                          {b.paidAmount > 0 ? (
                            <span className="pill pill-wait">{naira(b.outstanding)}</span>
                          ) : (
                            <span className="pill pill-off">{naira(b.outstanding)}</span>
                          )}
                        </td>
                        <td>
                          <BillActions uid={row.uid} bill={b} onSaved={onSaved} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="field-note">
                <Link href={`/portal/admin/user/${row.uid}`}>Open {row.name || "this student"}</Link>{" "}
                to mark a bill paid or to correct a result.
              </p>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
