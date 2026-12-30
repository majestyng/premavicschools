// School fees and other fees.
//
//   fees/{id}                 { name, amount, kind: "school"|"other", class, campus,
//                               session, term, scope: "term"|"session",
//                               optional: bool, createdAt, createdBy }
//                             `scope` says what the fee is charged for: "term"
//                             (charged each term, so `term` is set) or "session"
//                             (charged once for the whole session, so `term` is
//                             null — PTA). `optional` fees (the school bus) may
//                             go unpaid without locking a result; everything
//                             else is compulsory.
//   feePayments/{id}/{uid}    { paidAmount, amount, paid, reference, at, history? }
//                             how much of a bill has been paid. School fees may
//                             be paid in parts (at least 70% first); `paid` is
//                             true once the whole bill is settled. Older records
//                             only had { reference, amount, at } and mean paid.
//   reminders/{uid}/{id}      { message, owed, at, by, seenAt? }
//                             shown once on the parent's portal: seenAt is set
//                             the first time it is handed out
//
// A fee applies to a student if it is for their campus (or every campus), and
// for their class in the session the fee is for (or every class). Bills from
// earlier sessions still count, until they are paid.

import { read, write, remove, adminDb } from "./firebase-admin";
import { ApiError } from "./api";
import { allStudents, audit } from "./portal";
import {
  classInSession,
  GRADUATED,
  sessionStartYear,
} from "@/lib/academic";
import {
  paystackConfigured,
  initializeTransaction,
  verifyTransaction,
  checkUsable,
} from "./paystack";

export const FEE_PURPOSE = "fees";
export const ALL_CLASSES = "All classes";
export const ALL_CAMPUSES = "all";
export const FEE_KINDS = ["school", "other"];

// Fees made before terms were added belong to the 1st term. A session fee has
// no term of its own: it is charged once and shows against every term.
export async function feeItems() {
  const all = (await read("fees")) || {};
  return Object.entries(all)
    // One node per fee, keyed by its own push id. That key is the fee's whole
    // identity — payments are filed under it — so it is applied last and can
    // never be shadowed by a stray field inside the record: two fees sharing
    // one id would make a single payment mark both of them paid. A record that
    // is not a fee at all is skipped instead of bringing every fee list down.
    .filter(([, f]) => f && typeof f === "object")
    .map(([id, f]) => {
      const scope = f.scope === "session" ? "session" : "term";
      return {
        ...f,
        id,
        name: String(f.name || "").trim(),
        amount: Number.isFinite(Number(f.amount)) ? Number(f.amount) : 0,
        scope,
        optional: Boolean(f.optional),
        term: scope === "session" ? null : f.term || "1st",
      };
    })
    .sort(
      (a, b) =>
        String(b.session || "").localeCompare(String(a.session || "")) ||
        String(a.name || "").localeCompare(String(b.name || ""))
    );
}

async function feePayments() {
  return (await read("feePayments")) || {};
}

/** Does this fee bill apply to this student? */
function appliesTo(item, student) {
  if (!student?.baseline?.class) return false;
  if (item.campus !== ALL_CAMPUSES && item.campus !== student.campus) return false;
  // Never bill a session before the student was placed in a class.
  if (sessionStartYear(item.session) < sessionStartYear(student.baseline.session || item.session)) {
    return false;
  }
  const cls = classInSession(student.baseline, item.session);
  if (!cls || cls === GRADUATED) return false;
  return item.class === ALL_CLASSES || item.class === cls;
}

/** Every bill that applies to one student, paid, part-paid or not. */
function billsFor(student, items, payments) {
  return items
    .filter((item) => appliesTo(item, student))
    .map((item) => {
      const amount = Number(item.amount);
      const rec = payments[item.id]?.[student.uid] || null;

      // Records written before part payments mean "paid in full". Newer ones
      // carry paidAmount, and `paid` is set once the bill is settled.
      let paidAmount = 0;
      let paid = false;
      if (rec) {
        if (rec.paidAmount === undefined && rec.paid === undefined) {
          paidAmount = amount;
          paid = true;
        } else {
          paidAmount = Math.min(Number(rec.paidAmount) || 0, amount);
          paid = rec.paid === undefined ? paidAmount >= amount : Boolean(rec.paid);
        }
      }

      return {
        id: item.id,
        name: item.name,
        kind: item.kind,
        session: item.session,
        term: item.term,
        scope: item.scope,
        optional: item.optional,
        class: classInSession(student.baseline, item.session),
        amount,
        paid,
        paidAmount: paid ? amount : paidAmount,
        outstanding: paid ? 0 : Math.max(amount - paidAmount, 0),
        paidAt: rec?.at || null,
      };
    });
}

