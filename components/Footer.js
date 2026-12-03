import Link from "next/link";
import Image from "next/image";
import { site, telHref, formatPhone, mapHref } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="site-footer">
      {/* thin gold ribbon seam, echoing the hero */}
      <svg className="footer-ribbon" viewBox="0 0 1440 28" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M0 4 Q720 40 1440 4" fill="none" stroke="var(--gold)" strokeWidth="6" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="wrap footer-main">
        <div className="footer-brand">
          <span className="footer-crest">
            <Image src="/crest-mark.png" alt={`${site.name} crest`} width={419} height={328} />
          </span>
          <p className="footer-motto">{site.motto}</p>
          <p className="footer-blurb">
            Kindergarten, nursery and primary education in Lagos and Ogun State, since {site.founded}.
          </p>
        </div>

        <div>
          <h2>Explore</h2>
          <ul className="footer-list">
            {site.nav.map((item) => (
              <li key={item.href}><Link href={item.href}>{item.label}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h2>Campuses</h2>
          <ul className="footer-list">
            {site.campuses.map((c) => (
              <li key={c.id}>
                <address>
                  <strong>{c.state}</strong>
                  <a href={mapHref(c.mapQuery)} target="_blank" rel="noopener noreferrer">
                    {c.lines.join(", ")}
                  </a>
                </address>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2>Talk to us</h2>
          <ul className="footer-list">
            {site.phones.map((p) => (
              <li key={p}><a href={telHref(p)}>{formatPhone(p)}</a></li>
            ))}
            <li><a href={`mailto:${site.email}`}>{site.email}</a></li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="wrap">
          <p>
            © Since {site.founded}, {site.name}. All rights reserved. ·{" "}
            <Link href="/sitemap">Sitemap</Link>
          </p>
          <p>
            Developed by{" "}
            <a href={site.developer.url} target="_blank" rel="noopener noreferrer">
              {site.developer.name} ↗<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
