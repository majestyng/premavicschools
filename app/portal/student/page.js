"use client";

// Student & parent portal: one page for both. Check a term's result with a
// result-checker PIN, and get a PIN for the current session.

import { useEffect, useState } from "react";
import { api, setActiveStudent } from "@/lib/firebase";
import { usePortal, PortalShell, PortalMessage, Loading, Notice, useAction } from "@/components/portal/PortalShell";
import ResultSheet from "@/components/portal/ResultSheet";
import PasswordForm from "@/components/portal/PasswordForm";
import StudentFees from "@/components/portal/StudentFees";
import ChildrenPanel from "@/components/portal/ChildrenPanel";
import PassportPhoto from "@/components/portal/PassportPhoto";
import { TERMS, GRADUATED, sessionOptions } from "@/lib/academic";
import { site } from "@/lib/site";

// The child last being looked at, kept across the Paystack redirect so a
// payment made for a child is confirmed for that child, not the account holder.
const WARD_KEY = "premavic.ward";

export default function StudentDashboard() {
  const { me, loading, error, refresh } = usePortal("student");
  const [active, setActive] = useState(null); // null = the account's own student
  const [restored, setRestored] = useState(false);

  // Restore the chosen child only once the account (and its children) is
  // loaded, and only if that child still belongs to this account.
  useEffect(() => {
    if (!me) return;
    let saved = null;
    try {
      saved = localStorage.getItem(WARD_KEY);
    } catch {
      /* private mode */
    }
    const children = me.children || [];
    let valid = saved && children.some((c) => c.id === saved) ? saved : null;
    // A parent account has no student of its own. With approved children,
    // open on the first one rather than an empty dashboard.
    if (!valid && !me.hasOwnStudent && children.length) valid = children[0].id;
    setActiveStudent(valid);
    setActive(valid);
    setRestored(true);
    return () => setActiveStudent(null);
  }, [me]);

  if (loading) return <section className="section"><div className="wrap"><Loading /></div></section>;
  if (error) return <PortalMessage kind="error">{error}</PortalMessage>;
  if (!me || !restored) return <section className="section"><div className="wrap"><Loading /></div></section>;

  const ownId = me.hasOwnStudent ? me.uid : null;
  const activeId = active || ownId || me.children?.[0]?.id || null;
  const isSelf = activeId === me.uid && Boolean(me.hasOwnStudent);
  const child = isSelf || !activeId ? null : me.children?.find((c) => c.id === activeId);
  const campus = site.campuses.find((c) => c.id === (isSelf ? me.placement?.campus : child?.campus));
  const shownClass = isSelf ? me.placement?.class : child?.class;
  // Completed alumni have no school fees, but still need a result-checker PIN.
  const alumni = shownClass === GRADUATED;

  function choose(id) {
    // Set the header before the sections below mount and start fetching.
    const ward = id === me.uid ? null : id;
    setActiveStudent(ward);
    setActive(ward);
    try {
      if (ward) localStorage.setItem(WARD_KEY, ward);
      else localStorage.removeItem(WARD_KEY);
    } catch {
      /* private mode */
    }
  }

  return (
    <PortalShell
      me={me}
      title={child?.name || (isSelf ? me.name : "") || "Parent portal"}
      subtitle={`${shownClass || ""}${campus ? ` · ${campus.name}` : ""}`}
    >
      <div className="portal-stack">
        <ChildrenPanel
          selfId={me.uid}
          selfName={me.name}
          active={activeId}
          onSelect={choose}
          showSelf={Boolean(me.hasOwnStudent)}
          startOpen={!me.hasOwnStudent && !(me.children?.length)}
        />
        {activeId ? (
          <div key={activeId} className="portal-stack">
            <ChildDetails me={me} isSelf={isSelf} child={child} shownClass={shownClass} campus={campus} />
            {!alumni && <StudentFees />}
            <Pin me={me} />
            <CheckResult me={me} alumni={alumni} />
          </div>
        ) : (
          <section className="panel">
            <h2>Welcome to the parent portal</h2>
            <p className="field-note">
              You have not added any children yet. Use the form above to tell us about your
              first child; the school will confirm their place, then their results, fees and
              PIN will appear here.
            </p>
          </section>
        )}
        <section className="panel" id="password">
          <PasswordForm me={me} onChanged={refresh} />
        </section>
      </div>
    </PortalShell>
  );
}

// --- PIN --------------------------------------------------------------------

