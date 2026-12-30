"use client";

// Admin: results that were uploaded without a Head Teacher's remark. Add the
// remark here and the result leaves the list — anything already signed never
// appears.

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";
import ResultSheet from "@/components/portal/ResultSheet";
import { site } from "@/lib/site";

const TERM_LABEL = { "1st": "1st term", "2nd": "2nd term", "3rd": "3rd term" };

export default function SignResults() {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null); // `${uid}|${session}|${term}` of the row being signed
  const [draft, setDraft] = useState("");
  const [preview, setPreview] = useState(null); // { key, data?, error? } result shown above the remark box
  const act = useAction();

  async function load() {
    act.setError("");
    try {
      const d = await api("/api/admin/sign-results", { method: "GET" });
      // Never blank the list over a response we did not understand: keep what
      // is on screen and say so instead.
      if (!Array.isArray(d.items)) {
        throw new Error("The list of results waiting for a remark could not be read. Try again.");
      }
      setItems(d.items);
      setOpen((cur) => (d.items.some((i) => keyOf(i) === cur) ? cur : null));
      setPreview((cur) =>
        cur && d.items.some((i) => keyOf(i) === cur.key) ? cur : null
      );
    } catch (e) {
      act.setError(e.message);
    }
  }

  /**
   * Open one row for signing: bring up that pupil's result as it stands now,
   * so the remark can be written with the scores, comments and ratings in
   * view. Fetched on demand — the list itself stays light.
   */
  async function openRow(item) {
    const id = keyOf(item);
    if (open === id) {
      setOpen(null);
      setPreview(null);
      setDraft("");
      return;
    }
    setOpen(id);
    setDraft("");
    setPreview({ key: id }); // no data yet: the row shows it is loading
    try {
      const qs = new URLSearchParams({
        uid: item.uid,
        session: item.session,
        term: item.term,
      });
      const d = await api(`/api/admin/sign-results?${qs}`, { method: "GET" });
      if (!d.preview?.result) throw new Error("That result could not be loaded.");
      setPreview({ key: id, data: d.preview });
    } catch (e) {
      setPreview({ key: id, error: e.message });
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (act.error && !items) return <Notice kind="error">{act.error}</Notice>;
  if (!items) return <Loading what="Loading results to sign" />;

  const needle = q.trim().toLowerCase();
  const rows = items.filter(
    (i) =>
      !needle ||
      (i.name || "").toLowerCase().includes(needle) ||
      i.session.toLowerCase().includes(needle) ||
      (i.class || "").toLowerCase().includes(needle)
  );

  async function save(item) {
    const out = await act.run(() =>
      api("/api/admin/sign-results", {
        body: { uid: item.uid, session: item.session, term: item.term, headRemark: draft },
      })
    );
    if (out) {
      setItems((list) => list.filter((i) => keyOf(i) !== keyOf(item)));
      setOpen(null);
      setPreview(null);
      setDraft("");
    }
  }

  return (
    <section className="form">
      <h2>Sign Results</h2>
      <p className="field-note">
        Results that have been uploaded but carry no Head Teacher&rsquo;s remark yet. Write the
        remark and it is added to the result — with the signature from Settings — and the row
        leaves this list. Results that already have a remark never appear here.
      </p>

      <div className="portal-filters">
        <div className="field">
          <label htmlFor="sign-search">Search by pupil, class or session</label>
          <input
            id="sign-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. Ada, Year 3, 2026/2027"
          />
        </div>
        <div className="field">
          <span className="field-note">&nbsp;</span>
          <div className="panel-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
              Refresh
            </button>
          </div>
        </div>
      </div>

      <p className="portal-count">
        {rows.length} result{rows.length === 1 ? "" : "s"} waiting for a remark
      </p>

      {act.error && <Notice kind="error">{act.error}</Notice>}

      {rows.length === 0 ? (
        <Notice kind="success">
          {items.length === 0
            ? "Every uploaded result has a Head Teacher's remark."
            : "No results match that search."}
        </Notice>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Pupil</th>
                <th>Class</th>
                <th>Campus</th>
                <th>Term / session</th>
                <th>Uploaded</th>
                <th><span className="sr-only">Remark</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => {
                const id = keyOf(item);
                const isOpen = open === id;
                return (
                  <SignRow
                    key={id}
                    item={item}
                    open={isOpen}
                    draft={draft}
                    preview={preview}
                    busy={act.busy}
                    onOpen={() => openRow(item)}
                    onDraft={setDraft}
                    onSave={() => save(item)}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const keyOf = (i) => `${i.uid}|${i.session}|${i.term}`;

function SignRow({ item, open, draft, preview, busy, onOpen, onDraft, onSave }) {
  const when = item.uploadedAt
    ? new Date(item.uploadedAt).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" })
    : "–";
  const shown = preview && preview.key === keyOf(item) ? preview : null;

  return (
    <>
      <tr
        className="row-link"
        aria-expanded={open}
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen();
          }
        }}
      >
        <td>
          <strong>{item.name || <span className="muted">Not set</span>}</strong>
        </td>
        <td>{item.class || "–"}</td>
        <td>{site.campuses.find((c) => c.id === item.campus)?.state || item.campus || "–"}</td>
        <td>{TERM_LABEL[item.term] || item.term}, {item.session}</td>
        <td>{when}</td>
        <td className="row-link-toggle">
          {open ? "Close" : "Add remark"}
          <span aria-hidden="true">{open ? " ▲" : " ▼"}</span>
        </td>
      </tr>

      {open && (
        <tr className="row-detail">
          <td colSpan={6}>
            <div className="outstanding-detail">
              <p className="field-note">
                Head Teacher&rsquo;s remark for {item.name || "this pupil"} —{" "}
                {TERM_LABEL[item.term] || item.term}, {item.session}
                {item.class ? `, ${item.class}` : ""}.
              </p>

              {/* The result itself, right above the remark box: what the sheet
                  shows today, so the remark is written with the pupil's
                  scores, comments and ratings in view. */}
              <div className="sign-preview">
                <p className="field-note">
                  The result as it stands now, before your remark is added:
                </p>
                {!shown ? null : shown.error ? (
                  <Notice kind="error">{shown.error}</Notice>
                ) : !shown.data ? (
                  <Loading what="Loading this result" />
                ) : (
                  <ResultSheet
                    session={item.session}
                    term={item.term}
                    name={shown.data.name}
                    email={shown.data.email}
                    result={shown.data.result}
                    signature={shown.data.signature}
                    passport={shown.data.passport}
                  />
                )}
              </div>

              <div className="field">
                <label htmlFor={`remark-${keyOf(item)}`}>Head Teacher&rsquo;s remark</label>
                <textarea
                  id={`remark-${keyOf(item)}`}
                  rows={3}
                  maxLength={600}
                  value={draft}
                  onChange={(e) => onDraft(e.target.value)}
                  placeholder="e.g. A hard-working pupil. Keep it up."
                />
              </div>
              <div className="panel-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy || !draft.trim()}
                  onClick={onSave}
                >
                  {busy ? "Saving…" : "Add remark to result"}
                </button>
                <Link className="btn btn-outline btn-sm" href={`/portal/admin/user/${item.uid}`}>
                  Open pupil
                </Link>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
