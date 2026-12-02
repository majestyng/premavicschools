import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import HeroArt from "@/components/HeroArt";
import { KinderGlyph, NurseryGlyph, PrimaryGlyph } from "@/components/StageGlyphs";
import { site, yearsOpen, mapHref, telHref, formatPhone } from "@/lib/site";

const day = [
  { time: "7:30", title: "Morning welcome", text: "Children arrive, settle in and greet their teacher by name." },
  { time: "8:00", title: "Assembly", text: "Songs, prayer and a value of the week, said together." },
  { time: "8:30", title: "Core lessons", text: "Literacy and numeracy while minds are freshest." },
  { time: "10:30", title: "Break and play", text: "A packed snack, then the playground." },
  { time: "11:00", title: "Discover", text: "Science, art, music, French and computer studies." },
  { time: "1:30", title: "Home time", text: "Reading folders packed. Lessons wrap up for the day." },
];

export default function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          <div>
            <p className="hero-kicker">{site.motto}</p>
            <h1 id="hero-title">Where little learners grow into big examples.</h1>
            <p className="hero-lede">
              For {yearsOpen()} years, Premavic Schools has taught children from their first
              day of kindergarten to their last day of primary school, in Abule-Egba, Lagos
              and Ota, Ogun State.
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
              Your child stays with us from age two to eleven, with the same values and
              the same care at every stage.
            </p>
          </div>

          <div className="stages">
            <Link href="/programmes#kindergarten" className="stage stage-kinder">
              <KinderGlyph />
              <span className="stage-age">Ages 2–3</span>
              <h3>Kindergarten</h3>
              <p>A gentle first school. Children learn routines, sharing and words through play.</p>
              <ul>
                <li>Play-based learning</li>
                <li>Rhymes, sounds and stories</li>
                <li>Small, nurturing classes</li>
              </ul>
              <span className="stage-more">Explore kindergarten</span>
            </Link>

            <Link href="/programmes#nursery" className="stage stage-nursery">
              <NurseryGlyph />
              <span className="stage-age">Ages 3–5</span>
              <h3>Nursery</h3>
              <p>Phonics, early numbers and confidence, so every child is ready for primary.</p>
              <ul>
                <li>Jolly Phonics and early reading</li>
                <li>Counting, shapes and patterns</li>
                <li>Art, music and movement</li>
              </ul>
              <span className="stage-more">Explore nursery</span>
            </Link>

            <Link href="/programmes#primary" className="stage stage-primary">
              <PrimaryGlyph />
              <span className="stage-age">Primary 1–6, ages 5–11</span>
              <h3>Primary</h3>
              <p>The Nigerian curriculum taught with depth, character and preparation for secondary school.</p>
              <ul>
                <li>English, Mathematics and Sciences</li>
                <li>Computer studies and French</li>
                <li>Common Entrance preparation</li>
              </ul>
              <span className="stage-more">Explore primary</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="section section-white" aria-labelledby="ethos-title">
        <div className="wrap ethos">
          <div>
            <h2 id="ethos-title" className="ethos-quote">Nurturing role models.</h2>
            <p className="ethos-intro">
              Good grades matter. So does the kind of person a child becomes. We teach both,
              every day.
            </p>
          </div>
          <ul className="values">
            <li>
              <h3>Teachers who know every child</h3>
              <p>Small classes mean your child is seen, heard and gently challenged.</p>
            </li>
            <li>
              <h3>Character, practised daily</h3>
              <p>Respect, honesty and kindness are taught in assembly and lived in the classroom.</p>
            </li>
            <li>
              <h3>Parents as partners</h3>
              <p>Termly reports, open days and teachers who answer when you call.</p>
            </li>
            <li>
              <h3>Safe, secure campuses</h3>
              <p>Gated grounds, supervised pick-up and staff trained in child safety.</p>
            </li>
          </ul>
        </div>
      </section>

      <section className="section" aria-labelledby="day-title">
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

      <section className="section section-wash" aria-labelledby="campus-title">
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
