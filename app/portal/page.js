"use client";

// The only way into the portal. Sign-in only — no sign-up anywhere.
// Accounts are created by an administrator.

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn, watchUser, api, firebaseReady } from "@/lib/firebase";
import { HOME_FOR } from "@/components/portal/PortalShell";

export default function SignIn() {
  const router = useRouter();
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(true);

  // Already signed in? Go straight to the right dashboard.
  useEffect(() => {
    if (!firebaseReady) {
      setChecking(false);
      return;
    }
    return watchUser(async (user) => {
      if (!user) {
        setChecking(false);
        return;
      }
      try {
        const me = await api("/api/me", { method: "GET" });
        router.replace(
          me.role === "student" && !me.bioComplete
            ? "/portal/student/bio"
            : HOME_FOR[me.role] || "/portal"
        );
      } catch {
        setChecking(false);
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

  return (
    <section className="section">
      <div className="wrap portal-narrow">
        <p className="crumbs"><Link href="/">Home</Link> / Portal</p>
        <h1>Sign in to the portal</h1>
        <p className="portal-lede">
          For students and parents, staff and administrators. Accounts are created by the
          school &mdash; there is no sign-up here. If you do not have one, please contact
          the school office.
        </p>

        {checking ? (
          <p className="portal-loading" role="status">Checking your sign-in…</p>
        ) : (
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
                type="password"
                autoComplete="current-password"
                required
              />
            </div>

            {error && <p className="form-status" data-state="error" role="alert">{error}</p>}

            <button type="submit" className="btn btn-primary" disabled={state === "sending"}>
              {state === "sending" ? "Signing in…" : "Sign in"}
            </button>

            <p className="field-note">
              Forgotten your password? The school office can issue a new one.
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
