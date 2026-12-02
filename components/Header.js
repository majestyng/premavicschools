"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { site, telHref, formatPhone } from "@/lib/site";
import { watchUser, signOut } from "@/lib/firebase";

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  // Know whether someone is signed in, so the menu can offer Log out.
  useEffect(() => watchUser((u) => setSignedIn(Boolean(u))), []);

  async function logOut() {
    await signOut();
    router.replace("/portal");
  }

  // close the mobile menu after navigating
  useEffect(() => setOpen(false), [pathname]);

  // close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isCurrent = (href) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <div className="utility">
        <div className="wrap">
          <div className="utility-contact">
            <a href={telHref(site.phones[0])}>Call {formatPhone(site.phones[0])}</a>
            <a className="u-email" href={`mailto:${site.email}`}>{site.email}</a>
          </div>
          <p className="utility-motto">{site.motto}</p>
        </div>
      </div>

      <header className="site-header">
        <div className="wrap">
          <Link href="/" className="brand" aria-label={`${site.name} home`}>
            <Image src="/crest-mark.png" alt="" width={419} height={328} priority />
            <span>
              <span className="brand-name">{site.name}</span>
              <span className="brand-sub">Kindergarten, nursery &amp; primary</span>
            </span>
          </Link>

          <button
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="bars" aria-hidden="true"><span /></span>
            Menu
          </button>

          <nav id="site-nav" className="nav" aria-label="Main" data-open={open}>
            <ul className="nav-list">
              {site.nav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="nav-link"
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            {signedIn ? (
              <>
                <Link href="/portal" className="btn btn-outline">
                  My portal
                </Link>
                <button type="button" className="btn btn-logout" onClick={logOut}>
                  Log out
                </button>
              </>
            ) : (
              <Link href="/portal" className="btn btn-outline">
                Portal
              </Link>
            )}
            <Link href="/admissions#apply" className="btn btn-primary">
              Apply now
            </Link>
          </nav>
        </div>
      </header>
    </>
  );
}
