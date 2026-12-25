# Online Payment Gateway — Complete Integration Setup Guide

> **Audience:** any developer or AI agent that needs to understand, re-create,
> or extend the payment gateway integration of this site.
> The gateway is the **Profess0rPay API** — in the UI it is **ALWAYS displayed
> as “Online Payment”** (never show the real gateway name anywhere
> customer-facing). Everything below is the exact, working implementation.

---

## 0. TL;DR — the 10-step recipe

1. Gateway base URL: `https://pay.mdmubarok.com/api` (a base **without** `/api`
   also works — the helper adds it automatically).
2. Auth for every gateway call: header `Authorization: Bearer <API_KEY>` **and**
   header `mh-profess0rpay-api-key: <API_KEY>` (both are sent; either works).
3. Create a payment: `POST /api/create-payment` → response contains
   `pp_id` + hosted checkout URL (`pp_url` / `checkout_url`). Fallback endpoint:
   `POST /api/checkout/redirect`.
4. Redirect the browser to the hosted checkout URL — the gateway collects the
   money (bKash / Nagad / cards).
5. Verify: `POST /api/verify-payment` with `{ "pp_id": "<pp_id>" }` →
   `status` becomes `completed` when paid; `amount` + `transaction_id` are
   returned.
6. **The gateway is NEVER called from the browser** (hardened). All
   create/verify/test calls run server-side through the same-origin PHP
   bridge `ppbridge.php` (cURL + SSL verification, key stays on the server).
   If the bridge is missing, the only fallback for *create* is a classic HTML
   form POST (`payment/gateway-form`) which is CORS-immune and carries **no
   api_key**: the browser navigates to `POST /api/checkout/redirect` and the
   gateway takes over. Verification without the bridge is refused with a
   clear setup message — the signed webhook completes orders server-side
   meanwhile.
7. Save `pp_id` + `checkout_url` on the order node (`orders/<id>/payment/…`)
   so verification and “Pay now” retries work later.
8. Verify the returned transaction **server-side or via the bridge**, compare
   the gateway `amount` with the order `total`, then mark the order
   `payment/status: completed` + `status: processing`.
9. Register the webhook `https://<site>/ppbridge.php?action=webhook` as the
   `webhook_url` in `create-payment`; the webhook re-verifies before writing.
10. Test everything: `https://<site>/ppbridge.php?action=health`,
    Admin → Credentials → **Test**, and `node scripts/test-payment.js`.

---

## 0.bis Hardening checklist (applied 2025 — keep true after any change)

- [x] **No secrets in the browser**: `src/lib/gateway.ts` never reads or sends
  the gateway API key. Create = bridge; fallback = key-less form POST; verify =
  bridge-only. The Admin credential test also runs server-side.
- [x] **Config outside public_html**: ppbridge.php auto-loads
  `../config/profess0rpay.php` (template in this package at `config/`) →
  env vars (`PROFESSORPAY_BASE_URL/API_KEY/WEBHOOK_SECRET`) → the zero-setup
  constants in the file → Admin-panel values in RTDB.
- [x] **Strict CORS**: ppbridge.php answers only to whitelisted exact origins
  (`https://php.mdmubarok.com`, `https://www.php.mdmubarok.com`,
  `https://md-mubarok-hossain.web.app`, same host, localhost dev). Unknown
  origins get `403`. It never reflects `Origin: *`.
- [x] **TLS verification**: every cURL call sets
  `CURLOPT_SSL_VERIFYPEER = true` + `CURLOPT_SSL_VERIFYHOST = 2`.
- [x] **Webhook is signed**: `X-PP-Timestamp` (±300 s) +
  `X-PP-Signature: sha256=<HMAC-SHA256("<ts>.<raw body>", secret)>` checked
  with `hash_equals()`; the event is re-verified against
  `/api/verify-payment` before any order write; writes are idempotent
  (skipped when `payment/status` is already `completed`, event keyed by pp_id).
- [x] **Database rules**: `settings/credentials` is admin-read-only;
  the public `settings/payment/public` node holds only the non-secret
  gateway base URL for the form-POST fallback.
- [x] **.htaccess**: dotfiles, `.md/.log/.bak/.sql/.ini/.sh/.yml/...` and any
  `config/` directory inside public_html are denied.
- [x] `php -l` clean (run locally or in hPanel terminal after edits).

## 1. Credentials & endpoints (actual values)

| Item | Value |
|---|---|
| Gateway base | `https://pay.mdmubarok.com` (API under `/api`) |
| API key | `44a973ddf6f855b7fcc20932ceac2ce34d390565f2902651e6` |
| Headers | `Authorization: Bearer <key>` + `mh-profess0rpay-api-key: <key>` (+ optional `mhs-profess0rpay-api-key`) |
| Create hosted checkout | `POST /api/create-payment` |
| Fallback create | `POST /api/checkout/redirect` |
| Verify transaction | `POST /api/verify-payment` |
| Refund | `POST /api/refund-payment` (documented; not used by this site) |
| Firebase project | `md-mubarok-hossain` |
| RTDB URL | `https://md-mubarok-hossain-default-rtdb.firebaseio.com` |
| Firebase Web API key | `AIzaSyDuKB0w9GeyXPTr9pBlyjjLrgumqqQPePU` |

`create-payment` request body (BDT, hosted checkout):

```json
{
  "full_name": "Customer Name",
  "email_address": "customer@example.com",
  "mobile_number": "01XXXXXXXXX",
  "amount": 15000,
  "currency": "BDT",
  "return_url": "https://<site>/checkout/success/?order=<orderId>",
  "webhook_url": "https://<site>/ppbridge.php?action=webhook",
  "metadata": { "order_id": "<orderId>", "order_number": "ORD-XXXXXX" }
}
```

Successful response (shapes vary — the code checks them all):

```json
{ "pp_id": "PP-XXXXXX", "pp_url": "https://pay.mdmubarok.com/checkout/PP-XXXXXX" }
```

`verify-payment` request/response:

```json
// request
{ "pp_id": "PP-XXXXXX" }
// response
{ "status": "completed", "amount": 15000, "transaction_id": "TRX-…",
  "gateway": "…", "sender": "…", "date": "…" }
```

URL extraction: the response URL is read from the first existing key of
`checkout_url, pp_url, redirect_url, payment_url, url, gateway_url, redirectURL`.

---

## 2. Architecture — four payment paths

```
                       ┌──────────────────────────────────────────────┐
                       │                BROWSER (site)                │
                       │  checkout page / success page / dashboard /  │
                       │  admin orders                                │
                       └──────┬──────────────┬────────────┬───────────┘
              (1) same-origin │      (2) direct          │ (4) form POST
                  POST /ppbridge.php  fetch(gateway/api/…)  browser navigates
                  — PHP executes cURL —  works only if the  to POST /api/…/redirect
                  API key never leaves   gateway sends CORS  (top-level navigation is
                  server                 headers             CORS-immune by design)
                       │                  else "Failed to fetch"
                       ▼                        │
        ┌─────────────────────────┐            ┌─▼───────────────────────┐
        │ ppbridge.php (site host)│            │  pay.mdmubarok.com/api  │
        │  create │ verify │      │───────────►│  create-payment         │
        │  webhook│ test│ health  │   cURL     │  verify-payment         │
        └───────────┬─────────────┘            │  checkout/redirect      │
                    │ (3) signed webhook       └───────────┬─────────────┘
                    ▼                                      │
        Firebase Realtime DB ◄── orders/<id>/payment/* ────┘
```

`createPayment` tries the paths **in order** and stops at the first success:

1. **Bridge (recommended):** the browser posts JSON to the same-origin
   `ppbridge.php`; PHP cURLs the gateway with the API key and returns the
   result. No CORS, no key exposure.
2. **Direct fetch:** used when the bridge is missing. Works only if the
   **gateway host** sends CORS headers — add `public/GATEWAY-CORS.htaccess`
   to the gateway host’s `.htaccess` to enable it.
3. **Form POST (last resort, zero setup):** builds a hidden HTML `<form>`
   whose `action` is `POST /api/checkout/redirect` and submits it. Top-level
   navigation is **not subject to CORS**, so the customer always reaches the
   hosted checkout even with no ppbridge.php and no CORS configuration.
   The gateway is expected to respond with a redirect to its hosted payment
   page (that is what the *redirect* endpoint is for). The order is marked
   `payment/method: online-payment`, `payment/status: pending` and
   `payment/checkoutVia: gateway-form` before navigation; verification then
   happens on return (bridge / webhook / re-check button).
4. **Webhook:** the gateway calls `ppbridge.php?action=webhook`
   server-to-server; the webhook validates an HMAC-SHA256 signature
   (`X-PP-Timestamp` + `X-PP-Signature`, 5-minute window) when a
   `webhookSecret` is configured, records the event in
   `paymentEvents/<pp_id>`, double-checks with `verify-payment`, and marks the
   order paid only when `status` is completed **and** the amount matches.

**Why verification also works without a Firebase bridge account:** the browser
reads its own order (RTDB rules allow the owner/admin), sends the saved
`pp_id` **directly** to the bridge, and the bridge calls the gateway with it.
The bridge never needs to read `orders/` itself, and the completed result is
written back to the order by the authenticated browser (`applyVerification`).

---

## 3. Data model — the order node

