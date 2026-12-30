// The school's published fee price list, loaded in one click from the
// administrator's Fees tab. Keeping it here means the whole term's fees are
// created together, with the right campus, class, term and optional flags,
// instead of being typed in one row at a time.
//
// Prices are per class and per campus. Only the PTA levy is `scope: "session"`
// — charged once for the whole session, so it has no term of its own; the
// school bus is charged every term like the rest. `optional: true` fees (the
// school bus) never lock a result.

import { adminDb, update } from "./firebase-admin";
import { audit } from "./portal";
import { feeItems } from "./fees";
import { ApiError } from "./api";
import { CLASSES, GRADUATED, assignableSessions } from "@/lib/academic";

const SESSION = "2026/2027";
const TERM = "2nd";

// campus, then the fees charged there: name, type, and each class's price.
const SCHEDULE = [
  // ---------------------------------------------------------------- Ogun (Ota)
  {
    campus: "ogun",
    fees: [
      {
        name: "School fees",
        kind: "school",
        prices: {
          Preschool: 18000,
          "KG 1": 22000,
          "KG 2": 22000,
          "Nursery 1": 22000,
          "Nursery 2": 22000,
          "Year 1": 22000,
          "Year 2": 22000,
          "Year 3": 25000,
          "Year 4": 25000,
          "Year 6": 25000,
        },
      },
      {
        name: "Exam fee",
        kind: "other",
        prices: {
          Preschool: 3000,
          "KG 1": 4000,
          "KG 2": 4000,
          "Nursery 1": 5000,
          "Nursery 2": 5000,
          "Year 1": 5000,
          "Year 2": 5000,
          "Year 3": 5000,
          "Year 4": 5000,
          "Year 6": 5000,
        },
      },
      {
        name: "Afternoon lesson",
        kind: "other",
        prices: {
          "KG 1": 5000,
          "KG 2": 5000,
          "Nursery 1": 5000,
          "Nursery 2": 5000,
          "Year 1": 5000,
          "Year 2": 5000,
          "Year 3": 5000,
          "Year 4": 5000,
          "Year 6": 15000, // ₦5,000 a month for three months
        },
      },
      {
        name: "Career day",
        kind: "other",
        prices: {
          Preschool: 6000,
          "KG 1": 6000,
          "KG 2": 6000,
          "Nursery 1": 6000,
          "Nursery 2": 6000,
          "Year 1": 6000,
          "Year 2": 6000,
          "Year 3": 6000,
          "Year 4": 6000,
          "Year 6": 6000,
        },
      },
    ],
  },

  // ----------------------------------------------------------------- Lagos
  {
    campus: "lagos",
    fees: [
      {
        name: "School fees",
        kind: "school",
        prices: {
          Preschool: 18000, // as charged at Ogun
          "KG 1": 50000,
          "KG 2": 50000,
          "Nursery 1": 60000,
          "Nursery 2": 60000,
          "Year 1": 60000,
          "Year 2": 60000,
          "Year 3": 65000,
          "Year 4": 65000,
          "Year 6": 65000,
        },
      },
      {
        name: "Exam fee",
        kind: "other",
        prices: {
          Preschool: 3000,
          "KG 1": 4000,
          "KG 2": 4000,
          "Nursery 1": 5000,
          "Nursery 2": 5000,
          "Year 1": 5000,
          "Year 2": 5000,
          "Year 3": 5000,
          "Year 4": 5000,
          "Year 6": 5000,
        },
      },
      {
        name: "Afternoon lesson",
        kind: "other",
        prices: {
          "KG 1": 8000,
          "KG 2": 8000,
          "Nursery 1": 8000,
          "Nursery 2": 8000,
          "Year 1": 8000,
          "Year 2": 8000,
          "Year 3": 8000,
          "Year 4": 8000,
          "Year 6": 21000, // ₦7,000 a month for three months
        },
      },
      {
        name: "Career day",
        kind: "other",
        prices: {
          Preschool: 6000,
          "KG 1": 7000,
          "KG 2": 7000,
          "Nursery 1": 7000,
          "Nursery 2": 7000,
          "Year 1": 7000,
          "Year 2": 7000,
          "Year 3": 7000,
          "Year 4": 7000,
          "Year 6": 7000,
        },
      },
      {
        name: "Chess",
        kind: "other",
        prices: {
          "Nursery 2": 6000,
          "Year 1": 6000,
          "Year 2": 6000,
          "Year 3": 6000,
          "Year 4": 6000,
          "Year 6": 6000,
        },
      },
      {
        name: "PTA levy",
        kind: "other",
        scope: "session",
        prices: {
          "KG 1": 3000,
          "KG 2": 3000,
          "Nursery 1": 3000,
          "Nursery 2": 3000,
          "Year 1": 3000,
          "Year 2": 3000,
          "Year 3": 3000,
          "Year 4": 3000,
          "Year 6": 3000,
        },
      },
      {
        name: "School run (bus)",
        kind: "other",
        optional: true,
        prices: {
          "KG 1": 60000,
          "KG 2": 60000,
          "Nursery 1": 60000,
          "Nursery 2": 60000,
          "Year 1": 60000,
          "Year 2": 60000,
          "Year 3": 60000,
          "Year 4": 60000,
          "Year 6": 60000,
        },
      },
    ],
  },
];