// What is still owed counts part payments already made.
const owedOf = (bills) =>
  bills.filter((b) => !b.paid).reduce((n, b) => n + b.outstanding, 0);

/** A student's bills and what they still owe. */
export async function billsForStudent(uid) {
  const student = { uid, ...((await read(`students/${uid}`)) || {}) };
  const bills = billsFor(student, await feeItems(), await feePayments());
  return { bills, owed: owedOf(bills) };
}

/**
 * The fee lock on ONE term's result: only that term's compulsory bills have to
 * be clear. Fees for another term do not block this one, session-wide fees
 * (PTA) count against every term of their session, and an optional fee (the
 * school bus) never blocks a result at all. Returns the total owed and each
 * bill behind it with its amount, so the parent can be told exactly what to
 * clear before checking that term's result.
 */
export async function resultLockFor(uid, session, term) {
  const { bills } = await billsForStudent(uid);
  const dueForTerm = bills.filter(
    (b) => b.session === session && (b.scope === "session" || b.term === term)
  );
  const unpaid = dueForTerm.filter((b) => !b.paid && !b.optional);
  return {
    owed: unpaid.reduce((n, b) => n + b.outstanding, 0),
    unpaid: unpaid.map((b) => ({ name: b.name, amount: b.outstanding })),
  };
}

/** The admin's view: every item with who has paid and who has not, and the defaulters. */
export async function feeReport() {
  const items = await feeItems();
  const payments = await feePayments();
  const students = await allStudents();

  const rows = students.map((s) => ({
    uid: s.uid,
    name: s.bio?.fullName || "",
    email: s.email,
    bills: billsFor(s, items, payments),
  }));

  const defaulters = rows
    .map((r) => ({
      uid: r.uid,
      name: r.name,
      email: r.email,
      owed: owedOf(r.bills),
      unpaid: r.bills.filter((b) => !b.paid).map((b) => b.name),
    }))
    .filter((d) => d.owed > 0)
    .sort((a, b) => b.owed - a.owed);

  const itemsOut = items.map((item) => {
    const paid = [];
    const unpaid = [];
    for (const r of rows) {
      const bill = r.bills.find((b) => b.id === item.id);
      if (!bill) continue;
      (bill.paid ? paid : unpaid).push({ uid: r.uid, name: r.name || r.email, email: r.email, paidAt: bill.paidAt });
    }
    return { ...item, paid, unpaid };
  });

  return { items: itemsOut, defaulters };
}

/**
 * Admin "Outstanding" tab: every student who has not cleared all of their
 * bills, with the bills themselves — name, term, session, class, how much has
 * been paid and how much is still due — so one click shows exactly what is
 * owed and for which term. Sorted by the largest balance first.
 */
export async function outstandingReport() {
  const items = await feeItems();
  const payments = await feePayments();
  const students = await allStudents();

  return students
    .map((s) => {
      const bills = billsFor(s, items, payments).filter((b) => !b.paid);
      return {
        uid: s.uid,
        name: s.bio?.fullName || "",
        email: s.email,
        campus: s.campus || null,
        owed: bills.reduce((n, b) => n + b.outstanding, 0),
        bills: bills.map((b) => ({
          id: b.id,
          name: b.name,
          kind: b.kind,
          term: b.term,
          scope: b.scope,
          optional: b.optional,
          session: b.session,
          class: b.class,
          amount: b.amount,
          paidAmount: b.paidAmount,
          outstanding: b.outstanding,
        })),
      };
    })
    .filter((r) => r.bills.length > 0)
    .sort((a, b) => b.owed - a.owed);
}

/**
 * Admin: copy every fee for one term to another term (or session), keeping
 * the same names, prices and classes. A fee already on the target term is not
 * copied twice. Prices can then be changed on the target term.
 */