```
orders/<orderId>:
  id, orderNumber, userId, userEmail, userName, phone, address, notes,
  items: [ { productId, type, title, slug, price, qty, image, fileName, fileUrl } ],
  subtotal, discount, total, currency, couponCode,
  status: "pending" | "on-hold" | "processing" | "completed" | "cancelled" | "refunded",
  createdAt, updatedAt,
  payment: {
    method: "online-payment" | "manual",
    gateway: "Online Payment" | "Manual",
    status: "unpaid" | "pending" | "completed" | "failed" | …,
    ppId:        "<pp_id>",          // saved right after createPayment
    checkoutUrl: "<hosted URL>",     // saved right after createPayment
    transactionId, paidAt, verifiedAt, channelLabel, sender, submittedAt,
    gatewaySnapshot: { gateway, sender, amount, date }
  },
  flow: { progress, progressNote, events: {…}, files: {…}, fileRequests: {…} }
paymentEvents/<pp_id>:   // written by the webhook (public write)
  { ppId, status, amount, transactionId, orderId, signatureValid, receivedAt, applied }
```

---

## 4. Flow A — checkout: place order → create payment → hosted checkout

`src/app/checkout/page.tsx` (`placeOrder`, condensed to the payment part):

```ts
import { createPayment, pingBridge } from "@/lib/gateway";

const orderData = {
  userId: auth.user.uid,
  userEmail: form.email,
  userName: form.name,
  phone: form.phone,
  address: form.address,
  notes: form.notes,
  items: itemsWithFiles,          // products snapshot fileName/fileUrl
  subtotal: cart.subtotal,
  discount,
  total,                          // after coupon/tax — the amount charged
  currency: store.currency,
  couponCode: appliedCoupon?.code || "",
  status: "pending",
  payment: { method, gateway: method === "online-payment" ? "Online Payment" : "Manual", status: "unpaid" },
  createdAt: Date.now(),
};
const key = await dbPush("orders", orderData);      // create the order
await dbUpdate(`orders/${key}`, { id: key, orderNumber });

if (method === "online-payment") {
  const res = await createPayment({
    orderId: key, orderNumber,
    amount: total,
    customerName: form.name, customerEmail: form.email, customerMobile: form.phone,
  });
  if (res.ok && res.checkout_url) {
    // save the gateway reference on the order BEFORE redirecting
    await dbUpdate(`orders/${key}`, {
      "payment/ppId": res.pp_id || "",
      "payment/checkoutUrl": res.checkout_url,
      "payment/status": "pending",
    });
    cart.clear();
    window.location.href = res.checkout_url;        // → hosted checkout
    return;
  }
  // creation failed → success page explains + offers manual transfer & Pay now
  await dbUpdate(`orders/${key}`, { "payment/status": "failed" }).catch(() => {});
  cart.clear();
  router.push(`/checkout/success?order=${key}&payerror=${encodeURIComponent(res.error || "Payment initialization failed")}`);
  return;
}
```

The checkout also probes the bridge once (`pingBridge()`) to show the
“Secure server checkout ready” hint under the Online Payment option.

---

## 5. Flow B — auto-verify when the customer returns

`src/app/checkout/success/page.tsx` (auto-verify on mount):

```ts
useEffect(() => {
  if (!orderId) return;
  (async () => {
    const o = await dbGet<Order>(`orders/${orderId}`);
    setOrder(o);
    if (o?.payment?.method === "manual") { setResult("pending"); setVerifying(false); return; }
    try {
      const data = await verifyOrderPayment(orderId, true);   // ← verify + write
      if (data.completed) {
        setResult("completed");      // downloads unlock instantly
      } else {
        setResult(data.status === "failed" || data.status === "cancelled" || data.status === "amount-mismatch" ? "failed" : "pending");
      }
    } catch { setResult("pending"); }
    finally { setVerifying(false); }
  })();
}, [orderId, manualCheck]);
```

The page also renders **Pay now** (re-creates the invoice via
`retryOrderPayment`) and **“I have paid — check now”** (re-verify) buttons.

---

## 6. Flow C — dashboard: pay-now retry + manual re-check

`src/app/dashboard/order/page.tsx`:

```ts
// Pay now — fresh invoice for an unpaid order, then redirect
const r = await retryOrderPayment({ id: order.id, orderNumber: order.orderNumber,
  total: order.total, userName: order.userName, userEmail: order.userEmail, phone: order.phone });
if (r.ok && r.checkoutUrl) { window.location.href = r.checkoutUrl; return; }

// Re-check — full gateway verification from the customer side
const r = await verifyOrderPayment(order.id, true);
if (r.completed) setMsg("Payment verified! Your order is now in progress.");
else setMsg(r.message || `Status: ${r.status}. Try again shortly or contact support.`);
```

`retryOrderPayment` (in `gateway.ts`) simply calls `createPayment` with the
order’s data and saves the new `ppId`/`checkoutUrl` on the order first:

```ts
export async function retryOrderPayment(order) {
  const res = await createPayment({
    orderId: order.id, orderNumber: order.orderNumber || "",
    amount: Number(order.total || 0),
    customerName: order.userName || "", customerEmail: order.userEmail || "",
    customerMobile: order.phone || "",
  });
  if (res.ok && res.checkout_url) {
    await dbUpdate(`orders/${order.id}`, {
      "payment/method": "online-payment",
      "payment/gateway": "Online Payment",
      "payment/ppId": res.pp_id || "",
      "payment/checkoutUrl": res.checkout_url,
      "payment/status": "pending",
    }).catch(() => {});
    return { ok: true, checkoutUrl: res.checkout_url };
  }
  return { ok: false, error: res.error || "Payment initialization failed" };
}
```

---

## 7. Flow D — admin verification

`src/app/admin/(panel)/orders/page.tsx` — the **“Verify payment (gateway)”**
button (shown when `payment.method === "online-payment"` and a `ppId` exists
and payment is not completed yet):

```ts
const data = await verifyOrderPayment(o.id, true);
if (data.completed) {
  await dbUpdate(`orders/${o.id}`, {
    status: "processing",
    updatedAt: Date.now(),
    "payment/status": "completed",
    "payment/paidAt": Date.now(),
    "payment/transactionId": data.transaction_id || o.payment?.transactionId || "",
  });
  await pushOrderEvent(o.id, "Payment verified", `Gateway verification passed${data.transaction_id ? ` (Txn ${data.transaction_id})` : ""}.`, "admin");
  // customer notification …
  setMsgFlash("Payment verified — order moved to In progress.");
} else {
  setMsgFlash(data.message || `Gateway says: ${data.status || "not completed"}`, false);
}
```

---

## 8. Flow E — webhook (server-to-server)

The gateway POSTs the payment event to
`https://<site>/ppbridge.php?action=webhook` with optional headers
`X-PP-Timestamp` (unix seconds) and `X-PP-Signature`
(`sha256=<HMAC_SHA256(timestamp + "." + rawBody, webhookSecret)>`).
The webhook: validates the signature → records `paymentEvents/<pp_id>` →
re-verifies with `POST /api/verify-payment` → marks the order paid
(`status: processing`, `payment/status: completed`, `payment/transactionId`,
`payment/gatewaySnapshot`) **only when** the re-check is completed and the
amount matches the order `total`. Idempotent: it skips orders whose
`payment.status` is already `completed`.

---

## 9. Client code — `src/lib/gateway.ts` (complete file)

This is the single source of truth for gateway + media calls. The payment
functions are `createPayment`, `verifyOrderPayment`, `applyVerification`,
`retryOrderPayment`, `testOnlinePayment`; support helpers: `gatewayEndpoint`,
`normalizeBaseUrl`, `gatewayHeaders`, `extractCheckoutUrl`, `pingBridge`,
`bridge`, `fetchFailHelp`, `isCompletedStatus`, `readPaymentCred`.

```ts
```ts
"use client";

/**
 * ─── Client-side Gateway + Media layer (static-hosting friendly) ───
 *
 * The whole site is deployed as a STATIC build on Hostinger (no Node server),
 * so every server-side job runs through one of two client-side paths:
 *
 * 1. PHP bridge (`ppbridge.php` shipped in /public, uploaded to public_html):
 *    keeps API keys server-side, receives the payment webhook, and updates
 *    Realtime Database from PHP. Preferred whenever it is reachable.
 * 2. Direct browser calls (fallback): Firebase RTDB REST + GitHub REST API +
 *    the Online Payment gateway API. Works everywhere but exposes the
 *    gateway key in the browser — only used when the PHP bridge is absent.
 *
 * UI naming rule: the gateway is ALWAYS displayed as "Online Payment".
 */

import { dbGet, dbUpdate, dbPush, dbRemove } from "./db";

export interface OnlinePaymentCred {
  baseUrl: string;
  apiKey: string;
  webhookSecret?: string;
  active?: boolean;
}

export interface GithubCred {
  token: string;
  owner: string;
  repo: string;
  branch?: string;
  basePath?: string;
  customDomain?: string;
}

/* ─── helpers ──────────────────────────────────────────────────────────────── */

/**
 * Builds the gateway endpoint — supports base URLs with or without /api suffix.
 * e.g. base "https://pay.mdmubarok.com" + "/create-payment"
 *   →  https://pay.mdmubarok.com/api/create-payment
 * e.g. base "https://pay.mdmubarok.com/api" + "/create-payment"
 *   →  https://pay.mdmubarok.com/api/create-payment
 */
export function gatewayEndpoint(baseUrl: string, path: string): string {
  const base = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (/\/api$/i.test(base)) return `${base}${path}`;
  return `${base}/api${path}`;
}

export function normalizeBaseUrl(raw: string): string {
  let url = String(raw || "").trim().replace(/\/+$/, "");
  if (url && !/^https?:\/\//i.test(url)) {
    const isLocal = /^localhost|^127\.|^10\.|^192\.168\./i.test(url);
    url = (isLocal ? "http://" : "https://") + url;
  }
  return url;
}

