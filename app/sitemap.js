// XML sitemap for search engines, served at /sitemap.xml.
// Next builds this from the array below using site.url as the base.
//
// It lists the public pages only. The portal (/portal and everything under it)
// is deliberately left out — it is sign-in only and has nothing for a crawler.

import { site } from "@/lib/site";

export default function sitemap() {
  const base = site.url.replace(/\/$/, "");
  const now = new Date();

  // Every public page, with a rough sense of how important and how often it
  // changes. The gallery changes most; policy-style pages least.
  const pages = [
    { path: "/", priority: 1.0, changeFrequency: "weekly" },
    { path: "/about", priority: 0.8, changeFrequency: "monthly" },
    { path: "/programmes", priority: 0.8, changeFrequency: "monthly" },
    { path: "/admissions", priority: 0.9, changeFrequency: "monthly" },
    { path: "/gallery", priority: 0.7, changeFrequency: "weekly" },
    { path: "/contact", priority: 0.7, changeFrequency: "yearly" },
    { path: "/sitemap", priority: 0.3, changeFrequency: "yearly" },
  ];

  return pages.map((p) => ({
    url: `${base}${p.path}`,
    lastModified: now,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
