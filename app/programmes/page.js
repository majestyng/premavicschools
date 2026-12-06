import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import StructuredData from "@/components/StructuredData";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/programmes",
  title: "Programmes",
  description:
    "Kindergarten (ages 2-3), nursery (ages 3-5) and primary 1-6 (ages 5-11) at Premavic Schools, on a blended Nigerian, British, Montessori and Jolly Phonics curriculum.",
  keywords: ["Premavic Schools programmes", "kindergarten Abule Egba", "nursery school classes Lagos", "primary school curriculum Nigeria", "Montessori Jolly Phonics Lagos"],
});

const programmes = [
  {
    id: "kindergarten",
    tag: "Kindergarten",
    shape: "kinder",
    age: "Ages 2–3",
    intro:
      "A child's first school should feel safe before it feels like school. Our kindergarten day is built around warmth, routine and play, with just enough structure that children learn to listen, share and wait their turn.",
    learn: [
      "Speaking and listening",
      "Nursery rhymes and songs",
      "Colours, shapes and sorting",
      "Holding a pencil and crayon",
      "Toilet training support",
      "Playing alongside others",
    ],
    dayLabel: "A shorter day",
    day: "Arrival from 7:30, with lessons, snack, outdoor play and a rest period. Home time is early, because small children tire.",
  },
  {
    id: "nursery",
    tag: "Nursery",
    shape: "nursery",
    age: "Ages 3–5",
    intro:
      "Nursery is where reading begins. We teach letter sounds before letter names using Jolly Phonics, so children can blend and read simple words long before primary one. Numbers, writing and confidence grow alongside.",
    learn: [
      "Jolly Phonics and blending",
      "Reading simple sentences",
      "Writing letters and numbers",
      "Counting, adding, patterns",
      "Rhyme, story and retelling",
      "Art, music and movement",
      "Introductory French",
      "First computer lessons",
    ],
    dayLabel: "Getting ready for primary",
    day: "In the final nursery year we add short written tasks and a reading folder to take home, so the step into primary one feels familiar.",
  },
  {
    id: "primary",
    tag: "Primary 1–6",
    shape: "primary",
    age: "Ages 5–11",
    intro:
      "Six years to build a thinker. We teach the Nigerian national curriculum with depth rather than haste, and prepare pupils thoroughly for Common Entrance and the secondary schools they are aiming for.",
    learn: [
      "English language and literature",
      "Mathematics and mental arithmetic",
      "Basic science and technology",
      "Social studies and civic education",
      "Computer studies",
      "French",
      "Creative and cultural arts",
      "Physical and health education",
      "Agricultural science",
      "Christian religious studies",
    ],
    dayLabel: "Common Entrance preparation",
    day: "From primary five, pupils sit regular practice papers and get focused coaching for Common Entrance and secondary school entrance exams.",
  },
];

export default function Programmes() {
  return (
    <>
      <StructuredData
        path="/programmes"
        name="Programmes"
        description={metadata.description}
        trail={[{ name: "Programmes", path: "/programmes" }]}
      />
      <section className="page-hero">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <span aria-current="page">Programmes</span></nav>
          <h1>What your child learns, stage by stage</h1>
          <p>
            Nine years of schooling in one place, from a two-year-old&rsquo;s first morning to a
            confident eleven-year-old leaving for secondary school.
          </p>
        </div>
        <Ribbon below="var(--paper)" />
      </section>

      <section className="section">
        <div className="wrap">
          {programmes.map((p) => (
            <article className="programme" id={p.id} key={p.id}>
              <div>
                <h2 className={`programme-tag ${p.shape}`}>{p.tag}</h2>
                <p className="programme-age">{p.age}</p>
              </div>
              <div>
                <p style={{ fontSize: "var(--t-md)", lineHeight: 1.55 }}>{p.intro}</p>
                <h3>What they learn</h3>
                <ul className="ticks">
                  {p.learn.map((l) => <li key={l}>{l}</li>)}
                </ul>
                <h3>{p.dayLabel}</h3>
                <p style={{ color: "var(--muted)" }}>{p.day}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div className="wrap">
          <div>
            <h2>Found the right stage for your child?</h2>
            <p>Start an application, or ask us anything first. Either way, we&rsquo;ll get back to you.</p>
          </div>
          <div className="actions">
            <Link href="/admissions#apply" className="btn btn-primary">Apply for admission</Link>
            <Link href="/contact" className="btn btn-ghost">Ask a question</Link>
          </div>
        </div>
      </section>
    </>
  );
}
