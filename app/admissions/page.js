import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import ApplicationForm from "@/components/ApplicationForm";

export const metadata = {
  title: "Admissions",
  description:
    "How to apply to Premavic Schools. Four simple steps from first enquiry to your child's first day. Admissions are open for the new session.",
};

const steps = [
  { title: "Get in touch", text: "Submit the form below, call us, or visit a campus. Tell us your child's age and the stage you have in mind." },
  { title: "Visit and assess", text: "We invite you in to see the school. Children joining primary sit a short, friendly placement check so we can place them in the right class." },
  { title: "Offer and forms", text: "If it's a good fit, we make an offer and send the admission forms and fee schedule for you to complete." },
  { title: "Enrol and begin", text: "Pay the first term's fees to confirm the place, collect the uniform and booklist, and we'll welcome your child on their first day." },
];

export default function Admissions() {
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <p className="crumbs"><Link href="/">Home</Link> / Admissions</p>
          <h1>Admissions are open</h1>
          <p>
            Joining Premavic takes four simple steps. Start whenever you&rsquo;re ready — there&rsquo;s
            no cost to apply, and no obligation until you accept a place.
          </p>
        </div>
        <Ribbon below="var(--paper)" />
      </section>

      <section className="section">
        <div className="wrap split">
          <div>
            <div className="section-head" style={{ marginBottom: "2rem" }}>
              <h2 id="how-it-works" style={{ fontSize: "var(--t-xl)", color: "var(--crest-blue)" }}>How admission works</h2>
            </div>
            <ol className="steps">
              {steps.map((s) => (
                <li key={s.title}>
                  <div>
                    <h3>{s.title}</h3>
                    <p>{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <ApplicationForm />
        </div>
      </section>

      <section className="cta-band">
        <div className="wrap">
          <div>
            <h2>Would you rather talk it through first?</h2>
            <p>Call any of our lines during school hours, or book a visit and ask everything in person.</p>
          </div>
          <div className="actions">
            <Link href="/contact" className="btn btn-primary">Contact us</Link>
            <Link href="/contact#visit" className="btn btn-ghost">Book a visit</Link>
          </div>
        </div>
      </section>
    </>
  );
}