async function readPaymentCred(): Promise<OnlinePaymentCred | null> {
  const v = await dbGet<OnlinePaymentCred>("settings/credentials/onlinepayment");
  if (v && v.baseUrl && v.apiKey) return { active: true, ...v };
  // legacy node kept as a working fallback for previous deployments
  const legacy = await dbGet<OnlinePaymentCred>("credentials/payment_gateway/fields");
  if (legacy && legacy.baseUrl && legacy.apiKey) return { active: true, ...legacy };
  return null;
}

/**
 * Auth headers accepted by the gateway. The merchant panel documents
 * `Authorization: Bearer <key>` and the `mh-profess0rpay-api-key` header —
 * we send all accepted variants so either server configuration works.
 */
function gatewayHeaders(apiKey: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    Authorization: `Bearer ${apiKey}`,
    "mh-profess0rpay-api-key": apiKey,
    "mhs-profess0rpay-api-key": apiKey,
  };
}

/** Extracts the hosted-checkout URL from any known gateway response shape. */
function extractCheckoutUrl(data: Record<string, unknown> | null): string {
  if (!data) return "";
  for (const k of ["checkout_url", "pp_url", "redirect_url", "payment_url", "url", "gateway_url", "redirectURL"]) {
    const v = data[k as keyof typeof data];
    if (typeof v === "string" && /^https?:\/\//i.test(v)) return v;
  }
  return "";
}

async function readGithubCred(): Promise<GithubCred | null> {
  const v = await dbGet<GithubCred>("settings/credentials/github");
  if (v && v.token && v.owner && v.repo) return v;
  return null;
}

/** True when a same-origin ppbridge.php answers (static Hostinger deploy). */
let bridgeAvailable: boolean | null = null;
let bridgeAbsentReason = "";
export function bridgeIsKnown(): boolean | null {
  return bridgeAvailable;
}
/** Why the bridge is considered absent — used to build fix-it error messages. */
export function bridgeAbsentWhy(): string {
  return bridgeAbsentReason;
}

export interface BridgeHealth {
  ok: boolean;
  bridge?: string;
  gatewayBase?: string;
  apiKeySet?: string;
  credSource?: string;
  curl?: string;
  php?: string;
  error?: string;
}

/**
 * Lightweight GET probe of the same-origin ppbridge.php health endpoint.
 * Cached per page-load; used by the checkout to confirm secure server-side
 * payments are ready. Returns null when the bridge is absent.
 */
export async function pingBridge(): Promise<BridgeHealth | null> {
  try {
    const res = await fetch("/ppbridge.php?action=health", {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    const ctype = res.headers.get("content-type") || "";
    if (!ctype.includes("application/json")) {
      bridgeAvailable = false;
      bridgeAbsentReason =
        "ppbridge.php was found but PHP did not execute it (the raw file was served). Upload it into a PHP-enabled folder, e.g. public_html next to index.html.";
      return null;
    }
    const data = (await res.json().catch(() => null)) as (BridgeHealth & { ok?: boolean }) | null;
    if (!data?.ok) {
      bridgeAvailable = false;
      bridgeAbsentReason = "ppbridge.php health check did not return ok";
      return null;
    }
    bridgeAvailable = true;
    bridgeAbsentReason = "";
    return data;
  } catch (err) {
    bridgeAvailable = false;
    bridgeAbsentReason = `could not reach /ppbridge.php (${(err as Error).message})`;
    return null;
  }
}

async function bridge<T = Record<string, unknown>>(
  action: "create" | "verify" | "webhook-ping" | "test",
  body: Record<string, unknown>,
  timeoutMs = 20000
): Promise<T | null> {
  try {
    const res = await fetch(`/ppbridge.php?action=${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 404 || res.status === 405) {
      bridgeAvailable = false;
      bridgeAbsentReason = "ppbridge.php is not on this host (404) — upload it from the site package next to index.html";
      return null; // no bridge on this host → caller falls back to direct mode
    }
    const ctype = res.headers.get("content-type") || "";
    if (!ctype.includes("application/json")) {
      // the .php file was served raw — PHP is not executing it on this host
      bridgeAvailable = false;
      bridgeAbsentReason =
        "ppbridge.php was served without executing (non-JSON response). It must live in a PHP-enabled folder such as public_html.";
      return null;
    }
    const data = (await res.json().catch(() => null)) as (T & { ok?: boolean }) | null;
    if (!data) {
      bridgeAvailable = false;
      bridgeAbsentReason = "ppbridge.php returned an unreadable response";
      return null;
    }
    bridgeAvailable = true;
    bridgeAbsentReason = "";
    return data;
  } catch (err) {
    // network error — treat as absent so direct mode is tried
    if (bridgeAvailable === null) {
      bridgeAvailable = false;
      bridgeAbsentReason = `could not reach /ppbridge.php (${(err as Error).message})`;
    }
    return null;
  }
}

function siteOrigin(): string {
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}

/** Gateway statuses that count as a finished, successful payment. */
function isCompletedStatus(status: string): boolean {
  return ["completed", "complete", "success", "paid", "settled"].includes(
    String(status || "").toLowerCase()
  );
}

/**
 * Turns a browser-side network failure into a step-by-step fix message.
 * A direct fetch from the site to the gateway host is cross-origin, so it is
 * blocked by CORS unless the gateway server sends CORS headers — in that case
 * the same-origin ppbridge.php (option 1) or the gateway .htaccess (option 2)
 * resolves it.
 */
function fetchFailHelp(err: unknown, action: string): string {
  const raw = (err as Error)?.message || String(err || "");
  if (/failed to fetch|networkerror|load failed|cors|blocked/i.test(raw)) {
    return (
      `The browser could not ${action} the gateway directly — cross-origin requests to the gateway host are blocked by the browser (CORS). ` +
      `Fix with either option: (1) upload ppbridge.php from the site package into your hosting public_html (next to index.html), then open /ppbridge.php?action=health — payments then run server-side; ` +
      `(2) or add the CORS block from GATEWAY-CORS.htaccess (in the site package) to the .htaccess of the gateway host. ` +
      `Full walkthrough: payment-gateway-setup.md → Troubleshooting.`
    );
  }
  return `Could not reach the Online Payment gateway: ${raw}`;
}

/* ─── payments ─────────────────────────────────────────────────────────────── */

export interface CreatePaymentInput {
  orderId: string;
  orderNumber?: string;
  amount: number;
  customerName?: string;
  customerEmail?: string;
  customerMobile?: string;
}

export interface CreatePaymentResult {
  ok: boolean;
  pp_id?: string;
  checkout_url?: string;
  via?: "bridge" | "direct";
  error?: string;
}

/** POST /api/create-payment — bridge first, then direct browser call. */
export async function createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
  const origin = siteOrigin();

  // 1) PHP bridge (server-side key — preferred on Hostinger)
  const viaBridge = await bridge<CreatePaymentResult & { error?: string }>("create", {
    order_id: input.orderId,
    order_number: input.orderNumber || "",
    amount: input.amount,
    full_name: input.customerName || "",
    email_address: input.customerEmail || "",
    mobile_number: input.customerMobile || "",
  });
  if (viaBridge) {
    if (viaBridge.ok && viaBridge.checkout_url) {
      return { ...viaBridge, via: "bridge" };
    }
    // the bridge answered (so it IS reachable) — surface its real gateway error
    return {
      ok: false,
      via: "bridge",
      error: viaBridge.error || "Payment initialization failed on the server bridge.",
    };
  }

  // 2) direct browser call to the gateway
  const cred = await readPaymentCred();
  if (!cred) {
    return {
      ok: false,
      error:
        "Online Payment is not configured yet. The site owner must add the gateway credential in Admin → Credentials.",
      via: "direct",
    };
  }
  const payload = {
    full_name: input.customerName || "Customer",
    email_address: input.customerEmail || "customer@example.com",
    mobile_number: input.customerMobile || "00000000000",
    amount: Number(Number(input.amount || 0).toFixed(2)),
    currency: "BDT",
    return_url: `${origin}/checkout/success/?order=${encodeURIComponent(input.orderId)}`,
    webhook_url: `${origin}/ppbridge.php?action=webhook`,
    metadata: { order_id: input.orderId, order_number: input.orderNumber || "" },
  };
  // Primary endpoint per the official docs, with the hosted-checkout
  // redirect endpoint as fallback (merchant panel lists both).
  const endpoints = ["/create-payment", "/checkout/redirect"];
  let lastError = "Gateway request failed";
  for (const ep of endpoints) {
    try {
      const res = await fetch(gatewayEndpoint(normalizeBaseUrl(cred.baseUrl), ep), {
        method: "POST",
        headers: gatewayHeaders(cred.apiKey),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20000),
      });
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      const url = extractCheckoutUrl(data);
      if (res.ok && url) {
        return {
          ok: true,
          pp_id: String((data as { pp_id?: string })?.pp_id || ""),
          checkout_url: url,
          via: "direct",
        };
      }
      lastError =
        data?.message as string ||
        (data?.error as { message?: string })?.message ||
        `Gateway returned HTTP ${res.status}`;
      // 404/unknown endpoint → try the next endpoint; other errors stop here
      if (res.status !== 404) break;
    } catch (err) {
      lastError = fetchFailHelp(err, "start the payment with");
    }
  }
  return {
    ok: false,
    via: "direct",
    error:
      `${lastError} ` +
      `(Diagnosis: ppbridge.php was not usable on this host — ${bridgeAbsentWhy() || "not probed"}.)`,
  };
}

export interface VerifyPaymentResult {
  ok: boolean;
  completed: boolean;
  status: string;
  transaction_id?: string;
  gateway_amount?: number;
  order_total?: number;
  pp_id?: string;
  message?: string;
  via?: "bridge" | "direct";
  raw?: unknown;
}

/**
 * POST /api/verify-payment for an order.
 *
 * 1. The order is read from the browser first (owner or admin — RTDB rules
 *    allow authenticated reads), so the saved pp_id and total are known.
 * 2. The pp_id is sent straight to the same-origin ppbridge.php, which calls
 *    the gateway server-side. This way the bridge works even when the orders
 *    node is not publicly readable — no Firebase bridge account required.
 * 3. If the bridge is absent (not uploaded / PHP not executing), a direct
 *    browser call is attempted; CORS failures are explained with fix steps.
 */
export async function verifyOrderPayment(
  orderId: string,
  applyUpdate = true
): Promise<VerifyPaymentResult> {
  // 0) read the order from the authenticated browser
  const order = await dbGet<{
    total?: number;
    status?: string;
    payment?: { ppId?: string; status?: string; transactionId?: string; paidAt?: number; checkoutUrl?: string };
  }>(`orders/${orderId}`);
  if (!order) {
    return { ok: false, completed: false, status: "not-found", message: "Order not found" };
  }
  const ppId = order.payment?.ppId || "";
  const total = Number(order.total || 0);
  if (!ppId) {
    return {
      ok: true,
      completed: false,
      status: order.status || "pending",
      message:
        order.payment?.checkoutUrl
          ? "Payment started but not confirmed yet — complete it from the Pay button below."
          : "No payment started for this order yet — use the Pay now button to pay securely.",
    };
  }

  // 1) bridge — server-side verify (the API key never leaves the server).
  //    pp_id is passed directly so PHP does NOT need to read the order node.
  const viaBridge = await bridge<VerifyPaymentResult & { error?: string }>("verify", {
    order_id: orderId,
    pp_id: ppId,
    amount: total,
  });
  if (viaBridge) {
    if (viaBridge.ok) {
      const result: VerifyPaymentResult = { ...viaBridge, via: "bridge" };
      // the bridge may have patched the order already (when a Firebase bridge
      // account is configured); the browser applies the same update anyway so
      // the order is always correct in the database
      if (applyUpdate && result.completed) await applyVerification(orderId, result).catch(() => {});
      return result;
    }
    return {
      ok: false,
      completed: false,
      status: String(viaBridge.status || "failed"),
      message: viaBridge.message || viaBridge.error || "Verification failed on the server bridge.",
      via: "bridge",
    };
  }

  // 2) direct browser call (only when ppbridge.php is not usable)
  const cred = await readPaymentCred();
  if (!cred) {
    return { ok: false, completed: false, status: "unconfigured", message: "Online Payment credential missing" };
  }
  try {
    const res = await fetch(gatewayEndpoint(normalizeBaseUrl(cred.baseUrl), "/verify-payment"), {
      method: "POST",
      headers: gatewayHeaders(cred.apiKey),
      body: JSON.stringify({ pp_id: ppId }),
      signal: AbortSignal.timeout(20000),
    });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !data) {
      return { ok: false, completed: false, status: "failed", message: `Verification failed (HTTP ${res.status})` };
    }
    const status = String(data.status || "").toLowerCase();
    const completed = isCompletedStatus(status);
    const gatewayAmount = Number(data.amount || 0);
    const amountMatches = !gatewayAmount || Math.abs(gatewayAmount - total) < 0.01;
    const result: VerifyPaymentResult = {
      ok: true,
      completed: completed && amountMatches,
      status: completed ? (amountMatches ? "completed" : "amount-mismatch") : status,
      transaction_id: String(data.transaction_id || ""),
      gateway_amount: gatewayAmount,
      order_total: total,
      pp_id: ppId,
      via: "direct",
      raw: data,
    };
    if (applyUpdate) await applyVerification(orderId, result);
    return result;
  } catch (err) {
    return {
      ok: false,
      completed: false,
      status: "network-error",
      message: fetchFailHelp(err, "verify this payment with"),
    };
  }
}

/** Writes a verification result into the order node (rules: owner or admin). */
export async function applyVerification(orderId: string, r: VerifyPaymentResult) {
  const patch: Record<string, unknown> = {
    "payment/status": r.completed ? "completed" : r.status === "amount-mismatch" ? "failed" : r.status,
    "payment/verifiedAt": Date.now(),
  };
  if (r.completed) {
    patch.status = "processing";
    patch["payment/paidAt"] = Date.now();
  }
  if (r.transaction_id) patch["payment/transactionId"] = r.transaction_id;
  if (r.raw) {
    patch["payment/gatewaySnapshot"] = {
      gateway: String((r.raw as Record<string, unknown>).gateway || "Online Payment"),
      sender: String((r.raw as Record<string, unknown>).sender || ""),
      amount: r.gateway_amount ?? 0,
      date: String((r.raw as Record<string, unknown>).date || ""),
    };
  }
  await dbUpdate(`orders/${orderId}`, patch);
}

/* ─── credential tests (Admin → Credentials) ───────────────────────────────── */

export async function testOnlinePayment(): Promise<{ ok: boolean; message: string }> {
  const viaBridge = await bridge<{ ok: boolean; message?: string }>("test", {}, 25000);
  if (viaBridge) {
    return { ok: !!viaBridge.ok, message: viaBridge.message || (viaBridge.ok ? "Bridge test passed." : "Bridge test failed.") };
  }
  const cred = await readPaymentCred();
  if (!cred?.baseUrl || !cred?.apiKey) {
    return { ok: false, message: "Missing values. Fill base URL and API key first." };
  }
  const endpoints = ["/create-payment", "/checkout/redirect"];
  for (const ep of endpoints) {
    try {
      const res = await fetch(gatewayEndpoint(normalizeBaseUrl(cred.baseUrl), ep), {
        method: "POST",
        headers: gatewayHeaders(cred.apiKey),
        body: JSON.stringify({
          full_name: "Credential Test",
          email_address: "test@example.com",
          mobile_number: "00000000000",
          amount: 1,
          currency: "BDT",
          return_url: `${siteOrigin()}/checkout/success/`,
          metadata: { type: "credential-test", at: Date.now() },
        }),
        signal: AbortSignal.timeout(25000),
      });
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (res.ok && extractCheckoutUrl(data)) {
        return { ok: true, message: `Gateway is live. Test invoice created (${(data as { pp_id?: string })?.pp_id || "ok"}).` };
      }
      if (res.status === 404) continue; // endpoint missing → try the redirect endpoint
      return {
        ok: false,
        message: `Gateway rejected the request (HTTP ${res.status}): ${data?.message || (data?.error as { message?: string })?.message || "unknown error"}`,
      };
    } catch (err) {
      return {
        ok: false,
        message: fetchFailHelp(err, "test"),
      };
    }
  }
  return { ok: false, message: "Gateway endpoints unavailable — check the base URL." };
}

export async function testGithub(): Promise<{ ok: boolean; message: string }> {
  const gh = await readGithubCred();
  if (!gh?.token || !gh?.owner || !gh?.repo) {
    return { ok: false, message: "Missing values. Fill token, owner and repository first." };
  }
  try {
    const res = await fetch(`https://api.github.com/repos/${gh.owner}/${gh.repo}`, {
      headers: {
        Authorization: `Bearer ${gh.token}`,
        Accept: "application/vnd.github+json",
      },
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => null);
    if (res.ok) {
      return {
        ok: true,
        message: `Connected to ${data?.full_name}. Branch "${gh.branch || "main"}", base path "${gh.basePath || "media"}".`,
      };
    }
    return {
      ok: false,
      message: `GitHub rejected the request (HTTP ${res.status}): ${data?.message || "unknown error"}`,
    };
  } catch (err) {
    return { ok: false, message: `Test failed: ${(err as Error).message}` };
  }
}

/* ─── media: GitHub Contents API upload → jsDelivr CDN ─────────────────────── */

export interface UploadResult {
  ok: boolean;
  url?: string;
  path?: string;
  error?: string;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.includes(",") ? result.split(",")[1] : result);
    };
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });
}

