"use client";

// Affective traits, psychomotor skills and remarks for a result. Shown only
// for Nursery 1 to Year 6, in the staff result form and the admin correction
// form. Ratings are whole numbers 1-5 (1 Very Poor ... 5 Excellent).

import {
  AFFECTIVE_TRAITS,
  PSYCHOMOTOR_SKILLS,
  RATING_SCALE,
  assessmentValue,
} from "@/lib/assessment";

function RatingList({ title, items, values, onRate }) {
  return (
    <fieldset className="assessment-list">
      <legend>{title}</legend>
      {items.map((item) => (
        <div className="assessment-row" key={item.id}>
          <label htmlFor={`rate-${item.id}`}>{item.label}</label>
          <select
            id={`rate-${item.id}`}
            value={values?.[item.id] ?? ""}
            onChange={(e) => onRate(item.id, e.target.value)}
          >
            <option value="">Not rated</option>
            {RATING_SCALE.map((r) => (
              <option key={r.value} value={r.value}>
                {r.value} - {r.label}
              </option>
            ))}
          </select>
        </div>
      ))}
    </fieldset>
  );
}

export default function AssessmentFields({ value, onChange }) {
  const a = assessmentValue(value);
  const set = (patch) => onChange({ ...a, ...patch });
  const setRating = (group, id, raw) =>
    set({ [group]: { ...a[group], [id]: raw === "" ? "" : Number(raw) } });

  return (
    <section className="assessment-block">
      <h3>Affective traits &amp; psychomotor skills</h3>
      <p className="field-note">
        Rating key:{" "}
        {RATING_SCALE.map((r, i) => (
          <span key={r.value}>
            {i > 0 && " · "}
            <strong>{r.value}</strong> {r.label}
          </span>
        ))}
      </p>

      <div className="assessment-grid">
        <RatingList
          title="Affective traits"
          items={AFFECTIVE_TRAITS}
          values={a.affective}
          onRate={(id, v) => setRating("affective", id, v)}
        />
        <RatingList
          title="Psychomotor skills"
          items={PSYCHOMOTOR_SKILLS}
          values={a.psychomotor}
          onRate={(id, v) => setRating("psychomotor", id, v)}
        />
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="assess-class-comment">Class Teacher&rsquo;s Comments</label>
          <textarea
            id="assess-class-comment"
            rows={3}
            maxLength={600}
            value={a.classTeacherComment}
            onChange={(e) => set({ classTeacherComment: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="assess-head-comment">Head Teacher&rsquo;s Comments</label>
          <textarea
            id="assess-head-comment"
            rows={3}
            maxLength={600}
            value={a.headTeacherComment}
            onChange={(e) => set({ headTeacherComment: e.target.value })}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="assess-class-sign">
            Class Teacher&rsquo;s Sign. <span className="hint">(typed name)</span>
          </label>
          <input
            id="assess-class-sign"
            type="text"
            maxLength={200}
            value={a.classTeacherSign}
            onChange={(e) => set({ classTeacherSign: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="assess-head-sign">
            Head Teacher&rsquo;s Sign. <span className="hint">(typed name)</span>
          </label>
          <input
            id="assess-head-sign"
            type="text"
            maxLength={200}
            value={a.headTeacherSign}
            onChange={(e) => set({ headTeacherSign: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="assess-date">Date</label>
          <input
            id="assess-date"
            type="date"
            value={a.date || ""}
            onChange={(e) => set({ date: e.target.value })}
          />
        </div>
      </div>
    </section>
  );
}
