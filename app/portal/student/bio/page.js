"use client";

// First sign-in for a student: bio data must be filled before anything else.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/firebase";
import { usePortal, PortalShell, Loading, Notice, useAction } from "@/components/portal/PortalShell";

export default function StudentBio() {
  const router = useRouter();
  const { me, loading, error } = usePortal("student");
  const act = useAction();

  useEffect(() => {
    if (me?.bioComplete) router.replace("/portal/student");
  }, [me?.bioComplete, router]);

  if (loading) return <section className="section"><div className="wrap"><Loading /></div></section>;
  if (error) return <section className="section"><div className="wrap"><Notice kind="error">{error}</Notice></div></section>;
  if (me?.bioComplete) return null;

  async function onSubmit(e) {
    e.preventDefault();
    const bio = Object.fromEntries(new FormData(e.currentTarget).entries());
    const out = await act.run(() => api("/api/student/bio", { method: "PUT", body: { bio } }));
    if (out) router.replace("/portal/student");
  }

  return (
    <PortalShell
      me={me}
      title="Welcome to Premavic"
      subtitle="Before you continue, please fill in the pupil's details."
    >
      <form className="form portal-narrow" onSubmit={onSubmit} noValidate>
        <h2>Bio data</h2>
        <p className="field-note">
          Please check everything carefully. Once saved, only the school office can change it.
        </p>
        {(me?.bioFields || []).map((f) => {
          const saved = String(me?.bio?.[f.id] ?? "").trim();
          return (
            <div className="field" key={f.id}>
              <label htmlFor={`bio-${f.id}`}>
                {f.label} {!f.required && !saved && <span className="hint">(optional)</span>}
                {saved && <span className="hint">(saved)</span>}
              </label>
              {f.type === "textarea" ? (
                <textarea
                  id={`bio-${f.id}`}
                  name={saved ? undefined : f.id}
                  required={f.required && !saved}
                  defaultValue={saved}
                  readOnly={!!saved}
                />
              ) : (
                <input
                  id={`bio-${f.id}`}
                  name={saved ? undefined : f.id}
                  type={f.type}
                  required={f.required && !saved}
                  defaultValue={saved}
                  readOnly={!!saved}
                  autoComplete={f.id === "fullName" ? "name" : "off"}
                />
              )}
            </div>
          );
        })}
        {act.error && <p className="form-status" data-state="error" role="alert">{act.error}</p>}
        <button type="submit" className="btn btn-primary" disabled={act.busy}>
          {act.busy ? "Saving…" : "Save and continue"}
        </button>
      </form>
    </PortalShell>
  );
}
