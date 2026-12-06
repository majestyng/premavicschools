// Renders schema.org JSON-LD for search engines.
// "<" is escaped so no value can ever close the <script> tag early.

import { jsonLd } from "@/lib/seo";

export default function StructuredData(props) {
  const json = JSON.stringify(jsonLd(props)).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