function Pin({ me }) {
  const [info, setInfo] = useState(null);
  const [pin, setPin] = useState(null);
  const act = useAction();

  async function load() {
    try {
      setInfo(await api("/api/student/pin", { method: "GET" }));
    } catch (e) {
      act.setError(e.message);
    }
  }
  useEffect(() => {
    load();
    // Back from Paystack: ?reference=... (Paystack also adds ?trxref=).
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference") || params.get("trxref");
    if (reference && params.get("payment") !== "fees") {
      window.history.replaceState(null, "", window.location.pathname);
      act
        .run(() => api("/api/student/pin", { body: { reference } }))
        .then((out) => {
          if (out) {
            setPin(out.pin);
            load();
          }
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pay() {
    const out = await act.run(() => api("/api/student/pin", { body: { action: "start" } }));
    if (out?.url) window.location.href = out.url;
  }

  async function collect() {
    const out = await act.run(() =>
      api("/api/student/pin", { body: { reference: info.pendingReference } })
    );
    if (out) {
      setPin(out.pin);
      load();
    }
  }

  async function regenerate() {
    if (!confirm("Generate a new PIN? Your old PIN for this session will stop working.")) return;
    const out = await act.run(() => api("/api/student/pin", { body: { action: "regenerate" } }));
    if (out) setPin(out.pin);
  }

  const price = info?.price ?? me.pinPrice;

  return (
    <section className="panel">
      <h2>Result-checker PIN · {me.session}</h2>
      <p className="field-note">
        You need a PIN to view results. A PIN costs ₦{Number(price).toLocaleString()} and is
        valid for the <strong>{me.session}</strong> session only. When the next session begins on
        1 September, you will need a new one. To view results from an earlier session, use the
        PIN bought during that session.
      </p>

      {!info ? (
        <Loading what="Checking your PIN" />
      ) : info.hasPin ? (
        <>
          <p className="notice notice-success">You have a PIN for the {info.session} session.</p>
          <div className="panel-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={regenerate} disabled={act.busy}>
              Lost it? Generate a new PIN
            </button>
          </div>
        </>
      ) : info.pendingReference ? (
        <>
          <p className="field-note">Your payment has been received. Get your PIN to finish.</p>
          <button type="button" className="btn btn-primary" onClick={collect} disabled={act.busy}>
            {act.busy ? "Getting your PIN…" : "Get my PIN"}
          </button>
        </>
      ) : info.paymentsEnabled ? (
        <button type="button" className="btn btn-primary" onClick={pay} disabled={act.busy}>
          {act.busy ? "Opening payment…" : `Pay ₦${Number(price).toLocaleString()} and get PIN`}
        </button>
      ) : (
        <>
          <button type="button" className="btn btn-primary" disabled>
            Pay ₦{Number(price).toLocaleString()} and get PIN
          </button>
          <p className="field-note">Online payment is coming soon.</p>
        </>
      )}

      {pin && (
        <div className="credential-card">
          <p>Your result-checker PIN for {info?.session || me.session}. Write it down — it is shown only once.</p>
          <code className="credential credential-pin">{pin.replace(/(\d{5})(\d{5})/, "$1 $2")}</code>
        </div>
      )}
      <Notice kind="error">{act.error}</Notice>
    </section>
  );
}

// --- Check result -----------------------------------------------------------

function CheckResult({ me, alumni = false }) {
  const [shown, setShown] = useState(null);
  const act = useAction();
  // The portal's first session is 2026/2027; nothing exists before it.
  const sessions = sessionOptions(2026);

  async function onSubmit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget).entries());
    setShown(null);
    const out = await act.run(() => api("/api/student/results", { body: f }));
    if (out) setShown(out);
  }

  return (
    <section className="panel">
      <h2>Check result</h2>
      <form className="inline-form" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="session">Session</label>
          <select id="session" name="session" defaultValue={me.session}>
            {sessions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="term">Term</label>
          <select id="term" name="term" defaultValue="1st">
            {TERMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pin">Result-checker PIN</label>
          <input
            id="pin"
            name="pin"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="10 digits"
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={act.busy}>
          {act.busy ? "Checking…" : "Check result"}
        </button>
      </form>
      {alumni && (
        <p className="field-note">
          As a graduate you pay no school fees, but a result-checker PIN is still
          needed for the session you are checking: a PIN only works for the session it
          was bought in.
        </p>
      )}
      <Notice kind="error">{act.error}</Notice>
      {shown && (
        <ResultSheet
          session={shown.session}
          term={shown.term}
          name={shown.name}
          email={me.email}
          result={shown.result}
          signature={shown.headSignature}
          passport={shown.passport}
          downloadable
        />
      )}
    </section>
  );
}

// --- Child details ----------------------------------------------------------
// Who is being viewed (the account's own student, or the selected child):
// passport photograph once the school has added one, with their bio data.

function ChildDetails({ me, isSelf, child, shownClass, campus }) {
  const bio = isSelf ? me.bio || {} : child?.bio || {};
  const studentId = isSelf ? me.uid : child?.id;
  const displayName = isSelf ? me.name : child?.name;

  return (
    <section className="panel">
      <h2>{isSelf ? "Bio data" : "Child details"}</h2>
      <div className="passport-details">
        <PassportPhoto studentId={studentId} name={displayName} />
        <dl className="details">
          {!isSelf && (
            <>
              <div className="details-row">
                <dt>Class</dt>
                <dd>{shownClass || <span className="muted">—</span>}</dd>
              </div>
              <div className="details-row">
                <dt>Campus</dt>
                <dd>{campus?.name || child?.campus || <span className="muted">—</span>}</dd>
              </div>
            </>
          )}
          {(me.bioFields || []).map((f) => (
            <div key={f.id} className="details-row">
              <dt>{f.label}</dt>
              <dd>{bio?.[f.id] || <span className="muted">—</span>}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="field-note">To correct anything here, please contact the school office.</p>
    </section>
  );
}
