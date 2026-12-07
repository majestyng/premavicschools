import { site } from "@/lib/site";
import FormThanks from "@/components/FormThanks";

const FORMSPREE_ENDPOINT = "https://formspree.io/f/xnpvndqr";

export default function EnquiryForm() {
  return (
    <form className="form" id="visit" action={FORMSPREE_ENDPOINT} method="POST">
      <input type="hidden" name="_next" value={`${site.url}/contact?sent=1`} />
      <h2>Send us a message</h2>
      <FormThanks>
        Message received. We&rsquo;ll reply within two working days.
      </FormThanks>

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

      <button type="submit" className="btn btn-primary">
        Send message
      </button>
    </form>
  );
}
