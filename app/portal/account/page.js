"use client";

// My account — any role. Change your own password.
// Also where someone still on the password they were given is sent.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePortal, PortalShell, PortalMessage, Loading, Notice, HOME_FOR } from "@/components/portal/PortalShell";
import PasswordForm from "@/components/portal/PasswordForm";

export default function Account() {
  const router = useRouter();
  const { me, loading, error, refresh } = usePortal();

  async function onChanged() {
    await refresh();
    // First sign-in is finished: go straight to the dashboard, where a new
    // parent adds their children.
    router.replace(HOME_FOR[me?.role] || "/portal");
  }

  if (loading) return <section className="section"><div className="wrap"><Loading /></div></section>;
  if (error) return <PortalMessage kind="error">{error}</PortalMessage>;

  return (
    <PortalShell me={me} title="My account" subtitle={me?.email}>
      {me?.mustChangePassword ? (
        <Notice kind="warn">
          You are still using the password you were given. Please choose your own before
          using the portal.
        </Notice>
      ) : (
        <p className="portal-back">
          <Link href={HOME_FOR[me?.role] || "/portal"}>&larr; Back to dashboard</Link>
        </p>
      )}

      <div className="panel portal-narrow">
        <PasswordForm me={me} onChanged={onChanged} />
      </div>
    </PortalShell>
  );
}
