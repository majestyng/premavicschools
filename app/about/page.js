import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import CeoProfile from "@/components/CeoProfile";
import { site, yearsOpen } from "@/lib/site";
import StructuredData from "@/components/StructuredData";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/about",
  title: "About us",
  description:
    "Premavic Schools has nurtured role models since 2011, teaching kindergarten, nursery and primary pupils at campuses in Abule-Egba, Lagos and Ota, Ogun State. Our vision, mission and how we teach.",
  keywords: ["about Premavic Schools", "Premavic Schools vision and mission", "best nursery school Abule Egba", "private primary school Lagos"],
});

export default function About() {
  return (
    <>
      <StructuredData
        path="/about"
        name="About us"
        description={metadata.description}
        trail={[{ name: "About us", path: "/about" }]}
      />
      <section className="page-hero">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <span aria-current="page">About us</span></nav>
          <h1>A school built on one idea</h1>
          <p>
            That a child taught well and raised well becomes someone others look up to.
            That idea has guided us for {yearsOpen()}+ years.
          </p>
        </div>
        <Ribbon below="var(--paper)" />
      </section>

      <section className="section section-wash">
        <div className="wrap">
          <div className="pledges">
            <article className="pledge">
              <span className="pledge-label">Vision statement</span>
              <p>To build <strong>future leaders</strong> and nurture <strong>role models</strong>.</p>
            </article>
            <article className="pledge pledge-mission">
              <span className="pledge-label">Mission statement</span>
              <p>To become a <strong>leading school</strong> known for <strong>moral and academic excellence</strong>.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap split">
          <div className="prose">
            <h2 id="story">Our story</h2>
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

            <h2 id="home-away">A home away from home</h2>
            <p>
              We treat your ward as your entire world, a world that must not crash. Our
              teachers are competent hands and mother figures, and every child is treated
              equally, regardless of their parents&rsquo; status.
            </p>
            <p>
              Our pupils are raised in the fear of God, in an atmosphere free of animosity and
              foul language. Moral and academic excellence are the pivots of our operations.
            </p>

            <h2 id="role-models">What we mean by role models</h2>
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

            <h2 id="zero-bullying">Confident Stars, zero bullying</h2>
            <p>
              Our Stars, as we call our pupils, are imbued with confidence, self-esteem and a
              passion for excellence. They speak boldly and politely, looking the person they
              are talking to eyeball to eyeball.
            </p>
            <p>
              That confidence comes from keeping their self-esteem intact: we do not shout at
              children. Ours is a zero bully zone.
            </p>

            <h2 id="how-we-teach">How we teach</h2>
            <p>
              We operate a blended curriculum that draws on the Nigerian and British curricula,
              Montessori methods and Jolly Phonics: phonics-led reading in the early years, mental
              arithmetic throughout primary, and computer studies and French from nursery upward.
              Lessons are hands-on, and teachers are trained to notice the child who is quietly stuck.
            </p>
            <p>
              We also teach beyond the subjects found in every school. Character matters, life
              skills and current affairs are part of each child&rsquo;s week.
            </p>

            <h2 id="where-next">Where our pupils go next</h2>
            <p>
              Year in, year out, our pupils gain admission on merit into reputable secondary
              schools within and outside Lagos: Federal Government Colleges, Navy Secondary
              Schools, Command Secondary Schools, Model Colleges and standard private colleges.
            </p>

            <h2 id="promise">Our promise to parents</h2>
            <p>
              By God&rsquo;s grace, we assure you of value for the money invested in your
              child&rsquo;s education. You will always know how your child is doing: a report
              each term, an open day each session, and a teacher who answers when you call. If
              something is wrong, we would rather you heard it from us first.
            </p>
          </div>

          <ul className="facts">
            <li className="fact"><strong>{yearsOpen()}+ years</strong><span>Teaching since {site.founded}</span></li>
            <li className="fact"><strong>Two campuses</strong><span>Abule-Egba, Lagos and Ota, Ogun State</span></li>
            <li className="fact"><strong>Ages 2 to 11</strong><span>Kindergarten, nursery and primary 1–6</span></li>
            <li className="fact"><strong>Blended curriculum</strong><span>Nigerian, British, Montessori and Jolly Phonics</span></li>
            <li className="fact"><strong>Beyond the syllabus</strong><span>Character, life skills and current affairs</span></li>
            <li className="fact"><strong>Zero bully zone</strong><span>No shouting, so self-esteem stays intact</span></li>
            <li className="fact"><strong>Equal for all</strong><span>Every child treated the same, whatever their background</span></li>
          </ul>
        </div>
      </section>

      <section className="section section-wash" aria-labelledby="ceo-title">
        <div className="wrap">
          <CeoProfile />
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
