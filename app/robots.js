// robots.txt, served at /robots.txt.
//
// Crawl the whole public site; keep crawlers out of the portal and the API,
// neither of which has anything for a search engine (the portal is also
// marked noindex, which is what actually keeps it out of results — robots.txt
// only stops the crawl).
//
// Nothing under /_next/ is blocked: Google needs the CSS, JavaScript and
// optimised images to see the pages as a visitor does.

import { site } from "@/lib/site";

export default function robots() {
  const base = site.url.replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/portal", "/portal/", "/api/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
