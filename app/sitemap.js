// XML sitemap for search engines, served at /sitemap.xml.
// Next builds this from the array below, using site.url as the base, so every
// URL is an absolute HTTPS address on the one canonical domain.
//
// Only public, indexable pages belong here. The portal (/portal and everything
// under it) is noindex and sign-in only, and the API is not a page at all, so
// neither is listed. To add a page, add a folder under app/ and one line here.
//
// lastmod comes from the page file's own last change (its git commit date is
// not available at build time, but the file's mtime is), so a page that has
// not changed does not keep claiming to be fresh.

import fs from "node:fs";
import path from "node:path";
import { site } from "@/lib/site";

const BASE = site.url.replace(/\/$/, "");

// path -> the file that renders it, so lastmod can follow the real content.
const PAGES = [
  { path: "/", file: "app/page.js", priority: 1.0, changeFrequency: "weekly" },
  { path: "/about", file: "app/about/page.js", priority: 0.9, changeFrequency: "monthly" },
  { path: "/programmes", file: "app/programmes/page.js", priority: 0.9, changeFrequency: "monthly" },
  { path: "/admissions", file: "app/admissions/page.js", priority: 0.9, changeFrequency: "weekly" },
  { path: "/gallery", file: "app/gallery/page.js", priority: 0.7, changeFrequency: "weekly" },
  { path: "/contact", file: "app/contact/page.js", priority: 0.8, changeFrequency: "monthly" },
  { path: "/sitemap", file: "app/sitemap/page.js", priority: 0.3, changeFrequency: "monthly" },
];

/** When this page's source last changed; today if that cannot be read. */
function lastModified(file) {
  try {
    return fs.statSync(path.join(process.cwd(), file)).mtime;
  } catch {
    return new Date();
  }
}

export default function sitemap() {
  return PAGES.map((p) => ({
    url: `${BASE}${p.path === "/" ? "" : p.path}`,
    lastModified: lastModified(p.file),
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
