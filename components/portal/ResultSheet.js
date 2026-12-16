"use client";

// A result sheet, on screen and as a PDF. Used by the parent's result checker
// and by the admin's student view. Total, grade and remark are worked out here
// from the two scores, so they can never disagree with them. The Download PDF
// button is only switched on for parents and admins (`downloadable`); staff
// never see this sheet with downloads.

import { useState } from "react";
import { scoreTotal, gradeFor, caOf, isScored, MAX_SCORES } from "@/lib/academic";
import {
  AFFECTIVE_TRAITS,
  PSYCHOMOTOR_SKILLS,
  RATING_LABEL,
  RATING_SCALE,
  hasAssessment,
  isSignatureImage,
} from "@/lib/assessment";
import { site } from "@/lib/site";

export default function ResultSheet({
  session,
  term,
  name,
  email,
  result,
  signature,
  passport,
  downloadable = false,
}) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");

  const subjects = Object.values(result?.subjects || {}).sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );
  const scored = subjects.filter(isScored);
  const grand = scored.reduce((sum, s) => sum + scoreTotal(s), 0);
  const average = scored.length ? grand / scored.length : 0;
  const campus = site.campuses.find((c) => c.id === result?.campus);

  // The PDF library is only fetched when it is actually wanted, so it never
  // slows down loading the portal.
  async function downloadPdf() {
    setPdfBusy(true);
    setPdfError("");
    try {
      const { downloadResultPdf } = await import("@/lib/resultPdf");
      await downloadResultPdf({ session, term, name, email, result, signature, passport });
    } catch {
      setPdfError("The PDF could not be created. Please try again.");
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <article className="result-sheet">
      <header className="result-head">
        <div>
          <p className="result-school">{site.name}</p>
          <h3>
            {term} term result &middot; {session} session
          </h3>
        </div>
        {passport && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="result-passport" src={passport} alt={`Passport photograph of ${name || "the student"}`} />
        )}
        {downloadable && (
          <div className="result-tools">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={downloadPdf}
              disabled={pdfBusy}
            >
              {pdfBusy ? "Preparing…" : "Download PDF"}
            </button>
          </div>
        )}
      </header>

      {pdfError && (
        <p className="form-status" data-state="error" role="alert">{pdfError}</p>
      )}

      <dl className="result-meta">
        <div><dt>Name</dt><dd>{name || "—"}</dd></div>
        {email && <div><dt>Email</dt><dd className="cell-email">{email}</dd></div>}
        <div><dt>Class</dt><dd>{result?.class || "—"}</dd></div>
        <div><dt>Campus</dt><dd>{campus?.name || result?.campus || "—"}</dd></div>
        <div><dt>Average</dt><dd>{scored.length ? average.toFixed(1) : "—"}</dd></div>
      </dl>

      <div className="table-scroll">
        <table className="table result-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>CA <span className="muted">/{MAX_SCORES.ca}</span></th>
              <th>Exam <span className="muted">/{MAX_SCORES.exam}</span></th>
              <th>Total <span className="muted">/100</span></th>
              <th>Grade</th>
              <th>Remark</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s, i) => {
              const blank = !isScored(s);
              const total = scoreTotal(s);
              const { grade, remark } = gradeFor(total);
              return (
                <tr key={`${s.name}-${i}`}>
                  <td>{s.name}</td>
                  <td>{caOf(s) ?? "—"}</td>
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
                <td colSpan={2} />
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

      <div className="result-signoff">
        {result?.headRemark && (
          <p className="result-comment">
            <strong>Head Teacher&rsquo;s remark:</strong> {result.headRemark}
          </p>
        )}
        <div className="result-signature">
          {signature ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={signature} alt="Head Teacher's signature" />
          ) : (
            <span className="result-signature-line" aria-hidden="true" />
          )}
          <span>Head Teacher&rsquo;s signature</span>
        </div>
      </div>

      <p className="result-key muted">
        A 70–100 Excellent · B 60–69 Very good · C 50–59 Good · D 45–49 Fair · E 40–44 Pass · F 0–39
      </p>

      {result?.assessment && (hasAssessment(result.class) || !result.class) && (
        <AssessmentSummary
          assessment={result.assessment}
          headSignature={signature}
          uploadedAt={result.uploadedAt}
          updatedAt={result.updatedAt}
        />
      )}
    </article>
  );
}

// --- Affective traits and psychomotor skills --------------------------------

const rated = (v) => (v ? `${v} - ${RATING_LABEL[v] || ""}` : "–");

function RatingColumn({ title, items, values }) {
  return (
    <div>
      <h4>{title}</h4>
      {items.map((item) => (
        <div className="assessment-score" key={item.id}>
          <span>{item.label}</span>
          <strong>{rated(values?.[item.id])}</strong>
        </div>
      ))}
    </div>
  );
}

function Sign({ label, value }) {
  return (
    <div className="assessment-sign">
      {isSignatureImage(value) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt={`${label} signature`} />
      ) : (
        <span>{value || "\u00A0"}</span>
      )}
      <span className="sign-line" aria-hidden="true" />
      <em>{label}</em>
    </div>
  );
}

function AssessmentSummary({ assessment: a, headSignature, uploadedAt, updatedAt }) {
  const at = updatedAt || uploadedAt;
  const label = uploadedAt && updatedAt && updatedAt !== uploadedAt ? "Result updated" : "Result uploaded";
  const stamp = at
    ? new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : "";
  return (
    <section className="assessment-summary">
      <h4>Affective Traits &amp; Psychomotor Skills</h4>
      <p className="muted">
        Keys to rating:{" "}
        {RATING_SCALE.map((r, i) => (
          <span key={r.value}>
            {i > 0 && " · "}
            <strong>{r.value}</strong> {r.label}
          </span>
        ))}
      </p>
      <div className="assessment-cols">
        <RatingColumn title="Affective traits" items={AFFECTIVE_TRAITS} values={a.affective} />
        <RatingColumn title="Psychomotor skills" items={PSYCHOMOTOR_SKILLS} values={a.psychomotor} />
      </div>

      {(a.classTeacherComment || a.headTeacherComment) && (
        <div className="assessment-cols">
          {a.classTeacherComment && (
            <p className="result-comment">
              <strong>Class Teacher&rsquo;s comments:</strong> {a.classTeacherComment}
            </p>
          )}
          {a.headTeacherComment && (
            <p className="result-comment">
              <strong>Head Teacher&rsquo;s comments:</strong> {a.headTeacherComment}
            </p>
          )}
        </div>
      )}

      <div className="assessment-signs">
        <Sign label="Class Teacher's Sign." value={a.classTeacherSign} />
        {a.headTeacherComment && (
          <Sign label="Head Teacher's Sign." value={headSignature || a.headTeacherSign} />
        )}
        {at && (
          <div className="assessment-sign">
            <span>{stamp}</span>
            <span className="sign-line" aria-hidden="true" />
            <em>{label}</em>
          </div>
        )}
      </div>
    </section>
  );
}
