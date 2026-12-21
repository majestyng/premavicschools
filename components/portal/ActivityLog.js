"use client";

// Staff and admin: every result upload or update, newest first. Written on the
// server when a result is saved, so the entry always matches what was stored.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { Loading, Notice } from "@/components/portal/PortalShell";
import { site } from "@/lib/site";

const ACTION_LABEL = { uploaded: "Uploaded Result", updated: "Updated Result" };
const TERM_LABEL = { "1st": "1st term", "2nd": "2nd term", "3rd": "3rd term" };
const ROLE_LABEL = { staff: "Staff", admin: "Admin" };

export default function ActivityLog() {
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const d = await api("/api/activity-logs", { method: "GET" });
      setLogs(d.logs);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  if (error) return <Notice kind="error">{error}</Notice>;
  if (!logs) return <Loading what="Loading activity" />;

  return (
    <section className="form activity-logs">
      <h2>Activity logs</h2>
      <p className="field-note">
        Who uploaded or updated a result, for which pupil, and when. Newest first.
      </p>

      <div className="panel-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
          Refresh
        </button>
      </div>

      {logs.length === 0 ? (
        <Notice>No result activity yet.</Notice>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Student</th>
                <th className="log-opt">Class</th>
                <th className="log-opt">Campus</th>
                <th>Term / session</th>
                <th>By</th>
                <th className="log-opt">Role</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((r) => (
                <tr key={r.id}>
                  <td className="log-when">
                    {r.at ? (
                      <>
                        <span>{new Date(r.at).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" })}</span>
                        <span className="log-time">
                          {new Date(r.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </>
                    ) : "–"}
                  </td>
                  <td>
                    <span className={`pill ${r.action === "uploaded" ? "pill-on" : "pill-wait"}`}>
                      {ACTION_LABEL[r.action] || r.action}
                    </span>
                  </td>
                  <td>
                    {r.studentName || <span className="muted">Not set</span>}
                    {r.studentUid && <span className="muted log-uid"> · {r.studentUid}</span>}
                  </td>
                  <td className="log-opt">{r.class || <span className="muted">–</span>}</td>
                  <td className="log-opt">{site.campuses.find((c) => c.id === r.campus)?.state || r.campus || "–"}</td>
                  <td>
                    {TERM_LABEL[r.term] || r.term || "–"}
                    {r.session ? `, ${r.session}` : ""}
                  </td>
                  <td className="cell-email">
                    {r.actorName ? `${r.actorName} · ` : ""}
                    {r.actorEmail || "–"}
                  </td>
                  <td className="log-opt">{ROLE_LABEL[r.actorRole] || r.actorRole || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
