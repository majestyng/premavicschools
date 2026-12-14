import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import HeroArt from "@/components/HeroArt";
import { KinderGlyph, NurseryGlyph, PrimaryGlyph } from "@/components/StageGlyphs";
import SubjectLists from "@/components/SubjectLists";
import { site, yearsOpen, mapHref, telHref, formatPhone } from "@/lib/site";
import { STAGE_CLASSES } from "@/lib/subjects";

const subjectStages = [
  { id: "kindergarten", title: "Kindergarten" },
  { id: "nursery", title: "Nursery" },
  { id: "primary", title: "Primary 1–6" },
];
import StructuredData from "@/components/StructuredData";

export const metadata = {
  description:
    "Premavic Schools is a nursery and primary school in Abule-Egba, Lagos and Ota, Ogun State. Kindergarten, nursery and primary education, nurturing role models since 2011.",
  keywords: ["Premavic Schools", "Premavic Schools Lagos", "nursery schools in Abule Egba", "primary schools in Abule Egba", "schools in New Oko Oba", "nursery and primary education in Lagos"],
  alternates: { canonical: "/" },
};

const day = [
  { time: "7:30am", title: "Morning welcome", text: "Children arrive, settle in and greet their teacher by name." },
  { time: "8:00am", title: "Assembly", text: "Songs, prayer and a value of the week, said together." },
  { time: "8:30am", title: "Core lessons", text: "Literacy and numeracy while minds are freshest." },
  { time: "11:20am", title: "Break and play", text: "A packed snack, then the playground." },
  { time: "After break", title: "Discover", text: "Science, art, music, French and computer studies." },
  { time: "3:30pm", title: "Home time", text: "Reading folders packed. Lessons wrap up for the day." },
];

