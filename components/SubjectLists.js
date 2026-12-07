import { subjectGroups } from "@/lib/subjects";
import { site } from "@/lib/site";

// Subjects for the given classes, one column per campus.
export default function SubjectLists({ classes }) {
  return (
    <div className="campus-subjects">
      {site.campuses.map((c) => (
        <section key={c.id} className="campus-subjects-col">
          <h4>{c.name}, {c.state}</h4>
          {subjectGroups(c.id, classes).map((g) => (
            <div key={g.label} className="subject-group">
              <p className="subject-group-label">{g.label}</p>
              <ul className="subject-chips">
                {g.subjects.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
