"use client";

// Admin: change one bill — mark it paid or unpaid, or record how much has
// actually been handed in for it. Part payments are allowed on school fees
// only; any other fee has to be settled in full. Used in the admin's bill
// lists (Outstanding and Payments) so the office can write down a part
// payment without the parent paying online.

import { useState } from "react";
import { api } from "@/lib/firebase";
import { useAction } from "@/components/portal/PortalShell";

const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;

export default function BillActions({ uid, bill, onSaved }) {
  const [amount, setAmount] = useState("");
  const act = useAction();

  async function setPaid(paid) {
    // Marking a bill unpaid clears whatever has been recorded against it.
    if (!paid && bill.paidAmount > 0) {
      const sure = confirm(
        `Clear the ${naira(bill.paidAmount)} already recorded for ${bill.name}?`
      );
      if (!sure) return;
    }
    const out = await act.run(
      () => api("/api/admin/payments", { method: "PATCH", body: { uid, feeId: bill.id, paid } }),
      `${bill.name} marked ${paid ? "paid" : "unpaid"}.`
    );
    if (out && onSaved) onSaved(out);
  }

  async function recordAmount(e) {
    e.preventDefault();
    const value = Math.round(Number(amount));
    if (!Number.isFinite(value) || value < 1) {
      act.setError(`Enter how much has been paid for ${bill.name}.`);
      return;
    }
    if (value > bill.outstanding) {
      act.setError(`At most ${naira(bill.outstanding)} is still due on ${bill.name}.`);
      return;
    }
    const out = await act.run(
      () =>
        api("/api/admin/payments", { method: "PATCH", body: { uid, feeId: bill.id, amount: value } }),
      `${naira(value)} recorded for ${bill.name}.`
    );
    if (out) {
      setAmount("");
      if (onSaved) onSaved(out);
    }
  }

  // Only school fees can be part paid, and only while something is still due.
  const partPayable = bill.kind === "school" && !bill.paid && bill.outstanding > 0;

  return (
    <div className="bill-actions">
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={act.busy}
        onClick={() => setPaid(!bill.paid)}
      >
        {bill.paid ? "Mark unpaid" : "Mark paid"}
      </button>

      {partPayable && (
        <form className="bill-part" onSubmit={recordAmount} noValidate>
          <label className="sr-only" htmlFor={`part-${bill.id}`}>
            Amount paid for {bill.name}, of {naira(bill.outstanding)} due
          </label>
          <input
            id={`part-${bill.id}`}
            type="number"
            min="1"
            max={bill.outstanding}
            step="1"
            inputMode="numeric"
            placeholder={`of ${naira(bill.outstanding)} due`}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button type="submit" className="btn btn-ghost btn-sm" disabled={act.busy}>
            {act.busy ? "Saving…" : "Record"}
          </button>
        </form>
      )}

      {act.error && (
        <p className="form-status" data-state="error" role="alert">
          {act.error}
        </p>
      )}
      {act.message && (
        <p className="form-status" data-state="success" role="status">
          {act.message}
        </p>
      )}
    </div>
  );
}
