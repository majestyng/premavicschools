"use client";

// One passport photograph per student. Only staff (for their classroom) and
// admin can add, change or remove it. The photo is shrunk before it is saved,
// and it prints on the student's results.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";
import { shrinkPhoto } from "@/lib/passport";
import { useAction, Loading } from "@/components/portal/PortalShell";

export default function PassportEditor({ studentId, name }) {
  const [image, setImage] = useState(undefined); // undefined = loading, null = none
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const act = useAction();

  useEffect(() => {
    setImage(undefined);
    setError("");
    api(`/api/passports/${studentId}`, { method: "GET" })
      .then((d) => setImage(d.image))
      .catch((e) => setError(e.message));
  }, [studentId]);

  async function onFile(e) {
    setError("");
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const small = await shrinkPhoto(file);
      await api(`/api/passports/${studentId}`, { method: "PUT", body: { image: small } });
      setImage(small);
      act.setMessage("Passport photograph saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Remove this passport photograph?")) return;
    setBusy(true);
    try {
      await api(`/api/passports/${studentId}`, { method: "DELETE" });
      setImage(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="form passport-editor">
      <h2>Passport photograph{name ? ` · ${name}` : ""}</h2>
      <p className="field-note">
        One photograph per student. It is shrunk automatically to save space, and it prints on
        the student&rsquo;s result, whether downloaded or printed.
      </p>

      {image === undefined && !error && <Loading what="Loading photograph" />}

      {image && (
        <div className="passport-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={`Passport photograph of ${name || "the student"}`} />
        </div>
      )}
      {image === null && <p className="muted">No passport photograph yet.</p>}

      {error && <p className="form-status" data-state="error" role="alert">{error}</p>}
      {act.message && <p className="form-status" data-state="success" role="status">{act.message}</p>}

      <div className="panel-actions">
        <label className="btn btn-outline btn-sm">
          {busy ? "Saving…" : image ? "Change photograph" : "Add photograph"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={onFile}
            disabled={busy}
            style={{ display: "none" }}
          />
        </label>
        {image && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={remove} disabled={busy}>
            Remove
          </button>
        )}
      </div>
    </section>
  );
}
