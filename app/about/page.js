import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import { site, yearsOpen } from "@/lib/site";

export const metadata = {
  title: "About us",
  description:
    "Premavic Schools has nurtured role models since 2011, teaching kindergarten, nursery and primary pupils at campuses in Lagos and Ogun State.",
};

export default function About() {
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <p className="crumbs"><Link href="/">Home</Link> / About us</p>
          <h1>A school built on one idea</h1>
          <p>
            That a child taught well and raised well becomes someone others look up to.
            That idea has guided us for {yearsOpen()} years.
          </p>
        </div>
        <Ribbon below="var(--paper)" />
      </section>

      <section className="section">
        <div className="wrap split">
          <div className="prose">
            <h2>Our story</h2>
            <p>
              Premavic Schools opened its doors in {site.founded} with a handful of pupils
              and one classroom in Abule-Egba, Lagos. Parents came because they wanted
              somewhere their children would be known by name, not counted in a register.
            </p>
            <p>
              Word spread. We grew through nursery into a full primary school, and in time
              opened a second campus at Ota in Ogun State. Today both campuses teach the
              same curriculum to the same standard, and the first idea has not changed.
            </p>

            <h2>What we mean by role models</h2>
            <p>
              A role model is not the loudest child in the class or the one who always comes
              first. It is the child who tells the truth when it costs something, who includes
              the new pupil, who keeps trying after a hard test.
            </p>
            <p>
              We name those behaviours, teach them in assembly, and notice them out loud when
              children show them. Academic results follow character far more often than the
              other way round.
            </p>

            <h2>How we teach</h2>
            <p>
              We follow the Nigerian national curriculum and strengthen it where it matters most:
              phonics-led reading in the early years, mental arithmetic throughout primary, and
              computer studies and French from nursery upward. Lessons are hands-on, and teachers
              are trained to notice the child who is quietly stuck.
            </p>

            <h2>Our promise to parents</h2>
            <p>
              You will always know how your child is doing. You will get a report each term, an
              open day each session, and a teacher who answers when you call. If something is
              wrong, we would rather you heard it from us first.
            </p>
          </div>

          <ul className="facts">
            <li className="fact"><strong>{yearsOpen()}+ years</strong><span>Teaching since {site.founded}</span></li>
            <li className="fact"><strong>Two campuses</strong><span>Abule-Egba, Lagos and Ota, Ogun State</span></li>
            <li className="fact"><strong>Ages 2 to 11</strong><span>Kindergarten, nursery and primary 1–6</span></li>
            <li className="fact"><strong>Nigerian curriculum</strong><span>With phonics, French and computer studies</span></li>
            <li className="fact"><strong>Small classes</strong><span>So every child is known by name</span></li>
          </ul>
        </div>
      </section>

      <section className="cta-band">
        <div className="wrap">
          <div>
            <h2>Come and see a school day for yourself</h2>
            <p>Visits are the best way to judge a school. Walk the grounds, meet the teachers, watch a lesson.</p>
          </div>
          <div className="actions">
            <Link href="/contact#visit" className="btn btn-primary">Book a school visit</Link>
            <Link href="/programmes" className="btn btn-ghost">See our programmes</Link>
          </div>
        </div>
      </section>
    </>
  );
}
