"use client";

import { useForm, ValidationError } from "@formspree/react";
import { site } from "@/lib/site";

const FORMSPREE_ID = "xnpvndqr";

export default function EnquiryForm() {
  const [state, handleSubmit] = useForm(FORMSPREE_ID);

  if (state.succeeded) {
    return (
      <div className="form" id="visit">
        <h2>Send us a message</h2>
        <p className="form-status" data-state="success" role="status">
          Message received. We&rsquo;ll reply within two working days.
        </p>
      </div>
    );
  }

  return (
    <form className="form" id="visit" action={`https://formspree.io/f/${FORMSPREE_ID}`} method="POST" onSubmit={handleSubmit}>
      <h2>Send us a message</h2>

      <div className="form-row">
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input id="name" name="name" type="text" autoComplete="name" required />
          <ValidationError field="name" errors={state.errors} />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required />
          <ValidationError field="phone" errors={state.errors} />
        </div>
      </div>

      <div className="field">
        <label htmlFor="email">Email <span className="hint">(optional)</span></label>
        <input id="email" name="email" type="email" autoComplete="email" />
        <ValidationError field="email" errors={state.errors} />
      </div>

      <div className="field">
        <label htmlFor="reason">What&rsquo;s this about?</label>
        <select id="reason" name="reason" defaultValue="Booking a visit">
          <option>Booking a visit</option>
          <option>Admission enquiry</option>
          <option>Fees</option>
          <option>Something else</option>
        </select>
        <ValidationError field="reason" errors={state.errors} />
      </div>

      <div className="field">
        <label htmlFor="message">Your message</label>
        <textarea id="message" name="message" rows={4} required />
        <ValidationError field="message" errors={state.errors} />
      </div>

      <ValidationError errors={state.errors} />

      <button type="submit" className="btn btn-primary" disabled={state.submitting}>
        {state.submitting ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
