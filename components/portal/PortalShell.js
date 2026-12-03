"use client";

// Shared plumbing for every portal page: knows who is signed in, sends them
// to the right dashboard, and refuses to render a page to the wrong role.

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { watchUser, api, signOut, firebaseReady, setPortalHint } from "@/lib/firebase";

export const HOME_FOR = {
  admin: "/portal/admin",
  staff: "/portal/staff",
  student: "/portal/student",
};

/**
 * Guard a portal page.
 * usePortal("admin") -> { me, loading, error, refresh }
 * `me` is null until loaded; the hook redirects anyone who should not be here.
 */
export function usePortal(expectedRole) {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api("/api/me", { method: "GET" });
      setMe(data);
      setPortalHint({ uid: data.uid, role: data.role });

      // A password still set by someone else is changed first: the server
      // refuses every other route until it is.
      if (data.mustChangePassword && window.location.pathname !== "/portal/account") {
        router.replace("/portal/account");
        return;
      }
      if (expectedRole && data.role !== expectedRole) {
        router.replace(HOME_FOR[data.role] || "/portal");
        return;
      }
      // A student who has not filled in their bio data goes there first.
      if (data.role === "student" && !data.bioComplete &&
          window.location.pathname !== "/portal/student/bio") {
        router.replace("/portal/student/bio");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [expectedRole, router]);

  useEffect(() => {
    if (!firebaseReady) {
      setLoading(false);
      setError("The portal is not configured yet.");
      return;
    }
    const stop = watchUser((user) => {
      if (!user) {
        setPortalHint(null);
        router.replace("/portal");
        return;
      }
      load();
    });
    return stop;
  }, [load, router]);

  return { me, loading, error, refresh: load, setMe };
}

export function PortalShell({ title, subtitle, me, children, nav }) {
  return (
    <div className="portal">
      <div className="wrap">
        <header className="portal-head">
          <div>
            <p className="portal-role">
              {me?.role === "admin" && "Administrator"}
              {me?.role === "staff" && "Staff"}
              {me?.role === "student" && "Student & parent"}
              {me?.session ? ` · ${me.session} session` : ""}
            </p>
            <h1>{title}</h1>
            {subtitle && <p className="portal-sub">{subtitle}</p>}
          </div>
          <div className="portal-actions">
            {me?.email && <span className="portal-who">{me.email}</span>}
            <Link href="/portal/account" className="btn btn-outline btn-sm">Change password</Link>
            <LogOutButton />
          </div>
        </header>

        {me?.mustChangePassword && (
          <p className="notice notice-warn">
            The portal is locked until you set a password of your own.
          </p>
        )}

        {nav && <nav className="portal-tabs">{nav}</nav>}

        {children}
      </div>
    </div>
  );
}

export function LogOutButton({ className = "btn btn-logout btn-sm" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await signOut();
        router.replace("/portal");
      }}
    >
      {busy ? "Logging out…" : "Log out"}
    </button>
  );
}

/**
 * Full-page message for when a dashboard can't load (an error, or the portal
 * locked). Still offers Log out, so nobody is stuck signed in.
 */
export function PortalMessage({ kind = "info", children }) {
  return (
    <section className="section">
      <div className="wrap">
        <Notice kind={kind}>{children}</Notice>
        <LogOutButton />
      </div>
    </section>
  );
}

export function Loading({ what = "Loading" }) {
  return <p className="portal-loading" role="status">{what}…</p>;
}

export function Notice({ kind = "info", children }) {
  if (!children) return null;
  return (
    <p className={`notice notice-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

/** A small wrapper for forms that call the API: handles busy and error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function run(fn, successMessage) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const out = await fn();
      if (successMessage) setMessage(successMessage);
      return out;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, message, setError, setMessage, run };
}
