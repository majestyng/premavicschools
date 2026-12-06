// Structured data (schema.org JSON-LD) and metadata helpers.
//
// Everything here is built from lib/site.js, which is the single source of
// truth for the school's details. Nothing is invented: no ratings, no
// accreditations, no opening hours, no social profiles, because the site does
// not state any. If those are added to lib/site.js later, they appear here.

import { site } from "@/lib/site";

export const BASE = site.url.replace(/\/$/, "");

/** An absolute URL for a site path: abs("/about") -> "https://…/about". */
export const abs = (path = "/") =>
  `${BASE}${path === "/" ? "" : path.startsWith("/") ? path : `/${path}`}`;

// Stable @id values, so the graph nodes can refer to each other instead of
// repeating the school's details on every page.
export const ORG_ID = `${BASE}/#school`;
export const SITE_ID = `${BASE}/#website`;

/** Postal address for one campus. */
function postalAddress(campus) {
  return {
    "@type": "PostalAddress",
    streetAddress: campus.lines.slice(0, -1).join(", ") || campus.lines[0],
    addressLocality: campus.lines[campus.lines.length - 1],
    addressRegion: campus.state,
    addressCountry: "NG",
  };
}

/** The school itself. The main campus is first; the rest are departments. */
export function organisationSchema() {
  const [main, ...others] = site.campuses;
  return {
    "@type": ["EducationalOrganization", "School"],
    "@id": ORG_ID,
    name: site.name,
    alternateName: site.motto,
    url: BASE,
    logo: { "@type": "ImageObject", url: abs("/crest.png"), width: 419, height: 410 },
    image: abs("/crest.png"),
    description:
      `${site.name} is a kindergarten, nursery and primary school with campuses in ` +
      `${site.campuses.map((c) => `${c.name.replace(" campus", "")}, ${c.state}`).join(" and ")}. ` +
      `${site.tagline}.`,
    slogan: site.motto,
    foundingDate: String(site.founded),
    email: site.email,
    telephone: site.phones.map((p) => `+234${p.replace(/^0/, "")}`),
    address: postalAddress(main),
    areaServed: [...new Set(site.campuses.map((c) => c.state))].map((state) => ({
      "@type": "AdministrativeArea",
      name: state,
    })),
    department: others.map((c) => ({
      "@type": ["EducationalOrganization", "School"],
      name: `${site.name} — ${c.name}`,
      address: postalAddress(c),
      telephone: `+234${site.phones[0].replace(/^0/, "")}`,
      email: site.email,
    })),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "admissions",
      telephone: `+234${site.phones[0].replace(/^0/, "")}`,
      email: site.email,
      areaServed: "NG",
      availableLanguage: "en",
    },
  };
}

/** The website, with the search action search engines look for. */
export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": SITE_ID,
    url: BASE,
    name: site.name,
    description: `${site.motto}. ${site.tagline}.`,
    publisher: { "@id": ORG_ID },
    inLanguage: "en-NG",
  };
}

/**
 * Breadcrumbs for one page. Pass the trail below the homepage:
 *   breadcrumbSchema([{ name: "About us", path: "/about" }])
 */
export function breadcrumbSchema(trail = []) {
  return {
    "@type": "BreadcrumbList",
    "@id": `${abs(trail[trail.length - 1]?.path || "/")}#breadcrumb`,
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((step, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: step.name,
      item: abs(step.path),
    })),
  };
}

/** One page, tied to the site and to its breadcrumbs. */
export function webPageSchema({ path, name, description, trail }) {
  const page = {
    "@type": "WebPage",
    "@id": `${abs(path)}#webpage`,
    url: abs(path),
    name,
    description,
    isPartOf: { "@id": SITE_ID },
    about: { "@id": ORG_ID },
    inLanguage: "en-NG",
    primaryImageOfPage: { "@type": "ImageObject", url: abs("/crest.png") },
  };
  if (trail?.length) page.breadcrumb = { "@id": `${abs(path)}#breadcrumb` };
  return page;
}

/**
 * The full JSON-LD graph for a page. One <script> per page, all nodes linked
 * by @id, which is what Google prefers over several loose blocks.
 *
 *   jsonLd({ path: "/about", name: "About us", description: "…",
 *            trail: [{ name: "About us", path: "/about" }] })
 */
export function jsonLd({ path = "/", name, description, trail = [], extra = [] }) {
  const graph = [organisationSchema(), websiteSchema()];
  if (name) graph.push(webPageSchema({ path, name, description, trail }));
  if (trail.length) graph.push(breadcrumbSchema(trail));
  graph.push(...extra);
  return { "@context": "https://schema.org", "@graph": graph };
}

/**
 * Page metadata with the canonical URL and Open Graph filled in, so no page
 * can quietly end up without them.
 */
export function pageMeta({ path, title, description, keywords }) {
  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} | ${site.name}`,
      description,
      url: abs(path),
      siteName: site.name,
      images: [{ url: abs("/crest.png"), width: 419, height: 410, alt: `${site.name} crest` }],
      locale: "en_NG",
      type: "website",
    },
    twitter: {
      card: "summary",
      title: `${title} | ${site.name}`,
      description,
      images: [abs("/crest.png")],
    },
  };
}