export async function copyFees({ fromSession, fromTerm, toSession, toTerm, by }) {
  const all = await feeItems();
  // Session fees belong to no term, so they travel with any term's copy but
  // are only copied once per session.
  const source = all.filter(
    (i) => i.session === fromSession && (i.scope === "session" || i.term === fromTerm)
  );
  if (!source.length) {
    throw new ApiError(`There are no fees for ${fromTerm} term, ${fromSession} to copy.`, 404);
  }
  const key = (i) => [i.scope, i.kind, i.name.toLowerCase(), i.class, i.campus].join("|");
  const have = new Set(
    all
      .filter((i) => i.session === toSession && (i.scope === "session" || i.term === toTerm))
      .map(key)
  );

  let copied = 0;
  let skipped = 0;
  for (const item of source) {
    if (have.has(key(item))) {
      skipped += 1;
      continue;
    }
    await adminDb().ref("fees").push().set({
      kind: item.kind,
      name: item.name,
      amount: item.amount,
      class: item.class,
      campus: item.campus,
      session: toSession,
      scope: item.scope,
      term: item.scope === "session" ? null : toTerm,
      optional: item.optional,
      createdAt: Date.now(),
      createdBy: by,
    });
    copied += 1;
  }
  await audit(by, "fees-copied", { fromSession, fromTerm, toSession, toTerm, copied, skipped });
  return { copied, skipped };
}

/**
 * Admin: mark one of a student's bills paid or unpaid, for example when a
 * parent paid at the school office. Marking paid keeps an existing Paystack
 * payment as it is.
 */
export async function setBillPaid({ uid, feeId, paid, by }) {
  const { bills } = await billsForStudent(uid);
  const bill = bills.find((b) => b.id === feeId);
  if (!bill) throw new ApiError("That bill does not apply to this student.", 404);

  const path = `feePayments/${feeId}/${uid}`;
  if (paid && !bill.paid) {
    // Keep any part payments already recorded in the history.
    const cur = (await read(path)) || {};
    await write(path, {
      ...cur,
      paidAmount: bill.amount,
      amount: bill.amount,
      paid: true,
      reference: "marked-by-admin",
      at: Date.now(),
      markedBy: by,
    });
  }
  if (!paid && (bill.paid || bill.paidAmount > 0)) await remove(path);
  await audit(by, paid ? "bill-marked-paid" : "bill-marked-unpaid", { uid, feeId, name: bill.name, amount: bill.amount });
  return billsForStudent(uid);
}

/**
 * Admin: record what has actually been handed in for a bill — for example a
 * part payment taken at the school office. Only school fees may be less than
 * the full amount (any amount at all, since this records what happened rather
 * than what the portal asks for online); every other fee has to be settled in
 * full. The bill is marked paid once the whole amount is in, and stays open —
 * with what has been received shown against it — until then.
 */
export async function setBillAmount({ uid, feeId, amount, by }) {
  const { bills } = await billsForStudent(uid);
  const bill = bills.find((b) => b.id === feeId);
  if (!bill) throw new ApiError("That bill does not apply to this student.", 404);

  const value = Math.round(Number(amount));
  if (!Number.isFinite(value) || value < 1) {
    throw new ApiError(`Enter how much has been paid for ${bill.name}.`, 400);
  }
  if (value > bill.amount) {
    throw new ApiError(
      `${bill.name} is ₦${bill.amount.toLocaleString()} in total, so ₦${value.toLocaleString()} cannot be recorded against it.`,
      400
    );
  }
  if (bill.kind !== "school" && value !== bill.amount) {
    throw new ApiError(`Only school fees can be paid in parts. ${bill.name} must be paid in full.`, 400);
  }

  const paid = value >= bill.amount;
  const path = `feePayments/${feeId}/${uid}`;
  const cur = (await read(path)) || {};
  await write(path, {
    ...cur,
    paidAmount: value,
    amount: bill.amount,
    paid,
    reference: paid ? "marked-by-admin" : "part-paid-by-admin",
    at: Date.now(),
    markedBy: by,
  });
  await audit(by, paid ? "bill-marked-paid" : "bill-part-paid", {
    uid,
    feeId,
    name: bill.name,
    amount: bill.amount,
    paidAmount: value,
  });
  return billsForStudent(uid);
}

