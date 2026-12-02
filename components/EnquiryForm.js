"use client";

import { useState } from "react";
import { saveSubmission, firebaseReady } from "@/lib/firebase";
import { site } from "@/lib/site";

export default function EnquiryForm() {
  const [state, setState] = useState("idle");

  async function onSubmit(e) {
    e.preventDefault();
    setState("sending");
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());

    try {
      if (firebaseReady) {
        await saveSubmission("enquiries", data);
      } else {
        const body = Object.entries(data).map(([k, v]) => `${k}: ${v}`).join("\n");
        window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(
          "Website enquiry — " + (data.name || "")
        )}&body=${encodeURIComponent(body)}`;
      }
      form.reset();
      setState(firebaseReady ? "success" : "mailto");
    } catch {
      setState("error");
    }
  }

  return (
    <form className="form" id="visit" onSubmit={onSubmit} noValidate>
      <h2>Send us a message</h2>

      <div className="form-row">
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input id="name" name="name" type="text" autoComplete="name" required />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required />
        </div>
      </div>

      <div className="field">
        <label htmlFor="email">Email <span className="hint">(optional)</span></label>
        <input id="email" name="email" type="email" autoComplete="email" />
      </div>

      <div className="field">
        <label htmlFor="reason">What&rsquo;s this about?</label>
        <select id="reason" name="reason" defaultValue="Booking a visit">
          <option>Booking a visit</option>
          <option>Admission enquiry</option>
          <option>Fees</option>
          <option>Something else</option>
        </select>
      </div>

      <div className="field">
        <label htmlFor="message">Your message</label>
        <textarea id="message" name="message" rows={4} required />
      </div>

      {state === "success" && (
        <p className="form-status" data-state="success" role="status">
          Message received. We&rsquo;ll reply within two working days.
        </p>
      )}
      {state === "mailto" && (
        <p className="form-status" data-state="success" role="status">
          Your email app should now open with your message filled in. Press send to deliver it to {site.email}.
        </p>
      )}
      {state === "error" && (
        <p className="form-status" data-state="error" role="alert">
          The message didn&rsquo;t send. Please call {site.phones[0]} or email {site.email}.
        </p>
      )}

      <button type="submit" className="btn btn-primary" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
