"use client";

import { useState } from "react";
import { saveSubmission, firebaseReady } from "@/lib/firebase";
import { site } from "@/lib/site";

const MAILTO = site.email;

export default function ApplicationForm() {
  const [state, setState] = useState("idle"); // idle | sending | success | error

  async function onSubmit(e) {
    e.preventDefault();
    setState("sending");
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());

    try {
      if (firebaseReady) {
        await saveSubmission("applications", data);
      } else {
        // Firebase not configured yet — fall back to the parent's email client.
        const body = Object.entries(data)
          .map(([k, v]) => `${k}: ${v}`)
          .join("\n");
        window.location.href = `mailto:${MAILTO}?subject=${encodeURIComponent(
          "Admission application — " + (data.childName || "")
        )}&body=${encodeURIComponent(body)}`;
      }
      form.reset();
      setState(firebaseReady ? "success" : "mailto");
    } catch {
      setState("error");
    }
  }

  return (
    <form className="form" id="apply" onSubmit={onSubmit} noValidate>
      <h2>Start an application</h2>

      <div className="form-row">
        <div className="field">
          <label htmlFor="parentName">Parent or guardian name</label>
          <input id="parentName" name="parentName" type="text" autoComplete="name" required />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required />
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="email">Email <span className="hint">(optional)</span></label>
          <input id="email" name="email" type="email" autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="childName">Child&rsquo;s name</label>
          <input id="childName" name="childName" type="text" required />
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="stage">Stage applying for</label>
          <select id="stage" name="stage" defaultValue="" required>
            <option value="" disabled>Choose a stage</option>
            {site.stages.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="campus">Preferred campus</label>
          <select id="campus" name="campus" defaultValue="" required>
            <option value="" disabled>Choose a campus</option>
            {site.campuses.map((c) => (
              <option key={c.id} value={`${c.state} — ${c.name}`}>{c.state} — {c.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="message">Anything we should know? <span className="hint">(optional)</span></label>
        <textarea id="message" name="message" rows={4} />
      </div>

      {state === "success" && (
        <p className="form-status" data-state="success" role="status">
          Thank you. Your application has reached us — we&rsquo;ll call you within two working days.
        </p>
      )}
      {state === "mailto" && (
        <p className="form-status" data-state="success" role="status">
          Your email app should now open with the application filled in. Press send to deliver it to {site.email}.
        </p>
      )}
      {state === "error" && (
        <p className="form-status" data-state="error" role="alert">
          Something stopped the form from sending. Please call {site.phones[0]} or email {site.email}.
        </p>
      )}

      <button type="submit" className="btn btn-primary" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Submit application"}
      </button>
    </form>
  );
}