export default function Home() {
  return (
    <>
      <StructuredData
        path="/"
        name="Home"
        description={metadata.description}
      />
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          <div>
            <p className="hero-kicker">{site.motto}</p>
            <h1 id="hero-title">Where little learners grow into big examples.</h1>
            <p className="hero-lede">
              Premavic is a home away from home. For {yearsOpen()}+ years we have taught
              children from their first day of kindergarten to their last day of primary
              school, in Abule-Egba, Lagos and Ota, Ogun State.
            </p>
            <div className="hero-actions">
              <Link href="/admissions#apply" className="btn btn-primary">Apply for admission</Link>
              <Link href="/contact#visit" className="btn btn-ghost">Book a school visit</Link>
            </div>
            <ul className="hero-stages" aria-label="Stages we teach">
              {site.stages.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </div>
          <div className="hero-art"><HeroArt /></div>
        </div>
        <Ribbon below="var(--paper)" />
      </section>

      <section className="section" aria-labelledby="stages-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="stages-title">One school, from first steps to final exams</h2>
            <p>
              Your child stays with us from age two to eleven, learning through a blended
              Nigerian, British, Montessori and Jolly Phonics curriculum, with the same values
              and the same care at every stage.
            </p>
          </div>

          <div className="stages">
            <Link href="/programmes#kindergarten" className="stage stage-kinder">
              <KinderGlyph />
              <span className="stage-age">Ages 2–3</span>
              <h3>Kindergarten</h3>
              <p>A gentle first school. Children learn routines, sharing and words through play.</p>
              <ul>
                <li>Numeracy and literacy</li>
                <li>Rhymes and nature talk</li>
                <li>Shapes, colour and practical life</li>
              </ul>
              <span className="stage-more">Explore kindergarten</span>
            </Link>

            <Link href="/programmes#nursery" className="stage stage-nursery">
              <NurseryGlyph />
              <span className="stage-age">Ages 3–5</span>
              <h3>Nursery</h3>
              <p>Phonics, early numbers and confidence, so every child is ready for primary.</p>
              <ul>
                <li>Numeracy and literacy</li>
                <li>Basic science and rhymes</li>
                <li>Handwriting and shapes</li>
              </ul>
              <span className="stage-more">Explore nursery</span>
            </Link>

            <Link href="/programmes#primary" className="stage stage-primary">
              <PrimaryGlyph />
              <span className="stage-age">Primary 1–6, ages 5–11</span>
              <h3>Primary</h3>
              <p>A blended Nigerian and British curriculum taught with depth, character and preparation for secondary school.</p>
              <ul>
                <li>Mathematics and English Studies</li>
                <li>Basic Science and Technology</li>
                <li>Verbal and quantitative reasoning</li>
                <li>Common Entrance preparation</li>
              </ul>
              <span className="stage-more">Explore primary</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="section section-wash" aria-labelledby="pledge-title">
        <div className="wrap">
          <h2 id="pledge-title" className="sr-only">Our vision and mission</h2>
          <div className="pledges">
            <article className="pledge" id="vision">
              <span className="pledge-label">Our vision</span>
              <p>To build <strong>future leaders</strong> and nurture <strong>role models</strong>.</p>
            </article>
            <article className="pledge pledge-mission" id="mission">
              <span className="pledge-label">Our mission</span>
              <p>To become a <strong>leading school</strong> known for <strong>moral and academic excellence</strong>.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="subjects-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="subjects-title">What each class studies</h2>
            <p>The subjects for every class, at both our Ota and Abule-Egba campuses.</p>
          </div>
          {subjectStages.map((s) => (
            <div className="home-subjects" key={s.id}>
              <h3>{s.title}</h3>
              <SubjectLists classes={STAGE_CLASSES[s.id]} />
            </div>
          ))}
          <p className="day-note"><Link href="/programmes">See each programme in full</Link></p>
        </div>
      </section>

      <section className="section section-white" aria-labelledby="ethos-title">
        <div className="wrap ethos">
          <div>
            <h2 id="ethos-title" className="ethos-quote">Your child is your entire world.</h2>
            <p className="ethos-intro">
              We treat them as a world that must not crash. Moral and academic excellence are
              the pivots of everything we do, and every child is treated equally, regardless
              of their parents&rsquo; status.
            </p>
          </div>
          <ul className="values">
            <li>
              <h3>Competent hands, mother figures</h3>
              <p>
                Our teachers are skilled professionals and caring mother figures, and small classes
                mean your child is seen, heard and gently challenged.
              </p>
            </li>
            <li>
              <h3>Raised in the fear of God</h3>
              <p>
                Respect, honesty and kindness are taught in assembly and lived in the classroom,
                free of animosity and foul language.
              </p>
            </li>
            <li>
              <h3>Confident pupils, never shouted down</h3>
              <p>
                We don&rsquo;t shout at children, so their self-esteem stays intact. Our Stars speak
                boldly and politely, looking you in the eye. Ours is a zero bully zone.
              </p>
            </li>
            <li>
              <h3>Value for your investment</h3>
              <p>
                By God&rsquo;s grace, we assure you of value for every naira invested in your
                child&rsquo;s education, with termly reports and teachers who answer when you call.
              </p>
            </li>
          </ul>
        </div>
      </section>

      <section className="section" id="school-day" aria-labelledby="day-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="day-title">A day at Premavic</h2>
            <p>What a typical school day looks like for a primary pupil.</p>
          </div>
          <ol className="day">
            {day.map((d) => (
              <li key={d.time}>
                <time>{d.time}</time>
                <h3>{d.title}</h3>
                <p>{d.text}</p>
              </li>
            ))}
          </ol>
          <p className="day-note">Kindergarten and nursery follow a shorter day with more rest and play.</p>
        </div>
      </section>

      <section className="section section-white" aria-labelledby="next-title">
        <div className="wrap split">
          <div className="section-head">
            <h2 id="next-title">Where our pupils go next</h2>
            <p>
              Year in, year out, Premavic pupils gain admission on merit into reputable secondary
              schools within and outside Lagos.
            </p>
          </div>
          <ul className="destinations">
            <li>Federal Government Colleges</li>
            <li>Navy Secondary Schools</li>
            <li>Command Secondary Schools</li>
            <li>Model Colleges</li>
            <li>Standard private colleges</li>
          </ul>
        </div>
      </section>

      <section className="section section-wash" id="campuses" aria-labelledby="campus-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="campus-title">Two campuses, one standard</h2>
            <p>Choose the campus closest to home. Both teach the same curriculum, with the same care.</p>
          </div>
          <div className="campuses">
            {site.campuses.map((c) => (
              <article className="campus" key={c.id}>
                <span className="campus-state">{c.state}</span>
                <h3>{c.name}</h3>
                <address>{c.lines.map((l) => <span key={l}>{l}<br /></span>)}</address>
                <div className="campus-links">
                  <a className="btn btn-outline" href={mapHref(c.mapQuery)} target="_blank" rel="noopener noreferrer">
                    Get directions
                  </a>
                  <Link className="btn btn-outline" href="/contact#visit">Book a visit</Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band" aria-labelledby="cta-title">
        <div className="wrap">
          <div>
            <h2 id="cta-title">Admissions are open for the new session</h2>
            <p>
              Apply online in a few minutes, or call us on{" "}
              <a href={telHref(site.phones[0])} style={{ color: "var(--gold)" }}>{formatPhone(site.phones[0])}</a>.
              We&rsquo;ll guide you through the next steps.
            </p>
          </div>
          <div className="actions">
            <Link href="/admissions#apply" className="btn btn-primary">Apply for admission</Link>
            <Link href="/admissions" className="btn btn-ghost">How admission works</Link>
          </div>
        </div>
      </section>
    </>
  );
}
