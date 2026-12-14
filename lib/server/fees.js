// School fees and other fees.
//
//   fees/{id}                 { name, amount, kind: "school"|"other", class, campus, session, createdAt, createdBy }
//   feePayments/{id}/{uid}    { reference, amount, at }   a bill is paid once this exists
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

// Fees made before terms were added belong to the 1st term.
export async function feeItems() {
  const all = (await read("fees")) || {};
  return Object.entries(all)
    .map(([id, f]) => ({ id, ...f, term: f.term || "1st" }))
    .sort((a, b) => (b.session || "").localeCompare(a.session || "") || a.name.localeCompare(b.name));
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

/** Every bill that applies to one student, paid or not. */
function billsFor(student, items, payments) {
  return items
    .filter((item) => appliesTo(item, student))
    .map((item) => {
      const paid = payments[item.id]?.[student.uid] || null;
      return {
        id: item.id,
        name: item.name,
        kind: item.kind,
        session: item.session,
        term: item.term,
        class: classInSession(student.baseline, item.session),
        amount: Number(item.amount),
        paid: Boolean(paid),
        paidAt: paid?.at || null,
      };
    });
}

const owedOf = (bills) => bills.filter((b) => !b.paid).reduce((n, b) => n + b.amount, 0);

/** A student's bills and what they still owe. */
export async function billsForStudent(uid) {
  const student = { uid, ...((await read(`students/${uid}`)) || {}) };
  const bills = billsFor(student, await feeItems(), await feePayments());
  return { bills, owed: owedOf(bills) };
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
 * Admin: copy every fee for one term to another term (or session), keeping
 * the same names, prices and classes. A fee already on the target term is not
 * copied twice. Prices can then be changed on the target term.
 */
export async function copyFees({ fromSession, fromTerm, toSession, toTerm, by }) {
  const all = await feeItems();
  const source = all.filter((i) => i.session === fromSession && i.term === fromTerm);
  if (!source.length) {
    throw new ApiError(`There are no fees for ${fromTerm} term, ${fromSession} to copy.`, 404);
  }
  const key = (i) => [i.kind, i.name.toLowerCase(), i.class, i.campus].join("|");
  const have = new Set(all.filter((i) => i.session === toSession && i.term === toTerm).map(key));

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
      term: toTerm,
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
    await write(path, { reference: "marked-by-admin", amount: bill.amount, at: Date.now(), markedBy: by });
  }
  if (!paid && bill.paid) await remove(path);
  await audit(by, paid ? "bill-marked-paid" : "bill-marked-unpaid", { uid, feeId, name: bill.name, amount: bill.amount });
  return billsForStudent(uid);
}

/** Pay the chosen bills in one Paystack checkout. */
export async function startFeeCheckout({ uid, email, itemIds, callbackUrl }) {
  if (!paystackConfigured()) throw new ApiError("Online payment is coming soon.", 503);
  const student = { uid, ...((await read(`students/${uid}`)) || {}) };
  const payments = await feePayments();
  const chosen = billsFor(student, await feeItems(), payments).filter((b) => itemIds.includes(b.id) && !b.paid);
  if (!chosen.length || chosen.length !== new Set(itemIds).size) {
    throw new ApiError("Some of those bills are already paid or no longer apply.", 400);
  }
  return initializeTransaction({
    email,
    amountNaira: owedOf(chosen),
    purpose: FEE_PURPOSE,
    metadata: { uid, itemIds: chosen.map((b) => b.id) },
    callbackUrl,
  });
}

/**
 * Mark the bills in a successful fee payment as paid. Used by the webhook and
 * when the browser returns from Paystack. Safe to run twice.
 */
export async function recordFeePayment(tx) {
  const meta = tx.metadata || {};
  if (meta.purpose !== FEE_PURPOSE || !meta.uid || !Array.isArray(meta.itemIds)) {
    return { ok: false, reason: "That payment was not for school fees." };
  }
  const usable = checkUsable(tx);
  if (usable) return { ok: false, reason: usable };

  const student = { uid: meta.uid, ...((await read(`students/${meta.uid}`)) || {}) };
  const payments = await feePayments();
  const open = billsFor(student, await feeItems(), payments).filter(
    (b) => meta.itemIds.includes(b.id) && !b.paid
  );
  if (!open.length) return { ok: true };

  const due = owedOf(open);
  if (Number(tx.amount) / 100 < due) {
    await audit("paystack", "fees-underpaid", { uid: meta.uid, reference: tx.reference, due, paid: Number(tx.amount) / 100 });
    return { ok: false, reason: `The amount paid is less than ₦${due.toLocaleString()}.` };
  }

  for (const bill of open) {
    await adminDb()
      .ref(`feePayments/${bill.id}/${meta.uid}`)
      .transaction((cur) =>
        cur ? undefined : { reference: tx.reference, amount: bill.amount, at: Date.now() }
      );
  }
  await audit("paystack", "fees-paid", {
    uid: meta.uid,
    reference: tx.reference,
    items: open.map((b) => b.name),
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
      "Please clear it from your portal. Results are available once all payments are cleared.";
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
  return out;
}
