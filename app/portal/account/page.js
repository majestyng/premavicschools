"use client";

// My account — any role. Change your own password.
//
// The change goes through the server (/api/account/password), which verifies
// the current password and then clears the "must change" lock. The browser
// cannot clear that lock on its own.

import { useState } from "react";
import Link from "next/link";
import { api, signIn } from "@/lib/firebase";
import { usePortal, PortalShell, Loading, Notice, HOME_FOR } from "@/components/portal/PortalShell";

export default function Account() {
  const { me, loading, error, refresh } = usePortal();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const currentPassword = f.get("current");
    const newPassword = f.get("next");
    setMsg("");
    setErr("");

    if (String(newPassword).length < 8) {
      return setErr("Your new password must be at least 8 characters.");
    }
    if (newPassword !== f.get("confirm")) {
      return setErr("The two new passwords do not match.");
    }

    setBusy(true);
    try {
      await api("/api/account/password", { body: { currentPassword, newPassword } });
      form.reset();
      // Changing a password signs out every session, this one included.
      // Sign straight back in with the new password so the user stays put.
      await signIn(me.email, newPassword);
      setMsg("Your password has been changed.");
      refresh();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <section className="section"><div className="wrap"><Loading /></div></section>;
  if (error) return <section className="section"><div className="wrap"><Notice kind="error">{error}</Notice></div></section>;

  const forced = me?.mustChangePassword;

  return (
    <PortalShell me={me} title="My account" subtitle={me?.email}>
      {forced ? (
        <Notice kind="warn">
          You are still using the password you were given. Please choose your own before
          using the portal.
        </Notice>
      ) : (
        <p className="portal-back">
          <Link href={HOME_FOR[me?.role] || "/portal"}>&larr; Back to dashboard</Link>
        </p>
      )}

      <form className="form portal-narrow" onSubmit={onSubmit} noValidate>
        <h2>Change password</h2>
        <div className="field">
          <label htmlFor="current">Current password</label>
          <input id="current" name="current" type="password" autoComplete="current-password" required />
        </div>
        <div className="form-row">
          <div className="field">
            <label htmlFor="next">New password <span className="hint">(8+ characters)</span></label>
            <input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required />
          </div>
          <div className="field">
            <label htmlFor="confirm">Confirm new password</label>
            <input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
          </div>
        </div>
        {err && <p className="form-status" data-state="error" role="alert">{err}</p>}
        {msg && <p className="form-status" data-state="success" role="status">{msg}</p>}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Change password"}
        </button>
      </form>
    </PortalShell>
  );
}
