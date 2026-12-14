// /api/paystack/webhook — Paystack calls this for every payment event.
// Set this URL in Paystack: Settings > API Keys & Webhooks > Webhook URL.
//
// Only requests signed with our secret key are accepted. Every successful
// charge is written to paystackTransactions, so the school has a record of
// every payment, whatever it was for. A PIN payment is also recorded as
// pending, so the student can collect the PIN even if they closed the browser.

import { write, read } from "@/lib/server/firebase-admin";
import { signatureValid, paymentKey } from "@/lib/server/paystack";
import { recordPaidPin } from "@/lib/server/pins";
import { recordFeePayment } from "@/lib/server/fees";

export async function POST(request) {
  const raw = await request.text();
  if (!signatureValid(raw, request.headers.get("x-paystack-signature"))) {
    return new Response("Invalid signature", { status: 401 });
  }

  const event = JSON.parse(raw);
  if (event.event !== "charge.success" || !event.data?.reference) {
    return new Response("Ignored", { status: 200 });
  }

  const tx = event.data;
  const key = paymentKey(tx.reference);
  if (!(await read(`paystackTransactions/${key}`))) {
    await write(`paystackTransactions/${key}`, {
      reference: tx.reference,
      amount: Number(tx.amount) / 100,
      currency: tx.currency,
      purpose: tx.metadata?.purpose || null,
      uid: tx.metadata?.uid || null,
      email: tx.customer?.email || null,
      domain: tx.domain,
      paidAt: tx.paid_at || null,
      receivedAt: Date.now(),
    });
  }

  await recordPaidPin(tx);
  await recordFeePayment(tx);
  return new Response("OK", { status: 200 });
}
