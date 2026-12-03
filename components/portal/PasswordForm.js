"use client";

// Change your own password. Used on every dashboard and on My account, so
// nobody has to hunt for it.
//
// The change goes through the server (/api/account/password), which verifies
// the current password and then clears the "must change" lock. The browser
// cannot clear that lock on its own.

import { useId, useState } from "react";
import { api, signIn } from "@/lib/firebase";

export default function PasswordForm({ me, onChanged, heading = "Change password" }) {
  const id = useId(); // unique field ids, so two copies on a page still work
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
      setMsg("Your password has been changed. Use it next time you sign in.");
      onChanged?.();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-plain" onSubmit={onSubmit} noValidate>
      {heading && <h2>{heading}</h2>}
      <div className="field">
        <label htmlFor={`${id}-current`}>Current password</label>
        <input
          id={`${id}-current`}
          name="current"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor={`${id}-next`}>
            New password <span className="hint">(8+ characters)</span>
          </label>
          <input
            id={`${id}-next`}
            name="next"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-confirm`}>Confirm new password</label>
          <input
            id={`${id}-confirm`}
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
          />
        </div>
      </div>
      {err && <p className="form-status" data-state="error" role="alert">{err}</p>}
      {msg && <p className="form-status" data-state="success" role="status">{msg}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}
