"use client";

// The only way into the portal. Sign-in only — no sign-up anywhere.
// Accounts are created by an administrator.

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn, watchUser, api, firebaseReady, portalHint, setPortalHint } from "@/lib/firebase";
import { HOME_FOR } from "@/components/portal/PortalShell";

const destination = (me) =>
  me.mustChangePassword ? "/portal/account" : HOME_FOR[me.role] || "/portal";

export default function SignIn() {
  const router = useRouter();
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // "checking" until Firebase says whether anyone is signed in. The page is
  // pre-rendered in this state too, so the form never flashes up for someone
  // who is about to be sent to their dashboard.
  const [phase, setPhase] = useState("checking"); // checking | redirecting | form

  useEffect(() => {
    if (!firebaseReady) {
      setPhase("form");
      return;
    }

    // Signed in before on this device? Start loading the dashboard at once,
    // while Firebase is still restoring the session.
    const hint = portalHint();
    if (hint?.role && HOME_FOR[hint.role]) router.prefetch(HOME_FOR[hint.role]);

    return watchUser(async (user) => {
      if (!user) {
        setPortalHint(null);
        setPhase("form");
        return;
      }
      setPhase("redirecting");

      // Same person as last time: go straight there. The dashboard does its
      // own checks (password) and redirects again if it needs to.
      if (hint?.uid === user.uid && HOME_FOR[hint.role]) {
        router.replace(HOME_FOR[hint.role]);
        return;
      }

      try {
        const me = await api("/api/me", { method: "GET" });
        setPortalHint({ uid: me.uid, role: me.role });
        router.replace(destination(me));
      } catch (err) {
        setError(err.message);
        setPhase("form");
      }
    });
  }, [router]);

  async function onSubmit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    try {
      await signIn(form.get("email"), form.get("password"));
      // The effect above picks it up and redirects.
    } catch (err) {
      const code = err?.code || "";
      setError(
        code.includes("invalid-credential") ||
          code.includes("wrong-password") ||
          code.includes("user-not-found")
          ? "That email and password do not match an account."
          : code.includes("too-many-requests")
            ? "Too many attempts. Please wait a few minutes and try again."
            : code.includes("user-disabled")
              ? "This account has been disabled. Please contact the school office."
              : err.message || "Could not sign you in."
      );
      setState("idle");
    }
  }

  if (!firebaseReady) {
    return (
      <section className="section">
        <div className="wrap portal-narrow">
          <h1>Portal</h1>
          <p className="notice notice-warn">
            The portal is not connected yet. Please check back shortly.
          </p>
        </div>
      </section>
    );
  }

  // Nothing of the sign-in page is shown until we know it is needed, so a
  // signed-in user never sees it flash before their dashboard.
  if (phase !== "form") {
    return (
      <section className="section">
        <div className="wrap portal-narrow portal-waiting">
          <p className="portal-loading" role="status">
            {phase === "redirecting" ? "Opening your dashboard…" : "Checking your sign-in…"}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="wrap portal-narrow">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <span aria-current="page">Portal</span></nav>
        <h1>Sign in to the portal</h1>
        <p className="portal-lede">
          For students and parents, staff and administrators. Accounts are created by the
          school &mdash; there is no sign-up here. If you do not have one, please contact
          the school office.
        </p>

        <form className="form" onSubmit={onSubmit} noValidate>
          <h2>Your details</h2>

          <div className="field">
            <label htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" autoComplete="email" required />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
            />
            <label className="password-toggle" htmlFor="show-password">
              <input
                id="show-password"
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
              />
              Show password
            </label>
          </div>

          {error && <p className="form-status" data-state="error" role="alert">{error}</p>}

          <button type="submit" className="btn btn-primary" disabled={state === "sending"}>
            {state === "sending" ? "Signing in…" : "Sign in"}
          </button>

          <p className="field-note">
            Forgotten your password? The school office can issue a new one.
          </p>
        </form>
      </div>
    </section>
  );
}
