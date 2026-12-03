// Human-readable sitemap at /sitemap: the whole site as a tree, homepage at
// the root and every page (and its main sections) underneath.
// Search engines read /sitemap.xml (app/sitemap.js); this page is for people,
// and gives crawlers one more set of plain links to follow.

import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import { getAlbums } from "@/lib/gallery";
import { site } from "@/lib/site";

export const metadata = {
  title: "Sitemap",
  description: `Every page on the ${site.name} website, from the homepage to admissions, programmes, the gallery and the parent portal.`,
  alternates: { canonical: "/sitemap" },
};

const base = site.url.replace(/\/$/, "");
const full = (href) => `${base}${href === "/" ? "" : href}`;

function tree() {
  const albums = getAlbums();
  return [
    {
      href: "/about",
      label: "About us",
      note: "Our story, our values and how we teach.",
      children: [
        { href: "/about#story", label: "Our story" },
        { href: "/about#home-away", label: "A home away from home" },
        { href: "/about#role-models", label: "What we mean by role models" },
        { href: "/about#zero-bullying", label: "Confident Stars, zero bullying" },
        { href: "/about#how-we-teach", label: "How we teach" },
        { href: "/about#where-next", label: "Where our pupils go next" },
        { href: "/about#promise", label: "Our promise to parents" },
      ],
    },
    {
      href: "/programmes",
      label: "Programmes",
      note: "Kindergarten, nursery and primary, ages 2 to 11.",
      children: [
        { href: "/programmes#kindergarten", label: "Kindergarten" },
        { href: "/programmes#nursery", label: "Nursery" },
        { href: "/programmes#primary", label: "Primary" },
      ],
    },
    {
      href: "/admissions",
      label: "Admissions",
      note: "How to apply, from first enquiry to the first day.",
      children: [
        { href: "/admissions#how-it-works", label: "How admission works" },
        { href: "/admissions#apply", label: "Apply online" },
      ],
    },
    {
      href: "/gallery",
      label: "Gallery",
      note: "Photos from life at both campuses.",
      children: albums.map((a) => ({ href: `/gallery#${a.id}`, label: a.title })),
    },
    {
      href: "/contact",
      label: "Contact",
      note: "Phone, email, campus addresses and visits.",
      children: [
        { href: "/contact#call", label: "Call us" },
        { href: "/contact#email-us", label: "Email" },
        { href: "/contact#campuses", label: "Visit a campus" },
        { href: "/contact#visit", label: "Book a school visit" },
      ],
    },
  ];
}

export default function SitemapPage() {
  const pages = tree();

  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <p className="crumbs"><Link href="/">Home</Link> / Sitemap</p>
          <h1>{site.name}</h1>
          <p>Every page on our website, in one place.</p>
        </div>
        <Ribbon below="var(--paper)" />
      </section>

      <section className="section">
        <div className="wrap">
          <nav aria-label="Sitemap" className="sitemap">
            <ul className="sitemap-tree">
              <li className="sitemap-root">
                <Link href="/" className="sitemap-page">
                  <span className="sitemap-title">Home</span>
                  <span className="sitemap-url">{full("/")}</span>
                </Link>
                <p className="sitemap-note">{`${site.motto}. ${site.tagline}.`}</p>

                <ul>
                  {pages.map((p) => (
                    <li key={p.href}>
                      <Link href={p.href} className="sitemap-page">
                        <span className="sitemap-title">{p.label}</span>
                        <span className="sitemap-url">{full(p.href)}</span>
                      </Link>
                      {p.note && <p className="sitemap-note">{p.note}</p>}
                      {p.children?.length > 0 && (
                        <ul>
                          {p.children.map((c) => (
                            <li key={c.href}>
                              <Link href={c.href} className="sitemap-section">{c.label}</Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            </ul>

            <div className="sitemap-more">
              <h2>More</h2>
              <ul className="sitemap-tree">
                <li>
                  <Link href="/portal" className="sitemap-page">
                    <span className="sitemap-title">Portal sign-in</span>
                    <span className="sitemap-url">{full("/portal")}</span>
                  </Link>
                  <p className="sitemap-note">
                    For pupils, parents and staff. Accounts are created by the school.
                  </p>
                </li>
                <li>
                  <a href="/sitemap.xml" className="sitemap-page">
                    <span className="sitemap-title">XML sitemap</span>
                    <span className="sitemap-url">{full("/sitemap.xml")}</span>
                  </a>
                  <p className="sitemap-note">The same list, in the format search engines read.</p>
                </li>
              </ul>
            </div>
          </nav>
        </div>
      </section>
    </>
  );
}
