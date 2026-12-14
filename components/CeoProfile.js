"use client";

// Meet the CEO: a photo, and two buttons. "Profile" opens her biography and
// "Message" opens her message to parents and pupils.

import { useState } from "react";
import Image from "next/image";

const MESSAGE = [
  "I welcome you once again to PREMAVIC SCHOOLS: Home away from home and a quintessence of excellence.",
  "Please permit me to reassure you that partnership with Premavic Schools on your child's academic journey, in preparation for life, comes with no regret. Qualitative education awaits them.",
];

const PROMISES = [
  "NO BULLYING",
  "NO FOUL LANGUAGE",
  "EXCELLENT TUTELAGE",
  "CONFIDENCE AND POISE",
  "SEAMLESS ADMISSION INTO TOP NOTCH SECONDARY SCHOOL OF CHOICE",
  "FLUENT SPEECH, and lots more await your child(ren).",
];

const PORTAL_WELCOME = [
  "Welcome to the Premavic Schools Portal: your central hub for staying connected, informed, and supported throughout the academic journey.",
  "As proprietor, I am delighted to welcome our pupils (Darling Stars), parents, guardians and staff to a digital space built around excellence, character and partnership. Whether you are logging in to check timetables, review assessments, check results, manage fees or follow school announcements, this portal is designed to make daily school life simpler and more transparent.",
  "To our pupils: use this platform with discipline and curiosity. Real growth happens when digital tools back up hard work in the classroom, respect for others, and pride in your goals.",
  "To our esteemed parents and guardians: thank you for trusting us with your children's education. Your active involvement at home, paired with guidance from our teachers, is what turns potential into lasting achievement.",
  "To our dear staff: thank you for bringing patience, professionalism and care to every learner every day.",
  "If you ever run into login trouble or need support, please reach out to the ICT or administrative desk so we can help right away. Here is to a productive, safe and rewarding time at school.",
];

export default function CeoProfile() {
  const [open, setOpen] = useState(null); // profile | message | null

  const toggle = (which) => setOpen((cur) => (cur === which ? null : which));

  return (
    <div className="ceo">
      <div className="ceo-photo">
        <Image
          src="/CEO%20Premavic.jpg"
          alt="Mrs. Bola Olatimilehin, the Proprietress of Premavic Schools"
          fill
          sizes="(max-width: 860px) 80vw, 320px"
          style={{ objectFit: "cover", objectPosition: "center top" }}
        />
      </div>

      <div className="ceo-body">
        <p className="ceo-kicker">Meet the CEO</p>
        <h2 id="ceo-title">A/P Mrs. Bola Olatimilehin (Mummy P)</h2>

        <div className="ceo-actions">
          <button
            type="button"
            className="btn btn-primary"
            aria-expanded={open === "profile"}
            aria-controls="ceo-profile"
            onClick={() => toggle("profile")}
          >
            {open === "profile" ? "Hide profile" : "View profile"}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            aria-expanded={open === "message"}
            aria-controls="ceo-message"
            onClick={() => toggle("message")}
          >
            {open === "message" ? "Hide message" : "View message"}
          </button>
        </div>

        {open === "profile" && (
          <div className="ceo-panel prose" id="ceo-profile">
            <h3>Mrs. Bola Olatimilehin (BA. Ed, M. Ed, MNIPR, MIPM, EDC, PGD Th.)</h3>
            <p>
              is a graduate of English Language with a BA. Ed honours from the University of Ado
              Ekiti (now EKSU). She holds M. Ed. English Language (2002) from the University of
              Lagos. She has a Diploma in Public Relations (BEEC 2010), a post graduate diploma in
              information technology (HIIT 2011) and a Diploma in Entrepreneurship (EDC 2013). She
              holds a Post Graduate Diploma in Theology from The Redeemed Christian Church of God
              Bible College.
            </p>
            <p>
              She runs the online ENGLISH CLINIC and ADULT FINISHING SCHOOL. She is the founder and
              coordinator of the Facebook groups Noble Educators and English Fluency Domain.
            </p>
            <p>She is a member of:</p>
            <ul>
              <li>Nigeria Institute of Public Relations (NIPR)</li>
              <li>Nigeria Institute of Public Management (IPM)</li>
            </ul>
            <p>She is a certified teacher by the Teachers Registration Council of Nigeria (TRCN).</p>
            <p>
              A professional and reputable teacher of about three decades, across different schools.
              At Wellspring College she was the pioneer English teacher in 2003, and produced
              students who came out in flying colours in WAEC, NECO, SAT and IGCSE throughout the
              eight years she spent there. She was a reputable part-time lecturer at Ambrose Alli
              University, Adeniran Ogunsanya College of Education and Cornerstone College of
              Education.
            </p>
            <p>
              She is the Head of Operations and Chief Facilitator at Premavic Consult, since 2011,
              and the founder of Premavic Schools (2011), a brain child of Premavic Consult.
            </p>
            <p>
              In conclusion, she is an ordained minister of the RCCG and a passionate mother of many
              children, biological and academic, whom she refers to as Darling Stars.
            </p>
          </div>
        )}

        {open === "message" && (
          <div className="ceo-panel prose" id="ceo-message">
            <h3>A message from the Proprietress</h3>
            {MESSAGE.map((p) => <p key={p}>{p}</p>)}
            <ul>
              {PROMISES.map((p) => <li key={p}><strong>{p}</strong></li>)}
            </ul>
            <p><strong>WE LOOK FORWARD TO PARTNERING WITH YOU ON THE JOURNEY OF PREPARING YOUR CHILDREN FOR A GLORIOUS FUTURE.</strong></p>

            <h4>Welcome to the Premavic Schools Portal</h4>
            {PORTAL_WELCOME.map((p) => <p key={p}>{p}</p>)}
          </div>
        )}
      </div>
    </div>
  );
}
