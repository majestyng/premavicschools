// Human-readable sitemap at /sitemap: every page on the site, grouped the way
// a parent thinks about a school (who you are, what you teach, how to join).
// Search engines read /sitemap.xml (app/sitemap.js); this page is for people,
// and gives crawlers one more set of plain, descriptive links to follow.
//
// Only real pages and real sections are listed. Every link here points at an
// existing page or an id that exists on that page.

import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import { getAlbums } from "@/lib/gallery";
import { site } from "@/lib/site";
import StructuredData from "@/components/StructuredData";
import { pageMeta, abs } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/sitemap",
  title: "Sitemap",
  description:
    "Every page on the Premavic Schools website: school information, academics, admissions, gallery and contact details, in one place.",
  keywords: ["Premavic Schools sitemap", "Premavic Schools pages"],
});

function groups() {
  const albums = getAlbums();
  return [
    {
      id: "school",
      title: "School information",
      intro: "Who we are and what we stand for.",
      pages: [
        {
          href: "/",
          label: `${site.name} | ${site.motto}`,
          note: `${site.motto}. ${site.tagline}.`,
          children: [
            { href: "/#vision", label: "Our vision" },
            { href: "/#mission", label: "Our mission" },
            { href: "/#school-day", label: "A day at Premavic" },
            { href: "/#campuses", label: "Our two campuses" },
          ],
        },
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
      ],
    },
    {
      id: "academics",
      title: "Academics",
      intro: "From a child's first steps in school to the end of primary.",
      pages: [
        {
          href: "/programmes",
          label: "Programmes",
          note: "Kindergarten, nursery and primary, ages 2 to 11.",
          children: [
            { href: "/programmes#kindergarten", label: "Kindergarten (early years)" },
            { href: "/programmes#nursery", label: "Nursery" },
            { href: "/programmes#primary", label: "Primary education" },
          ],
        },
      ],
    },
    {
      id: "parents",
      title: "Parents & enquiries",
      intro: "Joining Premavic, seeing the school, and getting in touch.",
      pages: [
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
          note: "Photos of school life and activities at both campuses.",
          children: albums.map((a) => ({ href: `/gallery#${a.id}`, label: a.title })),
        },
        {
          href: "/contact",
          label: "Contact us",
          note: "Phone, email, campus addresses and visits.",
          children: [
            { href: "/contact#call", label: "Call us" },
            { href: "/contact#email-us", label: "Email" },
            { href: "/contact#campuses", label: "Visit a campus" },
            { href: "/contact#visit", label: "Book a school visit" },
          ],
        },
        {
          href: "/portal",
          label: "Parent, student & staff portal",
          note: "Check results and manage accounts. Accounts are created by the school.",
          children: [],
        },
      ],
    },
  ];
}

export default function SitemapPage() {
  const sections = groups();

  return (
    <>
      <StructuredData
        path="/sitemap"
        name="Sitemap"
        description={metadata.description}
        trail={[{ name: "Sitemap", path: "/sitemap" }]}
      />
      <section className="page-hero">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <span aria-current="page">Sitemap</span></nav>
          <h1>{site.name}</h1>
          <p>Every page on our website, in one place.</p>
        </div>
        <Ribbon below="var(--paper)" />
      </section>

      <section className="section">
        <div className="wrap">
          <nav aria-label="Sitemap" className="sitemap">
            <div className="sitemap-groups">
              {sections.map((g) => (
                <section key={g.id} className="sitemap-group" aria-labelledby={`sm-${g.id}`}>
                  <h2 id={`sm-${g.id}`}>{g.title}</h2>
                  <p className="sitemap-intro">{g.intro}</p>
                  <ul className="sitemap-tree">
                    {g.pages.map((p) => (
                      <li key={p.href}>
                        <Link href={p.href} className="sitemap-page">
                          <span className="sitemap-title">{p.label}</span>
                          <span className="sitemap-url">{abs(p.href)}</span>
                        </Link>
                        {p.note && <p className="sitemap-note">{p.note}</p>}
                        {p.children.length > 0 && (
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
                </section>
              ))}
            </div>

            <p className="sitemap-xml">
              For search engines: <a href="/sitemap.xml">{abs("/sitemap.xml")}</a>
            </p>
          </nav>
        </div>
      </section>
    </>
  );
}
