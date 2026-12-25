#!/usr/bin/env node
/**
 * Profess0rPay end-to-end payment test (uses the official Node.js SDK).
 *
 *   node scripts/test-payment.js            → create a ৳1 test invoice + verify it
 *   node scripts/test-payment.js verify <pp_id> → verify an invoice you paid
 *
 * Step 1 prints a hosted-checkout URL. Open it, pay the ৳1 invoice with any
 * live channel, then run step 2 (or the verify command) — "completed" confirms
 * the whole integration works exactly like the site does.
 *
 * Credential source order: PP_BASE_URL / PP_API_KEY env vars → Admin panel
 * values saved in the Realtime Database → the pre-configured defaults below.
 */

const { Profess0rPayClient } = require("./lib/profess0rpay.js");

const DEFAULT_BASE = "https://pay.mdmubarok.com";
const DEFAULT_KEY = "44a973ddf6f855b7fcc20932ceac2ce34d390565f2902651e6";
const RTDB = "https://md-mubarok-hossain-default-rtdb.firebaseio.com";

async function resolveCred() {
  let base = process.env.PP_BASE_URL || "";
  let key = process.env.PP_API_KEY || "";
  let source = "environment";
  if (!base || !key) {
    try {
      const res = await fetch(`${RTDB}/settings/credentials/onlinepayment.json`);
      const cred = await res.json();
      if (cred && cred.baseUrl && cred.apiKey) {
        base = base || cred.baseUrl;
        key = key || cred.apiKey;
        source = "Admin panel (Realtime Database)";
      }
    } catch {}
  }
  if (!base || !key) {
    base = base || DEFAULT_BASE;
    key = key || DEFAULT_KEY;
    source = "ppbridge defaults";
  }
  return { base, key, source };
}

async function main() {
  const { base, key, source } = await resolveCred();
  const client = new Profess0rPayClient(base, key);
  const cmd = process.argv[2] || "create";
  console.log(`Gateway : ${base}  (credential: ${source})\n`);

  if (cmd === "verify") {
    const ppId = process.argv[3] || "";
    if (!ppId) {
      console.error("Usage: node scripts/test-payment.js verify <pp_id>");
      process.exit(1);
    }
    const r = await client.verifyPayment(ppId);
    if (!r.ok) {
      console.error(`✗ Verification failed: ${r.error}`);
      process.exit(1);
    }
    console.log(`Status  : ${r.data.status}`);
    console.log(`Amount  : ${r.data.amount} ${r.data.currency || "BDT"}`);
    console.log(`TrxID   : ${r.data.transaction_id || "—"}`);
    console.log(
      r.data.status === "completed"
        ? "\n✓ Payment completed and verified — the site would now unlock downloads and place the order."
        : "\n• Payment not completed yet — finish it at the checkout page, then re-run."
    );
    return;
  }

  console.log("Step 1 — creating a ৳1 test invoice …\n");
  const r = await client.createPayment({
    full_name: "SDK Setup Test",
    email_address: "test@example.com",
    mobile_number: "01700000000",
    amount: 1,
    currency: "BDT",
    return_url: "https://example.com/checkout/success/",
    metadata: { type: "sdk-setup-test", at: Date.now() },
  });

  if (!r.ok) {
    console.error(`✗ create-payment failed: ${r.error}`);
    if (r.statusCode) console.error(`  HTTP ${r.statusCode}`);
    process.exit(1);
  }

  console.log(`✓ Invoice created`);
  console.log(`  pp_id : ${r.pp_id}`);
  console.log(`  pay   : ${r.pp_url}\n`);
  console.log("Step 2 — open the URL above, complete the ৳1 payment with any channel,");
  console.log("then verify either here or on the site:\n");
  console.log(`  node scripts/test-payment.js verify ${r.pp_id}`);

  const v = await client.verifyPayment(r.pp_id).catch((e) => ({ ok: false, error: e.message }));
  if (v.ok) {
    console.log(`\nCurrent gateway status: ${v.data.status} (expected "pending" until you pay)`);
  }
}

main().catch((e) => {
  console.error(`✗ ${e.message}`);
  process.exit(1);
});