/** What the button loads: "2nd term, 2026/2027". */
export const SCHEDULE_LABEL = `2nd term, ${SESSION}`;

/** The price list as rows ready to be written to `fees`. */
function expand() {
  const rows = [];
  for (const campus of SCHEDULE) {
    for (const fee of campus.fees) {
      const scope = fee.scope === "session" ? "session" : "term";
      for (const [cls, amount] of Object.entries(fee.prices)) {
        rows.push({
          name: fee.name,
          kind: fee.kind,
          amount,
          class: cls,
          campus: campus.campus,
          session: SESSION,
          scope,
          term: scope === "session" ? null : TERM,
          optional: Boolean(fee.optional),
        });
      }
    }
  }
  return rows;
}

// A fee already in the database: same session, term, campus, class and name.
// The price is not part of the key: a fee that is already there is matched by
// name and charge, then brought up to the price list — never duplicated.
const key = (r) =>
  [r.session, r.scope, r.term || "", r.campus, r.class, r.name.toLowerCase()].join("|");

// The same fee ignoring how it is charged: used to find a fee that is already
// there but stored under the wrong scope, so it can be corrected in place
// instead of being created a second time.
const identity = (r) => [r.session, r.campus, r.class, r.name.toLowerCase()].join("|");

// What the price list owns on a fee: its price, how often it is charged, and
// whether it is compulsory. Everything else (name, class, campus, who created
// it) is left exactly as it is.
const OWNED = ["amount", "scope", "term", "optional"];

/**
 * Create every fee in the price list, and bring the ones already there up to
 * it. Safe to run again: a fee that already matches is skipped, so pressing
 * the button twice never doubles the fees; one that differs — the wrong price,
 * or stored as once-per-session when it should be per term, like the bus — is
 * corrected where it stands, keeping any payments made against it.
 */
export async function loadFeeSchedule({ by }) {
  if (!assignableSessions().includes(SESSION)) {
    throw new ApiError(
      `The fee price list is for ${SESSION}, which can no longer be charged for.`,
      409
    );
  }

  const rows = expand();
  const bad = rows.find((r) => !CLASSES.includes(r.class) || r.class === GRADUATED);
  if (bad) throw new ApiError(`The price list mentions an unknown class: ${bad.class}.`, 500);

  const existing = await feeItems();
  const byKey = new Map(existing.map((i) => [key(i), i]));
  const bySession = new Map(
    existing.filter((i) => i.scope === "session").map((i) => [identity(i), i])
  );

  let created = 0;
  let updated = 0;
  let skipped = 0;
  for (const row of rows) {
    const found =
      byKey.get(key(row)) || (row.scope === "term" ? bySession.get(identity(row)) : null);
    if (!found) {
      await adminDb()
        .ref("fees")
        .push()
        .set({ ...row, createdAt: Date.now(), createdBy: by });
      created += 1;
      continue;
    }

    const want = {
      amount: row.amount,
      scope: row.scope,
      term: row.term ?? null,
      optional: Boolean(row.optional),
    };
    const changes = {};
    for (const field of OWNED) {
      if ((found[field] ?? null) !== want[field]) changes[field] = want[field];
    }
    if (Object.keys(changes).length) {
      await update(`fees/${found.id}`, changes);
      updated += 1;
    } else {
      skipped += 1;
    }
  }

  await audit(by, "fee-schedule-loaded", {
    session: SESSION,
    term: TERM,
    created,
    updated,
    skipped,
  });
  return { created, updated, skipped, label: SCHEDULE_LABEL, total: rows.length };
}
