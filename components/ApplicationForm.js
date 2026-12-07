import { site } from "@/lib/site";
import FormThanks from "@/components/FormThanks";

const FORMSPREE_ENDPOINT = "https://formspree.io/f/xkjbgrnv";

export default function ApplicationForm() {
  return (
    <form className="form" id="apply" action={FORMSPREE_ENDPOINT} method="POST">
      <input type="hidden" name="_next" value={`${site.url}/admissions?sent=1`} />
      <h2>Start an application</h2>
      <FormThanks>
        Thank you. Your application has reached us. We&rsquo;ll call you within two working days.
      </FormThanks>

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

      <button type="submit" className="btn btn-primary">
        Submit application
      </button>
    </form>
  );
}
