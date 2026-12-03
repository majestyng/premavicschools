// robots.txt, served at /robots.txt.
// Crawl the whole public site; stay out of the portal and the API, and find
// the full list of pages in the sitemap.

import { site } from "@/lib/site";

export default function robots() {
  const base = site.url.replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/portal", "/api/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