// School fees may be paid in parts: at least this share first, the rest later.
export const MIN_PART = 0.7;

/** Is this amount allowed for this bill? Only school fees may be part-paid. */
function checkPartPayment(bill, amount) {
  if (!Number.isFinite(amount) || amount < 1) throw new ApiError("Enter how much to pay.", 400);
  if (amount > bill.outstanding) {
    throw new ApiError(
      `You can pay at most ₦${bill.outstanding.toLocaleString()} for ${bill.name}.`,
      400
    );
  }
  if (bill.kind !== "school") {
    if (amount !== bill.outstanding) {
      throw new ApiError(`Only school fees can be paid in parts. ${bill.name} must be paid in full.`, 400);
    }
    return;
  }
  const after = bill.paidAmount + amount;
  const minimum = Math.ceil(bill.amount * MIN_PART);
  if (after < bill.amount && after < minimum) {
    throw new ApiError(
      `Pay at least ${Math.round(MIN_PART * 100)}% of ${bill.name} (₦${(minimum - bill.paidAmount).toLocaleString()}) now, or the whole balance.`,
      400
    );
  }
}

/**
 * Pay the chosen bills in one Paystack checkout.
 *   items: [{ id, amount? }]  amount defaults to the whole outstanding balance.
 * Only school fees may be less than their outstanding balance (70% minimum).
 */
export async function startFeeCheckout({ uid, email, items, callbackUrl }) {
  if (!paystackConfigured()) throw new ApiError("Online payment is coming soon.", 503);
  const student = { uid, ...((await read(`students/${uid}`)) || {}) };
  const payments = await feePayments();
  const bills = billsFor(student, await feeItems(), payments);

  const chosen = [];
  const seen = new Set();
  for (const raw of items || []) {
    const id = String(raw?.id ?? raw ?? "");
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const bill = bills.find((b) => b.id === id);
    if (!bill || bill.paid) {
      throw new ApiError("Some of those bills are already paid or no longer apply.", 400);
    }
    const amount = raw?.amount === undefined ? bill.outstanding : Math.round(Number(raw.amount));
    checkPartPayment(bill, amount);
    chosen.push({ id: bill.id, name: bill.name, amount });
  }
  if (!chosen.length) throw new ApiError("Choose the bills to pay.", 400);

  return initializeTransaction({
    email,
    amountNaira: chosen.reduce((n, c) => n + c.amount, 0),
    purpose: FEE_PURPOSE,
    metadata: { uid, items: chosen.map(({ id, amount }) => ({ id, amount })) },
    callbackUrl,
  });
}

/**
 * Mark the bills in a successful fee payment as paid. Used by the webhook and
 * when the browser returns from Paystack. Safe to run twice.
 */
export async function recordFeePayment(tx) {
  const meta = tx.metadata || {};
  // New checkouts send items with the amount paid toward each bill; older
  // ones sent itemIds only, which paid each bill in full.
  const requested = Array.isArray(meta.items)
    ? meta.items.map((i) => ({ id: String(i?.id || ""), amount: Number(i?.amount) }))
    : Array.isArray(meta.itemIds)
      ? meta.itemIds.map((id) => ({ id: String(id), amount: null }))
      : null;
  if (meta.purpose !== FEE_PURPOSE || !meta.uid || !requested) {
    return { ok: false, reason: "That payment was not for school fees." };
  }
  const usable = checkUsable(tx);
  if (usable) return { ok: false, reason: usable };

  const student = { uid: meta.uid, ...((await read(`students/${meta.uid}`)) || {}) };
  const payments = await feePayments();
  const bills = billsFor(student, await feeItems(), payments);

  const open = [];
  for (const want of requested) {
    const bill = bills.find((b) => b.id === want.id);
    if (!bill || bill.paid) continue;
    const amount =
      want.amount === null || !Number.isFinite(want.amount) || want.amount < 1
        ? bill.outstanding
        : Math.min(want.amount, bill.outstanding);
    open.push({ bill, amount });
  }
  if (!open.length) return { ok: true };

  const due = open.reduce((n, o) => n + o.amount, 0);
  if (Number(tx.amount) / 100 < due) {
    await audit("paystack", "fees-underpaid", { uid: meta.uid, reference: tx.reference, due, paid: Number(tx.amount) / 100 });
    return { ok: false, reason: `The amount paid is less than ₦${due.toLocaleString()}.` };
  }

  for (const { bill, amount } of open) {
    await adminDb()
      .ref(`feePayments/${bill.id}/${meta.uid}`)
      .transaction((cur) => {
        // The webhook and the browser's return can both report one payment.
        if (cur?.history?.[tx.reference]) return undefined;
        // A record from before part payments already counted as fully paid.
        if (cur && cur.paidAmount === undefined) return undefined;
        const prev = cur ? Number(cur.paidAmount) || 0 : 0;
        const next = Math.min(prev + amount, bill.amount);
        return {
          ...(cur || {}),
          paidAmount: next,
          amount: bill.amount,
          paid: next >= bill.amount,
          reference: tx.reference,
          at: Date.now(),
          history: { ...(cur?.history || {}), [tx.reference]: amount },
        };
      });
  }
  await audit("paystack", "fees-paid", {
    uid: meta.uid,
    reference: tx.reference,
    items: open.map((o) => o.bill.name),
    amount: due,
  });
  return { ok: true };
}

