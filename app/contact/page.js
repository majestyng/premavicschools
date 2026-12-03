import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import EnquiryForm from "@/components/EnquiryForm";
import { site, telHref, formatPhone, mapHref } from "@/lib/site";

export const metadata = {
  title: "Contact",
  description:
    "Reach Premavic Schools by phone, email or in person. Campuses in Abule-Egba, Lagos and Ota, Ogun State. Book a visit or send an enquiry.",
};

export default function Contact() {
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <p className="crumbs"><Link href="/">Home</Link> / Contact</p>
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
