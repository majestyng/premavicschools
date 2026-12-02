// A printable result sheet. Used by the student's result checker and by the
// admin's student view. Total, grade and remark are worked out here from the
// three scores, so they can never disagree with them.

import { scoreTotal, gradeFor, MAX_SCORES } from "@/lib/academic";
import { site } from "@/lib/site";

export default function ResultSheet({ session, term, name, result, printable = false }) {
  const subjects = Object.values(result?.subjects || {}).sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );
  const scored = subjects.filter((s) => s.ca1 != null || s.ca2 != null || s.exam != null);
  const grand = scored.reduce((sum, s) => sum + scoreTotal(s), 0);
  const average = scored.length ? grand / scored.length : 0;
  const campus = site.campuses.find((c) => c.id === result?.campus);

  return (
    <article className="result-sheet">
      <header className="result-head">
        <div>
          <p className="result-school">{site.name}</p>
          <h3>
            {term} term result &middot; {session} session
          </h3>
        </div>
        {printable && (
          <button type="button" className="btn btn-outline btn-sm no-print" onClick={() => window.print()}>
            Print
          </button>
        )}
      </header>

      <dl className="result-meta">
        <div><dt>Name</dt><dd>{name || "—"}</dd></div>
        <div><dt>Class</dt><dd>{result?.class || "—"}</dd></div>
        <div><dt>Campus</dt><dd>{campus?.name || result?.campus || "—"}</dd></div>
        <div><dt>Average</dt><dd>{scored.length ? average.toFixed(1) : "—"}</dd></div>
      </dl>

      <div className="table-scroll">
        <table className="table result-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>1st CA <span className="muted">/{MAX_SCORES.ca1}</span></th>
              <th>2nd CA <span className="muted">/{MAX_SCORES.ca2}</span></th>
              <th>Exam <span className="muted">/{MAX_SCORES.exam}</span></th>
              <th>Total <span className="muted">/100</span></th>
              <th>Grade</th>
              <th>Remark</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s, i) => {
              const total = scoreTotal(s);
              const { grade, remark } = gradeFor(total);
              const blank = s.ca1 == null && s.ca2 == null && s.exam == null;
              return (
                <tr key={`${s.name}-${i}`}>
                  <td>{s.name}</td>
                  <td>{s.ca1 ?? "—"}</td>
                  <td>{s.ca2 ?? "—"}</td>
                  <td>{s.exam ?? "—"}</td>
                  <td><strong>{blank ? "—" : total}</strong></td>
                  <td>{blank ? "—" : grade}</td>
                  <td>{blank ? "—" : remark}</td>
                </tr>
              );
            })}
          </tbody>
          {scored.length > 0 && (
            <tfoot>
              <tr>
                <td>Total</td>
                <td colSpan={3} />
                <td><strong>{grand}</strong></td>
                <td colSpan={2}>out of {scored.length * 100}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {result?.comment && (
        <p className="result-comment">
          <strong>Teacher&rsquo;s comment:</strong> {result.comment}
        </p>
      )}
      <p className="result-key muted">
        A 70–100 Excellent · B 60–69 Very good · C 50–59 Good · D 45–49 Fair · E 40–44 Pass · F 0–39
      </p>
    </article>
  );
}
