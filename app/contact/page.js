import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import EnquiryForm from "@/components/EnquiryForm";
import { site, telHref, formatPhone, mapHref } from "@/lib/site";
import StructuredData from "@/components/StructuredData";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/contact",
  title: "Contact us",
  description:
    "Reach Premavic Schools by phone, email or in person. Campuses at 6 Sola Martins Street, New Oko Oba, Abule-Egba, Lagos and 13-15 Premavic Street, Ota 112104, Ogun State. Book a visit or send an enquiry.",
  keywords: ["Premavic Schools contact", "Premavic Schools address", "school in New Oko Oba Abule Egba", "school Iyesi Ota Ogun", "book school visit Lagos"],
});

export default function Contact() {
  return (
    <>
      <StructuredData
        path="/contact"
        name="Contact"
        description={metadata.description}
        trail={[{ name: "Contact us", path: "/contact" }]}
      />
      <section className="page-hero">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <span aria-current="page">Contact</span></nav>
          <h1>Talk to us</h1>
          <p>Call during school hours, send a message any time, or come and see us at either campus.</p>
        </div>
        <Ribbon below="var(--paper)" />
      </section>

      <section className="section">
        <div className="wrap split">
          <div>
            <div className="contact-block">
              <h2 id="call">Call us</h2>
              <ul className="contact-list">
                {site.phones.map((p) => (
                  <li key={p}><a href={telHref(p)}>{formatPhone(p)}</a></li>
                ))}
              </ul>
            </div>

            <div className="contact-block">
              <h2 id="email-us">Email</h2>
              <ul className="contact-list">
                <li><a href={`mailto:${site.email}`}>{site.email}</a></li>
              </ul>
            </div>

            <div className="contact-block">
              <h2 id="campuses">Visit a campus</h2>
              <div className="campuses" style={{ gridTemplateColumns: "1fr", gap: "1rem" }}>
                {site.campuses.map((c) => (
                  <article className="campus" key={c.id}>
                    <span className="campus-state">{c.state}</span>
                    <h3>{c.name}</h3>
                    <address>{c.lines.map((l) => <span key={l}>{l}<br /></span>)}</address>
                    <div className="campus-links">
                      <a className="btn btn-outline" href={mapHref(c.mapQuery)} target="_blank" rel="noopener noreferrer">
                        Open in Maps
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>

          <EnquiryForm />
        </div>
      </section>
    </>
  );
}