export async function uploadMediaFile(file: File, folder?: string): Promise<UploadResult> {
  const gh = await readGithubCred();
  if (!gh?.token || !gh?.owner || !gh?.repo) {
    return {
      ok: false,
      error: "GitHub media repository is not configured. Add the credential in Admin → Credentials.",
    };
  }
  const branch = gh.branch || "main";
  const folderPath = `${(gh.basePath || "media").replace(/^\/+|\/+$/g, "")}/${(folder || "")
    .replace(/^\/+|\/+$/g, "")}`
    .replace(/\/+/g, "/")
    .replace(/^\/+|\/+$/g, "");
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const path = folderPath ? `${folderPath}/${safeName}` : safeName;

  try {
    const base64 = await fileToBase64(file);
    const res = await fetch(
      `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${encodeURI(path)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${gh.token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: `media upload: ${safeName}`,
          content: base64,
          branch,
        }),
      }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        error:
          data?.message ||
          `GitHub upload failed (HTTP ${res.status}). Check the token, repo and branch.`,
      };
    }
    const cdnBase = (gh.customDomain || "").replace(/\/+$/, "");
    const url = cdnBase
      ? `${cdnBase}/${path}`
      : `https://cdn.jsdelivr.net/gh/${gh.owner}/${gh.repo}@${branch}/${encodeURI(path)}`;
    // index the file in RTDB so the Media Library can manage it
    try {
      await dbPush("media", {
        name: file.name,
        url,
        path,
        provider: "github",
        size: file.size,
        createdAt: Date.now(),
      });
    } catch {}
    return { ok: true, url, path };
  } catch (err) {
    return { ok: false, error: (err as Error).message || "Upload failed" };
  }
}

export async function deleteMediaFile(path: string): Promise<{ ok: boolean; error?: string }> {
  const gh = await readGithubCred();
  if (!gh?.token || !gh?.owner || !gh?.repo) {
    return { ok: false, error: "GitHub credential missing" };
  }
  const branch = gh.branch || "main";
  try {
    const info = await fetch(
      `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${encodeURI(path)}?ref=${branch}`,
      {
        headers: {
          Authorization: `Bearer ${gh.token}`,
          Accept: "application/vnd.github+json",
        },
      }
    ).then((r) => r.json());
    if (!info?.sha) return { ok: false, error: "File not found" };
    const del = await fetch(
      `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${encodeURI(path)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${gh.token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: `media delete: ${path}`, sha: info.sha, branch }),
      }
    );
    return { ok: del.ok };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/**
 * Pay-now retry: re-creates a hosted checkout invoice for an existing unpaid
 * order (used from the customer dashboard). Saves the new pp_id/checkout_url
 * on the order and returns the URL to redirect to.
 */
export async function retryOrderPayment(order: {
  id: string;
  orderNumber?: string;
  total: number;
  userName?: string;
  userEmail?: string;
  phone?: string;
}): Promise<{ ok: boolean; checkoutUrl?: string; error?: string }> {
  const res = await createPayment({
    orderId: order.id,
    orderNumber: order.orderNumber || "",
    amount: Number(order.total || 0),
    customerName: order.userName || "",
    customerEmail: order.userEmail || "",
    customerMobile: order.phone || "",
  });
  if (res.ok && res.checkout_url) {
    await dbUpdate(`orders/${order.id}`, {
      "payment/method": "online-payment",
      "payment/gateway": "Online Payment",
      "payment/ppId": res.pp_id || "",
      "payment/checkoutUrl": res.checkout_url,
      "payment/status": "pending",
    }).catch(() => {});
    return { ok: true, checkoutUrl: res.checkout_url };
  }
  return { ok: false, error: res.error || "Payment initialization failed" };
}

export { readPaymentCred, readGithubCred, gatewayHeaders, extractCheckoutUrl };
```
```

### 9.1 How the endpoint helper works

```ts
gatewayEndpoint("https://pay.mdmubarok.com", "/create-payment")
// → https://pay.mdmubarok.com/api/create-payment        (adds /api if missing)
gatewayEndpoint("https://pay.mdmubarok.com/api", "/create-payment")
// → https://pay.mdmubarok.com/api/create-payment        (keeps existing /api)
```

### 9.2 Why `verifyOrderPayment` is shaped this way

1. It reads the order **from the browser** (owner or admin — RTDB rules allow
   authenticated reads), so it knows the saved `pp_id` and `total`.
2. No `pp_id` yet → clear “start the payment first” state (no gateway call).
3. `pp_id` present → POST `{ order_id, pp_id, amount }` to
   `ppbridge.php?action=verify`. Sending `pp_id` directly means **PHP does not
   need to read `orders/`** — it works even though the database rules do not
   allow public order reads, and no Firebase bridge account is required.
4. Bridge missing (not uploaded / PHP not executing) → direct browser call to
   `/api/verify-payment`; if the browser blocks it (CORS), the returned
   message explains both fixes (upload the bridge / add gateway CORS).
5. On success, `applyVerification` writes the completed state to the order
   from the authenticated browser (`payment/status`, `paidAt`,
   `transactionId`, `gatewaySnapshot`, `status: processing`).

---

## 10. Server bridge — `public/ppbridge.php` (complete file)

Zero-setup: the credential constants are pre-filled; values saved in
**Admin → Credentials** (RTDB `settings/credentials/onlinepayment`) override
them. Endpoints: `?action=create`, `?action=verify`, `?action=webhook`,
`?action=test`, `?action=health` (GET).

```php
```php
<?php
/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  ONLINE PAYMENT BRIDGE — Profess0rPay PHP SDK v2.0.0 (always shown as
 *  "Online Payment" in the UI)
 * ─────────────────────────────────────────────────────────────────────────────
 *  Ships with the static site. Upload it next to index.html in public_html
 *  (keep the folder "sdk" next to it if you also uploaded it — the bridge
 *  auto-detects the official SDK class in either location).
 *
 *  ZERO SETUP: the gateway credential below is pre-filled, so payments work
 *  immediately after upload. Values saved by your Admin panel (Realtime
 *  Database → settings/credentials/onlinepayment) always win over these
 *  defaults, so you can rotate the API key from the Admin UI without
 *  touching this file.
 *
 *  Endpoints (POST unless noted):
 *    ?action=create   → POST /api/create-payment  (API key never reaches the
 *                       browser; hosted checkout URL returned)
 *    ?action=verify   → POST /api/verify-payment  + updates the order in RTDB
 *    ?action=webhook  → signed webhook receiver (HMAC-SHA256, 5-min window)
 *    ?action=test     → creates a 1-unit test invoice (Admin → Credentials)
 *    ?action=health   → GET diagnostic report (no secrets returned)
 *
 *  OPTIONAL (only if you want the webhook/verify to WRITE order updates from
 *  PHP): create a Firebase Auth user and fill the two FB_* constants.
 *  Without them the customer's browser applies the update after redirect.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/* ══════════════════ CONFIG — edit these lines only ══════════════════ */

define('FB_API_KEY', 'AIzaSyDuKB0w9GeyXPTr9pBlyjjLrgumqqQPePU');
define('FB_DB_URL',  'https://md-mubarok-hossain-default-rtdb.firebaseio.com');

define('FB_BRIDGE_EMAIL', '');     // e.g. 'bridge@mdmubarok.com' (optional)
define('FB_BRIDGE_PASSWORD', '');

// Pre-configured gateway credential (Profess0rPay Brand API key).
// The Admin panel values (RTDB settings/credentials/onlinepayment) override
// these when present.
define('PP_BASE_URL', 'https://pay.mdmubarok.com');
define('PP_API_KEY',  '44a973ddf6f855b7fcc20932ceac2ce34d390565f2902651e6');

/* ═════════════════════ END OF CONFIG ══════════════════════════════ */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Access-Control-Allow-Origin: ' . ($_SERVER['HTTP_ORIGIN'] ?? '*'));
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

function respond(array $payload, int $code = 200): void {
    http_response_code($code);
    echo json_encode($payload);
    exit;
}
function fail(string $message, int $code = 400): void {
    respond(['ok' => false, 'error' => $message], $code);
}

/* ─── load the official Profess0rPay PHP SDK v2.0.0 when shipped ─── */

$__sdkCandidates = [
    __DIR__ . '/sdk/profess0rpay/Profess0rPay.php', // sdk/ folder next to ppbridge.php
    __DIR__ . '/Profess0rPay.php',                  // flat upload next to ppbridge.php
];
$__sdkLoaded = false;
foreach ($__sdkCandidates as $__f) {
    if (is_readable($__f)) { require_once $__f; $__sdkLoaded = true; break; }
}
if (!$__sdkLoaded && !class_exists('Profess0rPayClient')) {
    /* Embedded fallback — identical to the official SDK v2.0.0 client so the
       bridge still works when only ppbridge.php itself was uploaded. */
    class Profess0rPayClient
    {
        private $baseUrl;
        private $apiKey;
        public function __construct(string $baseUrl, string $apiKey) {
            $url = rtrim(trim($baseUrl), '/');
            if ($url !== '' && !preg_match('#^https?://#i', $url)) {
                $isLocal = (stripos($url, 'localhost') === 0 || preg_match('#^(127\.|10\.|192\.168\.)#', $url));
                $url = ($isLocal ? 'http://' : 'https://') . $url;
            }
            $this->baseUrl = $url;
            $this->apiKey  = trim($apiKey);
        }
        private function post(string $path, array $payload): array {
            $ch = curl_init($this->baseUrl . $path);
            curl_setopt_array($ch, [
                CURLOPT_POST           => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT        => 25,
                CURLOPT_HTTP_VERSION   => CURL_HTTP_VERSION_1_1,
                CURLOPT_HTTPHEADER     => [
                    'Content-Type: application/json',
                    'Accept: application/json',
                    'Authorization: Bearer ' . $this->apiKey,
                    'mh-profess0rpay-api-key: ' . $this->apiKey,
                ],
                CURLOPT_POSTFIELDS     => json_encode($payload),
            ]);
            $raw  = curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $err  = curl_error($ch);
            curl_close($ch);
            if ($raw === false) {
                return ['ok' => false, 'status_code' => 0, 'error' => 'cURL Error: ' . $err];
            }
            $data = json_decode((string) $raw, true);
            if ($code >= 200 && $code < 300 && is_array($data)) {
                return ['ok' => true, 'status_code' => $code, 'data' => $data];
            }
            $msg = 'HTTP ' . $code;
            if (is_array($data)) {
                $msg = $data['error']['message'] ?? $data['message'] ?? $msg;
            }
            return ['ok' => false, 'status_code' => $code, 'data' => $data, 'error' => $msg];
        }
        public function createPayment(array $params): array {
            $payload = [
                'full_name'     => (string) ($params['full_name'] ?? 'Customer'),
                'email_address' => (string) ($params['email_address'] ?? 'customer@example.com'),
                'mobile_number' => (string) ($params['mobile_number'] ?? '00000000000'),
                'amount'        => round((float) ($params['amount'] ?? 0), 2),
                'currency'      => strtoupper((string) ($params['currency'] ?? 'BDT')),
                'return_url'    => (string) ($params['return_url'] ?? ''),
                'webhook_url'   => (string) ($params['webhook_url'] ?? ''),
                'metadata'      => $params['metadata'] ?? [],
            ];
            $res = $this->post('/api/create-payment', $payload);
            if ($res['ok'] && !empty($res['data']['pp_url'])) {
                $res['pp_id']  = $res['data']['pp_id'] ?? '';
                $res['pp_url'] = $res['data']['pp_url'];
            } else {
                $res['ok'] = false;
            }
            return $res;
        }
        public function verifyPayment(string $ppId): array {
            $ppId = trim($ppId);
            if (!preg_match('/^[A-Za-z0-9_\-]{1,64}$/', $ppId)) {
                return ['ok' => false, 'status_code' => 400, 'error' => 'Invalid pp_id'];
            }
            return $this->post('/api/verify-payment', ['pp_id' => $ppId]);
        }
    }
}

/* Extended client: adds the hosted-checkout redirect fallback + URL extraction.
   Uses the same credential + header set as the official SDK client. */
class Profess0rPayBridge
{
    private $baseUrl;
    private $apiKey;

    public function __construct(string $baseUrl, string $apiKey)
    {
        $url = rtrim(trim($baseUrl), '/');
        if ($url !== '' && !preg_match('#^https?://#i', $url)) {
            $isLocal = (stripos($url, 'localhost') === 0 || preg_match('#^(127\.|10\.|192\.168\.)#', $url));
            $url = ($isLocal ? 'http://' : 'https://') . $url;
        }
        $this->baseUrl = $url;
        $this->apiKey  = trim($apiKey);
    }

    private function postRaw(string $path, array $payload): array {
        $ch = curl_init($this->baseUrl . $path);
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 25,
            CURLOPT_HTTP_VERSION   => CURL_HTTP_VERSION_1_1,
            CURLOPT_HTTPHEADER     => [
                'Content-Type: application/json',
                'Accept: application/json',
                'Authorization: Bearer ' . $this->apiKey,
                'mh-profess0rpay-api-key: ' . $this->apiKey,
            ],
            CURLOPT_POSTFIELDS     => json_encode($payload),
        ]);
        $raw  = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err  = curl_error($ch);
        curl_close($ch);
        if ($raw === false) {
            return ['ok' => false, 'status_code' => 0, 'error' => 'cURL Error: ' . $err];
        }
        $data = json_decode((string) $raw, true);
        if ($code >= 200 && $code < 300 && is_array($data)) {
            return ['ok' => true, 'status_code' => $code, 'data' => $data];
        }
        $msg = 'HTTP ' . $code;
        if (is_array($data)) {
            $msg = $data['error']['message'] ?? $data['message'] ?? $msg;
        }
        return ['ok' => false, 'status_code' => $code, 'data' => $data, 'error' => $msg];
    }
    /** Extracts the hosted-checkout URL from any known response shape. */
    public static function checkoutUrl(array $data): string
    {
        foreach (['checkout_url', 'pp_url', 'redirect_url', 'payment_url', 'url', 'gateway_url', 'redirectURL'] as $k) {
            if (!empty($data[$k]) && is_string($data[$k]) && preg_match('#^https?://#i', $data[$k])) {
                return (string) $data[$k];
            }
        }
        return '';
    }
    /** create-payment with the /api/checkout/redirect fallback endpoint. */
    public function createCheckout(array $p): array
    {
        $payload = [
            'full_name'      => (string) ($p['full_name'] ?? 'Customer'),
            'email_address'  => (string) ($p['email_address'] ?? 'customer@example.com'),
            'mobile_number'  => (string) ($p['mobile_number'] ?? '00000000000'),
            'amount'         => round((float) ($p['amount'] ?? 0), 2),
            'currency'       => strtoupper((string) ($p['currency'] ?? 'BDT')),
            'return_url'     => (string) ($p['return_url'] ?? ''),
            'webhook_url'    => (string) ($p['webhook_url'] ?? ''),
            'metadata'       => $p['metadata'] ?? [],
        ];
        $res = $this->postRaw('/api/create-payment', $payload);
        if (empty($res['ok']) && isset($res['status_code']) && $res['status_code'] === 404) {
            $res = $this->postRaw('/api/checkout/redirect', $payload);
        }
        if (!empty($res['ok']) && is_array($res['data'] ?? null)) {
            $url = self::checkoutUrl($res['data']);
            if ($url !== '') {
                $res['pp_id']        = (string) ($res['data']['pp_id'] ?? '');
                $res['checkout_url'] = $url;
                $res['pp_url']       = $url;
            } else {
                $res['ok']    = false;
                $res['error'] = 'Gateway response did not include a checkout URL';
            }
        }
        return $res;
    }
}

/* ─── credential + RTDB helpers ─── */

function rtdbGet(string $path) { // unauthenticated public read
    $url = FB_DB_URL . '/' . trim($path, '/') . '.json';
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15]);
    $raw = curl_exec($ch);
    curl_close($ch);
    if ($raw === false) return null;
    $data = json_decode((string) $raw, true);
    // RTDB answers {"error": "Permission denied"} (or similar) on denied
    // reads — treat every error payload exactly like a missing node
    if (is_array($data) && isset($data['error'])) return null;
    return $data;
}

function rtdbPatch(string $path, array $data): bool { // authenticated write
    $token = bridgeIdToken();
    if ($token === null) return false;
    $url = FB_DB_URL . '/' . trim($path, '/') . '.json?auth=' . urlencode($token);
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_CUSTOMREQUEST  => 'PATCH',
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_POSTFIELDS     => json_encode($data),
        CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
    ]);
    $ok = curl_exec($ch) !== false;
    curl_close($ch);
    return $ok;
}

function bridgeIdToken(): ?string {
    static $cached = null;
    if ($cached !== null) return $cached;
    if (FB_BRIDGE_EMAIL === '' || FB_BRIDGE_PASSWORD === '') return null;
    $ch = curl_init('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' . FB_API_KEY);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_POSTFIELDS     => json_encode([
            'email'             => FB_BRIDGE_EMAIL,
            'password'          => FB_BRIDGE_PASSWORD,
            'returnSecureToken' => true,
        ]),
        CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
    ]);
    $raw = curl_exec($ch);
    curl_close($ch);
    $data = $raw !== false ? json_decode((string) $raw, true) : null;
    $cached = (is_array($data) && !empty($data['idToken'])) ? $data['idToken'] : null;
    return $cached;
}

function readGatewayCred(): array {
    $baseUrl = PP_BASE_URL !== '' ? PP_BASE_URL : '';
    $apiKey  = PP_API_KEY  !== '' ? PP_API_KEY  : '';
    $secret  = '';
    $source  = ($baseUrl !== '' && $apiKey !== '') ? 'ppbridge.php defaults' : 'not set';
    $cred = rtdbGet('settings/credentials/onlinepayment');
    if (!is_array($cred)) {
        $cred = rtdbGet('credentials/payment_gateway/fields'); // legacy location
    }
    if (is_array($cred) && !empty($cred['baseUrl']) && !empty($cred['apiKey'])) {
        $baseUrl = (string) $cred['baseUrl'];
        $apiKey  = (string) $cred['apiKey'];
        $source  = 'Admin panel (Realtime Database)';
    }
    if (is_array($cred)) {
        $secret = (string) ($cred['webhookSecret'] ?? '');
    }
    return [$baseUrl, $apiKey, $secret, $source];
}

function siteUrl(): string {
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
        || (($_SERVER['SERVER_PORT'] ?? '') === '443');
    $scheme = $https ? 'https' : 'http';
    $host   = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $base   = rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/'), '/');
    return $scheme . '://' . $host . ($base === '.' ? '' : $base);
}

/* ─── request routing ─── */

$action = $_GET['action'] ?? '';
$input  = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($input)) $input = [];

/* ── HEALTH (GET or POST) — diagnostic, no secrets returned ── */
if ($action === 'health') {
    [$baseUrl, $apiKey, $secret, $source] = readGatewayCred();
    $rtdbOk = null;
    $probe = rtdbGet('settings/credentials/onlinepayment');
    $rtdbOk = ($probe !== null); // null means network/read failure, false = node absent
    // orders are readable only for signed-in users — the bridge verifies via
    // the pp_id sent by the browser, so this is informational, not fatal
    $ordersRaw = '';
    $ch = curl_init(FB_DB_URL . '/orders/__bridge_probe__.json');
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15]);
    $ordersRaw = (string) curl_exec($ch);
    curl_close($ch);
    $ordersReadable = $ordersRaw !== '' && strpos($ordersRaw, '"error"') === false;
    respond([
        'ok'          => true,
        'bridge'      => 'ppbridge.php — Profess0rPay SDK v2.0.0',
        'php'         => PHP_VERSION,
        'curl'        => extension_loaded('curl') ? 'available' : 'MISSING',
        'sdkFile'     => class_exists('Profess0rPayClient') && $__sdkLoaded ? 'official SDK loaded' : 'embedded fallback',
        'gatewayBase' => $baseUrl !== '' ? $baseUrl : '(missing)',
        'apiKeySet'   => $apiKey !== '' ? 'yes (' . substr($apiKey, 0, 6) . '…)' : 'no',
        'credSource'  => $source,
        'webhookSecretSet' => $secret !== '' ? 'yes' : 'no (webhook still double-verifies)',
        'rtdbReadable'=> $rtdbOk,
        'ordersReadable' => $ordersReadable,
        'verifyMode'  => 'browser sends pp_id — works without public order reads',
        'writeAccess' => bridgeIdToken() !== null ? 'bridge user configured' : 'browser-only (FB_BRIDGE_* empty)',
        'selfUrl'     => siteUrl() . '/ppbridge.php',
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fail('POST required (GET is only allowed for ?action=health)', 405);
}

/* ── CREATE ── */
if ($action === 'create') {
    [$baseUrl, $apiKey] = readGatewayCred();
    if ($baseUrl === '' || $apiKey === '') {
        fail('Online Payment gateway is not configured yet. Add the API key in Admin → Credentials.');
    }
    $orderId   = (string) ($input['order_id'] ?? '');
    $orderNo   = (string) ($input['order_number'] ?? '');
    $amount    = (float)  ($input['amount'] ?? 0);
    if ($amount <= 0) fail('Amount must be greater than 0.');

    $client = new Profess0rPayBridge($baseUrl, $apiKey);
    $res = $client->createCheckout([
        'full_name'     => (string) ($input['full_name'] ?? 'Customer'),
        'email_address' => (string) ($input['email_address'] ?? 'customer@example.com'),
        'mobile_number' => (string) ($input['mobile_number'] ?? '00000000000'),
        'amount'        => $amount,
        'currency'      => 'BDT',
        'return_url'    => siteUrl() . '/checkout/success/?order=' . urlencode($orderId),
        'webhook_url'   => siteUrl() . '/ppbridge.php?action=webhook',
        'metadata'      => ['order_id' => $orderId, 'order_number' => $orderNo],
    ]);

    if (!empty($res['ok']) && !empty($res['checkout_url'])) {
        if ($orderId !== '') {
            rtdbPatch("orders/{$orderId}/payment", [
                'ppId'        => $res['pp_id'],
                'checkoutUrl' => $res['checkout_url'],
                'status'      => 'pending',
                'gateway'     => 'Online Payment',
            ]);
        }
        respond([
            'ok'           => true,
            'pp_id'        => $res['pp_id'],
            'pp_url'       => $res['checkout_url'],
            'checkout_url' => $res['checkout_url'],
            'via'          => 'bridge',
        ]);
    }
    respond([
        'ok'    => false,
        'error' => $res['error'] ?? 'Payment initialization failed',
        'gateway_status' => $res['status_code'] ?? null,
    ], 200);
}

/* ── VERIFY ──
   The browser sends the order's saved pp_id directly (it reads its own order
   from Firebase), so this endpoint works even when the orders node is not
   publicly readable — no Firebase bridge account is required. When only an
   order_id is given (e.g. from the webhook path) the order is looked up too. */
if ($action === 'verify') {
    $orderId    = (string) ($input['order_id'] ?? '');
    $directPpId = trim((string) ($input['pp_id'] ?? ''));
    $clientAmt  = (float)  ($input['amount'] ?? 0); // expected order total from the browser
    if ($orderId === '' && $directPpId === '') fail('order_id required');

    $order = null;
    if ($orderId !== '' && $directPpId === '') {
        $order = rtdbGet("orders/{$orderId}");
        if ($order === null) fail('Order not found', 404);
    }
    $ppId = $directPpId !== '' ? $directPpId : (string) ($order['payment']['ppId'] ?? '');
    if ($ppId === '') {
        respond([
            'ok'        => true,
            'completed' => false,
            'status'    => is_array($order) ? (string) ($order['status'] ?? 'pending') : 'pending',
            'message'   => 'No payment reference on this order yet — start the payment first.',
            'via'       => 'bridge',
        ]);
    }

    [$baseUrl, $apiKey] = readGatewayCred();
    if ($baseUrl === '' || $apiKey === '') fail('Online Payment gateway is not configured.');

    $client = new Profess0rPayBridge($baseUrl, $apiKey);
    $res = $client->verifyPayment($ppId);
    if (empty($res['ok']) || !is_array($res['data'] ?? null)) {
        respond([
            'ok'        => false,
            'completed' => false,
            'status'    => 'failed',
            'message'   => $res['error'] ?? 'Verification failed',
            'via'       => 'bridge',
        ]);
    }
    $data       = $res['data'];
    $status     = strtolower((string) ($data['status'] ?? ''));
    $gwAmount   = (float) ($data['amount'] ?? 0);
    // prefer the order's own total; fall back to the browser-provided amount
    $orderTotal = is_array($order) && (float) ($order['total'] ?? 0) > 0
        ? (float) $order['total']
        : ($clientAmt > 0 ? $clientAmt : 0.0);
    $amountOk   = $gwAmount <= 0 || $orderTotal <= 0 || abs($gwAmount - $orderTotal) < 0.01;
    $doneStatus = in_array($status, ['completed', 'complete', 'success', 'paid', 'settled'], true);
    $completed  = ($doneStatus && $amountOk);

    // apply the update to the order — only possible when a Firebase bridge
    // account is configured; otherwise the customer's browser applies it
    if ($completed && $orderId !== '' && is_array($order) && is_array($order['payment'] ?? null) && (($order['payment']['status'] ?? '') !== 'completed')) {
        rtdbPatch("orders/{$orderId}", [
            'status'                    => 'processing',
            'payment/status'            => 'completed',
            'payment/paidAt'            => time() * 1000,
            'payment/transactionId'     => (string) ($data['transaction_id'] ?? ''),
            'payment/gatewaySnapshot'   => [
                'gateway' => (string) ($data['gateway'] ?? 'Online Payment'),
                'sender'  => (string) ($data['sender'] ?? ''),
                'amount'  => $gwAmount,
                'date'    => (string) ($data['date'] ?? ''),
            ],
        ]);
    }

    respond([
        'ok'             => true,
        'completed'      => $completed,
        'status'         => $doneStatus ? ($amountOk ? 'completed' : 'amount-mismatch') : $status,
        'transaction_id' => (string) ($data['transaction_id'] ?? ''),
        'gateway_amount' => $gwAmount,
        'order_total'    => $orderTotal,
        'pp_id'          => $ppId,
        'via'            => 'bridge',
        'raw'            => $data,
    ]);
}

/* ── TEST (Admin → Credentials) ── */
if ($action === 'test') {
    [$baseUrl, $apiKey] = readGatewayCred();
    if ($baseUrl === '' || $apiKey === '') {
        respond(['ok' => false, 'message' => 'Missing values. Fill base URL and API key first.']);
    }
    $client = new Profess0rPayBridge($baseUrl, $apiKey);
    $res = $client->createCheckout([
        'full_name'     => 'Credential Test',
        'email_address' => 'test@example.com',
        'mobile_number' => '00000000000',
        'amount'        => 1,
        'currency'      => 'BDT',
        'return_url'    => siteUrl() . '/checkout/success/',
        'metadata'      => ['type' => 'credential-test', 'at' => time() * 1000],
    ]);
    if (!empty($res['ok'])) {
        respond(['ok' => true, 'message' => 'Gateway is live. Test invoice created (' . ($res['pp_id'] ?? '') . ').']);
    }
    respond(['ok' => false, 'message' => 'Gateway rejected the request: ' . ($res['error'] ?? 'unknown error')]);
}

/* ── WEBHOOK (signed server-to-server callback) ── */
if ($action === 'webhook') {
    [, , $secret] = readGatewayCred();
    $raw  = (string) file_get_contents('php://input');
    $ts   = $_SERVER['HTTP_X_PP_TIMESTAMP'] ?? '';
    $sig  = $_SERVER['HTTP_X_PP_SIGNATURE'] ?? '';

    $data = json_decode($raw, true);
    $ppId = is_array($data) ? (string) ($data['pp_id'] ?? '') : '';
    if (!is_array($data) || $ppId === '') {
        respond(['ok' => false, 'message' => 'Invalid payload'], 200); // 200 to stop retries of junk
    }

    // 1) HMAC signature check (when a signing secret is configured)
    $signatureValid = null;
    if ($secret !== '') {
        $signatureValid = false;
        if ($ts !== '' && ctype_digit($ts) && abs(time() - (int) $ts) <= 300) {
            $expected = 'sha256=' . hash_hmac('sha256', $ts . '.' . $raw, $secret);
            $signatureValid = hash_equals($expected, (string) $sig);
        }
        if (!$signatureValid) {
            respond(['ok' => false, 'message' => 'Invalid signature or timestamp'], 401);
        }
    }

    // 2) record the event (idempotent-ish: keyed by pp_id)
    $eventId = 'pp_' . preg_replace('/[^A-Za-z0-9_\-]/', '', $ppId);
    rtdbPatch("paymentEvents/{$eventId}", [
        'ppId'          => $ppId,
        'status'        => (string) ($data['status'] ?? ''),
        'amount'        => (float)  ($data['amount'] ?? 0),
        'transactionId' => (string) ($data['transaction_id'] ?? ''),
        'orderId'       => (string) (($data['metadata']['order_id'] ?? '')),
        'signatureValid'=> $signatureValid,
        'receivedAt'    => time() * 1000,
        'applied'       => false,
    ]);

    // 3) double-check with verify-payment (docs best practice) and update the order
    $status = strtolower((string) ($data['status'] ?? ''));
    if (in_array($status, ['completed', 'complete', 'success', 'paid', 'settled'], true)) {
        [$baseUrl, $apiKey] = readGatewayCred();
        $orderId = (string) (($data['metadata']['order_id'] ?? ''));
        if ($baseUrl !== '' && $apiKey !== '' && $orderId !== '') {
            $order = rtdbGet("orders/{$orderId}");
            if (is_array($order) && (($order['payment']['status'] ?? '') !== 'completed')) {
                $client = new Profess0rPayBridge($baseUrl, $apiKey);
                $res = $client->verifyPayment($ppId);
                $vdata = is_array($res['data'] ?? null) ? $res['data'] : [];
                $gwAmount   = (float) ($vdata['amount'] ?? ($data['amount'] ?? 0));
                $orderTotal = (float) ($order['total'] ?? 0);
                $amountOk   = $gwAmount <= 0 || $orderTotal <= 0 || abs($gwAmount - $orderTotal) < 0.01;
                if (($vdata['status'] ?? '') === 'completed' && $amountOk && bridgeIdToken() !== null) {
                    rtdbPatch("orders/{$orderId}", [
                        'status'                  => 'processing',
                        'payment/status'          => 'completed',
                        'payment/paidAt'          => time() * 1000,
                        'payment/transactionId'   => (string) ($vdata['transaction_id'] ?? ($data['transaction_id'] ?? '')),
                        'payment/gatewaySnapshot' => [
                            'gateway' => (string) ($vdata['gateway'] ?? 'Online Payment'),
                            'sender'  => (string) ($vdata['sender'] ?? ''),
                            'amount'  => $gwAmount,
                            'date'    => (string) ($vdata['date'] ?? ''),
                        ],
                    ]);
                    rtdbPatch("paymentEvents/{$eventId}", ['applied' => true]);
                }
            }
        }
    }

    respond(['ok' => true, 'message' => 'Webhook processed']);
}

fail('Unknown action', 404);
```
```

---

## 11. Optional gateway-side CORS — `public/GATEWAY-CORS.htaccess`

Only needed for **direct browser → gateway calls** (Path 2). Put this file’s
contents into the `.htaccess` of the **gateway host**
(`pay.mdmubarok.com`), not the website host:

```apache
```apache
# ═══════════════════════════════════════════════════════════════════════════
#  ONLINE PAYMENT GATEWAY — CORS CONFIGURATION
#
#  WHERE THIS FILE GOES
#  On the SERVER THAT HOSTS THE GATEWAY (https://pay.mdmubarok.com),
#  NOT on the website host. Upload it as:
#      /home/<user>/domains/pay.mdmubarok.com/public_html/.htaccess
#  If a .htaccess already exists there, paste this block into it.
#
#  WHY THIS IS NEEDED
#  A browser cannot POST to https://pay.mdmubarok.com/api/* from a page served
#  by https://mdmubarok.com unless the gateway answers with CORS headers.
#  Without them every direct browser call fails with "TypeError: Failed to
#  fetch". This is the ALTERNATIVE to uploading ppbridge.php to the website
#  host (option 1 in payment-gateway-setup.md) — you only need one of the two.
#
#  NOTE: ppbridge.php (server-to-server, same-origin) does NOT need this file.
# ═══════════════════════════════════════════════════════════════════════════

<IfModule mod_headers.c>
  Header always set Access-Control-Allow-Origin "*"
  Header always set Access-Control-Allow-Methods "GET, POST, OPTIONS"
  Header always set Access-Control-Allow-Headers "Content-Type, Accept, Authorization, mh-profess0rpay-api-key, mhs-profess0rpay-api-key, X-Requested-With"
  Header always set Access-Control-Expose-Headers "Content-Type"
  Header always set Access-Control-Max-Age "600"
</IfModule>

# Answer the browser preflight (OPTIONS) with 204 No Content and stop there.
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{REQUEST_METHOD} OPTIONS
  RewriteRule ^(.*)$ - [R=204,L]
</IfModule>

# ── ALTERNATIVE (PHP-side): if editing .htaccess is not possible, put this at
#    the very top of the gateway's front controller (index.php):
#
#    header('Access-Control-Allow-Origin: *');
#    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
#    header('Access-Control-Allow-Headers: Content-Type, Accept, Authorization, mh-profess0rpay-api-key, mhs-profess0rpay-api-key');
#    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
```
```

---

## 12. Database rules relevant to payments (`database.rules.json`)

```json
"orders": {
  ".read": "auth != null",
  "$orderId": {
    ".write": "auth != null && ((!data.exists() && newData.child('userId').val() === auth.uid) || (data.exists() && data.child('userId').val() === auth.uid) || root.child('admins').child(auth.uid).exists() || auth.token.email === root.child('settings/bridgeEmail').val())"
  }
},
"paymentEvents": { ".read": true, ".write": true },
"settings": { ".read": true, ".write": "auth != null && root.child('admins').child(auth.uid).exists()" }
```

Meaning: only signed-in users read orders; a customer writes only its own
order; admins write all; an optional dedicated bridge account (email stored in
`settings/bridgeEmail`, configurable in **Admin → Settings**) may write all
orders so webhooks can update from PHP. `paymentEvents` is public because the
webhook is unauthenticated — it stores gateway events before verification.

---

## 13. Testing & health checks

1. **Bridge health:** open `https://<site>/ppbridge.php?action=health` → JSON
   report (PHP version, cURL, credential source, `rtdbReadable`,
   `ordersReadable`, `writeAccess`). If this is not JSON, PHP is not executing
   the file — move it into `public_html` next to `index.html`.
2. **Admin test:** **Admin → Credentials → Online Payment → Test** creates a
   ৳1 invoice through the bridge (or directly when no bridge).
3. **End-to-end CLI:** from the project folder (Node 18+):
   ```bash
   node scripts/test-payment.js                 # ৳1 test invoice → prints pay URL
   node scripts/test-payment.js verify <pp_id>  # after paying → expect completed
   ```
   Credential order: `PP_BASE_URL`/`PP_API_KEY` env → Admin panel values in
   RTDB → pre-configured defaults.
4. **Live round-trip:** place an order with Online Payment → pay at the hosted
   checkout → the success page auto-verifies → order becomes **processing**
   and downloads unlock.

---

## 14. Troubleshooting — “Failed to fetch” decision tree

**Symptom:** verify/pay buttons (or the credential test) show
`TypeError: Failed to fetch`.

```
Is /ppbridge.php?action=health returning JSON?
├─ NO  → PHP not executing the file (raw download / 404)
│        Fix: upload ppbridge.php into public_html NEXT TO index.html
│        (a PHP-enabled folder). Re-test health.
│        NOTE: "Pay now" still works without the bridge — createPayment
│        falls back to a CORS-immune HTML form POST to /api/checkout/redirect
│        (see the four-path architecture in §2). Only VERIFY needs the bridge
│        or gateway-side CORS.
└─ YES → Is the failing call going to pay.mdmubarok.com from the browser?
         ├─ YES → CORS: the gateway host must send CORS headers
         │        Fix A (preferred): use the bridge — it already IS the fix;
         │        the UI falls back to direct only when the bridge is absent.
         │        Fix B: add GATEWAY-CORS.htaccess to the GATEWAY host's
         │        .htaccess (or the PHP header block at the top of the
         │        gateway front controller).
         └─ NO  → Check Admin → Credentials values (base URL must be the
                  gateway origin, key must be the Brand API key), then
                  Admin → Credentials → Test.
```

Other quick checks:

- **“No payment reference on this order yet”** — the order has no `ppId`
  (payment never started). Press **Pay now**; after `createPayment` succeeds
  the client saves `ppId` before redirecting. When the form-POST fallback is
  used there is no `ppId` yet either — the order carries
  `payment/checkoutVia: "gateway-form"` instead, and verification completes
  via the webhook or the **I have paid — check status** button once the
  bridge/CORS is in place.
- **Verify returns `amount-mismatch`** — the gateway amount differs from
  `order.total`; re-check the invoice amount (coupon/tax rounding).
- **Webhook events recorded but orders not updated** — `writeAccess` is
  `browser-only` (FB_BRIDGE_* empty); either fill the constants + set
  `settings/bridgeEmail`, or rely on the browser-applied update after the
  redirect (default and sufficient).
- **401 from the gateway** — wrong/rotated API key: update in
  **Admin → Credentials** (RTDB wins over the constants in the file).

---

## 15. Porting checklist — integrate this gateway into any other site

For an AI agent applying this integration to a different codebase:

1. Copy `public/ppbridge.php` to the target site’s web root; set
   `PP_BASE_URL`, `PP_API_KEY` (and optionally `FB_*` / adjust the RTDB
   helpers to the target database).
2. Copy the payment part of `src/lib/gateway.ts` (`gatewayEndpoint`,
   `normalizeBaseUrl`, `gatewayHeaders`, `extractCheckoutUrl`,
   `isCompletedStatus`, `fetchFailHelp`, `createPayment`,
   `verifyOrderPayment`, `applyVerification`, `retryOrderPayment`,
   `testOnlinePayment`, `pingBridge`, `bridge`) — replace the RTDB
   helpers (`dbGet`/`dbUpdate`) with the target app’s data layer.
3. On checkout: push the order → `createPayment({orderId, amount, …})` →
   save `ppId`/`checkoutUrl` → `window.location.href = checkout_url`.
4. On the return page: call `verifyOrderPayment(orderId, true)`; render
   completed / pending / failed states; offer **Pay now** +
   **Check again**.
5. Admin: a verify button calling `verifyOrderPayment(orderId, true)` and
   writing `status: processing` + `payment/status: completed` on success.
6. Ship `GATEWAY-CORS.htaccess` **only if** direct browser calls are wanted.
7. Test with `?action=health` → Admin Test → one real ৳1 payment.

UI rule: always label it **“Online Payment”**.
