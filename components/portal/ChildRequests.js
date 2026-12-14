"use client";

// Staff and admin: children that parents have asked to add. Approve to file
// the child on the parent's account, or delete the request. Staff only ever
// see requests for their assigned classrooms; admins see them all.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { useAction, Loading, Notice } from "@/components/portal/PortalShell";
import { classroomLabel } from "@/lib/academic";
import { site } from "@/lib/site";

export default function ChildRequests() {
  const [requests, setRequests] = useState(null);
  const [classrooms, setClassrooms] = useState(undefined); // null = admin (all)
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const act = useAction();

  async function load() {
    try {
      const d = await api("/api/requests", { method: "GET" });
      setRequests(d.requests);
      setClassrooms(d.classrooms ?? null);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function decide(r, action) {
    if (action === "delete" && !confirm(`Delete the request for ${r.name || "this child"}?`)) return;
    setNote("");
    const out = await act.run(() => api(`/api/requests/${r.id}`, { method: "POST", body: { action } }));
    if (out) {
      setNote(action === "approve" ? `${r.name} has been added to the account.` : "The request was deleted.");
      load();
    }
  }

  if (error) return <Notice kind="error">{error}</Notice>;
  if (!requests) return <Loading what="Loading requests" />;

  return (
    <section className="form">
      <h2>Children waiting for approval</h2>
      <p className="field-note">
        Parents add their children from their own dashboard. Approve a child to place them in
        the class they asked for, or delete the request.
        {Array.isArray(classrooms) &&
          (classrooms.length
            ? ` You only see requests for your assigned classrooms: ${classrooms
                .map((room) => classroomLabel(room, site.campuses))
                .join(" · ")}. Requests for other classes are handled by an administrator.`
            : " You are not assigned any classrooms yet, so there is nothing here for you to decide. An administrator can decide every request.")}
      </p>

      {act.error && <Notice kind="error">{act.error}</Notice>}
      {note && <p className="form-status" data-state="success" role="status">{note}</p>}

      {requests.length === 0 ? (
        <Notice>
          {Array.isArray(classrooms) ? "No requests waiting for your classrooms." : "No requests waiting."}
        </Notice>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Child</th>
                <th>Parent account</th>
                <th>Class</th>
                <th>Campus</th>
                <th><span className="sr-only">Decide</span></th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td>{r.name || <span className="muted">Not set</span>}</td>
                  <td className="cell-email">{r.parentEmail}</td>
                  <td>{r.class}</td>
                  <td>{site.campuses.find((c) => c.id === r.campus)?.state || r.campus}</td>
                  <td>
                    <div className="panel-actions">
                      <button type="button" className="btn btn-primary btn-sm" disabled={act.busy} onClick={() => decide(r, "approve")}>
                        Approve
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" disabled={act.busy} onClick={() => decide(r, "delete")}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
