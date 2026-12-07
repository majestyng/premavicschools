"use client";

import { useForm, ValidationError } from "@formspree/react";
import { site } from "@/lib/site";

const FORMSPREE_ID = "xkjbgrnv";

export default function ApplicationForm() {
  const [state, handleSubmit] = useForm(FORMSPREE_ID);

  if (state.succeeded) {
    return (
      <div className="form" id="apply">
        <h2>Start an application</h2>
        <p className="form-status" data-state="success" role="status">
          Thank you. Your application has reached us. We&rsquo;ll call you within two working days.
        </p>
      </div>
    );
  }

  return (
    <form className="form" id="apply" action={`https://formspree.io/f/${FORMSPREE_ID}`} method="POST" onSubmit={handleSubmit}>
      <h2>Start an application</h2>

      <div className="form-row">
        <div className="field">
          <label htmlFor="parentName">Parent or guardian name</label>
          <input id="parentName" name="parentName" type="text" autoComplete="name" required />
          <ValidationError field="parentName" errors={state.errors} />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required />
          <ValidationError field="phone" errors={state.errors} />
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="email">Email <span className="hint">(optional)</span></label>
          <input id="email" name="email" type="email" autoComplete="email" />
          <ValidationError field="email" errors={state.errors} />
        </div>
        <div className="field">
          <label htmlFor="childName">Child&rsquo;s name</label>
          <input id="childName" name="childName" type="text" required />
          <ValidationError field="childName" errors={state.errors} />
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="stage">Stage applying for</label>
          <select id="stage" name="stage" defaultValue="" required>
            <option value="" disabled>Choose a stage</option>
            {site.stages.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <ValidationError field="stage" errors={state.errors} />
        </div>
        <div className="field">
          <label htmlFor="campus">Preferred campus</label>
          <select id="campus" name="campus" defaultValue="" required>
            <option value="" disabled>Choose a campus</option>
            {site.campuses.map((c) => (
              <option key={c.id} value={`${c.state} — ${c.name}`}>{c.state} — {c.name}</option>
            ))}
          </select>
          <ValidationError field="campus" errors={state.errors} />
        </div>
      </div>

      <div className="field">
        <label htmlFor="message">Anything we should know? <span className="hint">(optional)</span></label>
        <textarea id="message" name="message" rows={4} />
        <ValidationError field="message" errors={state.errors} />
      </div>

      <ValidationError errors={state.errors} />

      <button type="submit" className="btn btn-primary" disabled={state.submitting}>
        {state.submitting ? "Sending…" : "Submit application"}
      </button>
    </form>
  );
}