/** The browser's return from Paystack: confirm the payment, then record it. */
export async function redeemFeePayment(uid, reference) {
  const tx = await verifyTransaction(reference);
  if (!tx) throw new ApiError("We could not confirm that payment.", 402);
  if (tx.metadata?.uid !== uid) throw new ApiError("That payment is not yours.", 403);
  const out = await recordFeePayment(tx);
  if (!out.ok) throw new ApiError(out.reason, 402);
}

/** Admin: a reminder for each parent with money owed, shown on their portal. */
export async function sendReminders(uids, by) {
  const report = await feeReport();
  const targets = report.defaulters.filter((d) => !uids || uids.includes(d.uid));
  for (const d of targets) {
    const message =
      `Outstanding payment of ₦${d.owed.toLocaleString()} for ${d.unpaid.join(", ")}. ` +
      "Please clear it from your portal. A term's result can be checked once that term's compulsory fees are paid in full.";
    await adminDb()
      .ref(`reminders/${d.uid}`)
      .push({ message, owed: d.owed, at: Date.now(), by });
  }
  return targets.length;
}

/**
 * The latest unseen reminder, marked as seen so it appears once (at the
 * parent's next login), not every time the portal loads. Older unseen
 * reminders are retired with it: they carry the same outstanding-fees
 * message, and showing each in turn would nag on several logins.
 */
export async function takeReminders(uid) {
  const all = (await read(`reminders/${uid}`)) || {};
  const unseen = Object.entries(all)
    .filter(([, r]) => !r.seenAt)
    .map(([id, r]) => ({ id, ...r }))
    .sort((a, b) => b.at - a.at);
  if (!unseen.length) return [];

  const seenAt = Date.now();
  const ref = adminDb().ref(`reminders/${uid}`);
  await Promise.all(unseen.map((r) => ref.child(r.id).update({ seenAt })));
  return [unseen[0]];
}

/** Validate an item sent by the admin. */
export function cleanItem(data, { partial = false } = {}) {
  const out = {};
  if (!partial || data.name !== undefined || data.kind !== undefined) {
    const kind = data.kind ?? "other";
    if (!FEE_KINDS.includes(kind)) throw new ApiError("Choose school fees or another fee.", 400);
    out.kind = kind;
  }
  if (data.name !== undefined || !partial) {
    const name = String(data.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
    if (!name) throw new ApiError("Give the fee a name.", 400);
    out.name = name;
  }
  if (data.amount !== undefined || !partial) {
    const amount = Math.round(Number(data.amount));
    if (!Number.isFinite(amount) || amount < 1 || amount > 10_000_000) {
      throw new ApiError("Enter an amount in naira, greater than zero.", 400);
    }
    out.amount = amount;
  }
  if (data.scope !== undefined || !partial) {
    const scope = data.scope ?? "term";
    if (scope !== "term" && scope !== "session") {
      throw new ApiError("Choose whether this fee is charged per term or per session.", 400);
    }
    out.scope = scope;
  }
  if (data.optional !== undefined) out.optional = Boolean(data.optional);
  return out;
}
