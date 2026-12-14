"use client";

// Parent: the children on this account. Switch between them, see what is
// waiting for approval, and ask for another child to be added. Staff or admin
// approve each new child before they are placed in a class.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";
import { site } from "@/lib/site";

export default function ChildrenPanel({ selfId, selfName, active, onSelect, showSelf = true, startOpen = false }) {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [adding, setAdding] = useState(startOpen);
  const [note, setNote] = useState("");
  const act = useAction();

  async function load() {
    try {
      setData(await api("/api/student/children", { method: "GET" }));
    } catch (e) {
      setLoadError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  // If the chosen child is no longer on the account (removed by the school),
  // fall back to the account holder instead of failing every request.
  useEffect(() => {
    if (!data) return;
    if (active === selfId || data.children.some((c) => c.id === active)) return;
    // A parent-only account with no children is already on its empty state.
    if (!showSelf && !data.children.length) return;
    onSelect(showSelf ? selfId : data.children[0]?.id || null);
  }, [data, active, selfId, onSelect, showSelf]);

  async function cancel(id) {
    if (!confirm("Cancel this request?")) return;
    const out = await act.run(() => api(`/api/student/children/${id}`, { method: "DELETE" }));
    if (out) load();
  }

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form).entries());
    const bio = {};
    for (const field of data.bioFields) bio[field.id] = f[`bio_${field.id}`] ?? "";
    bio.fullName = f.fullName || "";
    const out = await act.run(() =>
      api("/api/student/children", { body: { bio, class: f.class, campus: f.campus } })
    );
    if (out) {
      form.reset();
      setAdding(false);
      setNote("Thank you. The school will confirm the child's place shortly.");
      load();
    }
  }

  if (loadError) return <section className="panel"><Notice kind="error">{loadError}</Notice></section>;
  if (!data) return <section className="panel"><Loading what="Loading your children" /></section>;

  const selfActive = active === selfId;

  return (
    <section className="panel">
      <h2>My children</h2>
      <p className="field-note">
        Choose a child to see their results, fees and PIN. Add another child with the button below.
        The school approves each new child before they are placed in a class.
      </p>

      <div className="gallery-toggle" role="group" aria-label="Choose a child" style={{ justifyContent: "flex-start" }}>
        {showSelf && (
          <button type="button" className="gallery-chip" aria-selected={selfActive} onClick={() => onSelect(selfId)}>
            {selfName || "My account"}
          </button>
        )}
        {data.children.map((c) => (
          <button
            key={c.id}
            type="button"
            className="gallery-chip"
            aria-selected={active === c.id}
            onClick={() => onSelect(c.id)}
          >
            {c.name || "Child"}{c.class ? ` · ${c.class}` : ""}
          </button>
        ))}
      </div>

      {data.requests.length > 0 && (
        <div className="notice notice-warn" role="status" style={{ marginTop: "1rem" }}>
          <p><strong>Waiting for approval:</strong></p>
          <ul className="plain-list">
            {data.requests.map((r) => (
              <li key={r.id}>
                {r.name} · {r.class}{" "}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => cancel(r.id)} disabled={act.busy}>
                  Cancel request
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {act.error && <Notice kind="error">{act.error}</Notice>}
      {note && <p className="form-status" data-state="success" role="status">{note}</p>}

      {!adding ? (
        <div className="panel-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setAdding(true)}>
            Add another child
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
            Refresh
          </button>
        </div>
      ) : (
        <form className="form" onSubmit={onSubmit} noValidate style={{ marginTop: "1.5rem" }}>
          <h3>Add a child</h3>
          <div className="field">
            <label htmlFor="child-name">Full name</label>
            <input id="child-name" name="fullName" type="text" required />
          </div>
          {data.bioFields.map((field) => (
            <div className="field" key={field.id}>
              <label htmlFor={`child-${field.id}`}>
                {field.label}{field.required ? "" : <span className="hint"> (optional)</span>}
              </label>
              {field.type === "textarea" ? (
                <textarea id={`child-${field.id}`} name={`bio_${field.id}`} rows={3} required={field.required} />
              ) : (
                <input
                  id={`child-${field.id}`}
                  name={`bio_${field.id}`}
                  type={field.type}
                  required={field.required}
                />
              )}
            </div>
          ))}
          <div className="form-row">
            <div className="field">
              <label htmlFor="child-class">Class</label>
              <select id="child-class" name="class" required defaultValue="KG 1">
                {data.classes.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="child-campus">Campus</label>
              <select id="child-campus" name="campus" required defaultValue={site.campuses[0].id}>
                {site.campuses.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.state}</option>)}
              </select>
            </div>
          </div>
          {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
          <div className="panel-actions">
            <button type="submit" className="btn btn-primary" disabled={act.busy}>
              {act.busy ? "Sending…" : "Send for approval"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)} disabled={act.busy}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
