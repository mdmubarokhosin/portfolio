"use client";

/**
 * ─── Client-side Gateway + Media layer (static-hosting friendly) ───
 *
 * The whole site is deployed as a STATIC build on Hostinger (no Node server),
 * so every server-side job runs through one of two client-side paths:
 *
 * 1. PHP bridge (`ppbridge.php` shipped in /public, uploaded to public_html):
 *    keeps the gateway API key server-side, receives the payment webhook, and
 *    updates Realtime Database from PHP. ALWAYS preferred — the key never
 *    enters a browser request, header or form field.
 * 2. CORS-immune form-POST navigation (create-only fallback): a classic form
 *    POST navigating the whole browser to the gateway's hosted-checkout
 *    redirect endpoint. Carries NO api_key — verification happens on return
 *    through the bridge, or server-side through the signed webhook.
 *
 * The browser NEVER fetch()es the gateway API directly and never holds the
 * gateway API key (hardened — old direct-call paths were removed).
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
 *
 * NOTE: used ONLY for the CORS-immune form-POST navigation fallback. The
 * browser NEVER calls gateway API endpoints with fetch(), and the API key
 * is never present in any browser request, header or form field.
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

/**
 * Public gateway configuration (baseUrl only). The API key is NEVER read in
 * the browser — it lives only in ppbridge.php / the admin-only RTDB
 * credentials node and travels server-side.
 */
async function readGatewayBase(): Promise<string | null> {
  // 1) public, non-secret mirror written by Admin → Credentials
  const pub = await dbGet<{ baseUrl?: string }>("settings/payment/public");
  if (pub?.baseUrl) return pub.baseUrl;
  // 2) admin-only credentials node (readable when signed in as admin)
  const v = await dbGet<OnlinePaymentCred>("settings/credentials/onlinepayment");
  if (v && v.baseUrl) return v.baseUrl;
  // legacy node kept as a working fallback for previous deployments
  const legacy = await dbGet<OnlinePaymentCred>("credentials/payment_gateway/fields");
  if (legacy && legacy.baseUrl) return legacy.baseUrl;
  return null;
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

/**
 * Last-resort CREATE: classic HTML form POST that navigates the top-level
 * document straight to the gateway's hosted-checkout redirect endpoint
 * (/api/checkout/redirect). Top-level navigation is NOT subject to CORS, so
 * this works with zero server setup: the gateway takes the browser to its
 * hosted payment page and sends the customer back to return_url.
 */
function formPostCheckout(
  baseUrl: string,
  fields: Record<string, string>,
  saveIntent: () => void
): CreatePaymentResult {
  const endpoint = gatewayEndpoint(baseUrl, "/checkout/redirect");
  const form = document.createElement("form");
  form.method = "POST";
  form.action = endpoint;
  form.style.display = "none";
  for (const [k, v] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = k;
    input.value = v;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  saveIntent();
  form.submit();
  // the browser navigates away; the result is reported when the customer returns
  return { ok: true, checkout_url: "", via: "form", pp_id: "" };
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
  via?: "bridge" | "direct" | "form";
  error?: string;
}

/** POST /api/create-payment — bridge first (key stays server-side), then a CORS-immune form-POST navigation that carries NO key. */
export async function createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
  const origin = siteOrigin();

  // 1) PHP bridge (server-side key — required on Hostinger)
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

  // 2) the gateway base URL (public information — never the API key)
  const baseUrl = await readGatewayBase();
  if (!baseUrl) {
    return {
      ok: false,
      via: "form",
      error:
        "Online Payment is not configured yet. The site owner must add the gateway base URL in Admin → Credentials.",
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

  // 3) fallback: form POST navigation (CORS-immune, zero server setup).
  //    The gateway's hosted-checkout redirect endpoint takes the whole
  //    browser to the payment page; verification happens on return.
  //    SECURITY: no api_key field — the key never appears in the browser.
  if (typeof document !== "undefined") {
    try {
      return formPostCheckout(
        normalizeBaseUrl(baseUrl),
        {
          full_name: payload.full_name,
          email_address: payload.email_address,
          mobile_number: payload.mobile_number,
          amount: String(payload.amount),
          currency: payload.currency,
          return_url: payload.return_url,
          webhook_url: payload.webhook_url,
          metadata: JSON.stringify(payload.metadata),
        },
        async () => {
          await dbUpdate(`orders/${input.orderId}`, {
            "payment/method": "online-payment",
            "payment/gateway": "Online Payment",
            "payment/status": "pending",
            "payment/checkoutVia": "gateway-form",
          }).catch(() => {});
        }
      );
    } catch {
      /* fall through to the error below */
    }
  }

  return {
    ok: false,
    via: "bridge",
    error:
      `Online Payment could not start. (Diagnosis: ppbridge.php was not usable on this host — ${bridgeAbsentWhy() || "not probed"}. ` +
      `Upload ppbridge.php from the site package into public_html, next to index.html.)`,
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
 * POST /api/verify-payment for an order — server-side via ppbridge.php only.
 *
 * 1. The order is read from the browser first (owner or admin — RTDB rules
 *    allow authenticated reads), so the saved pp_id and total are known.
 * 2. The pp_id is sent straight to the same-origin ppbridge.php, which calls
 *    the gateway server-side (the API key never leaves the server). The bridge
 *    works even when the orders node is not publicly readable.
 * 3. When ppbridge.php is absent there is NO browser-side fallback — a direct
 *    fetch to the gateway would be CORS-blocked and would leak the API key.
 *    The customer is told to retry once the owner uploads the bridge; the
 *    signed webhook completes the order server-side in the meantime.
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

  // 2) no browser-side fallback — never call the gateway from the browser
  return {
    ok: false,
    completed: false,
    status: "bridge-missing",
    message:
      `Payment verification needs ppbridge.php on this host (${bridgeAbsentWhy() || "not probed"}). ` +
      `Upload ppbridge.php from the site package into public_html, next to index.html, then verify again. ` +
      `The payment webhook keeps working server-side meanwhile.`,
    pp_id: ppId,
    via: "bridge",
  };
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
  // bridge-only: the 1-unit test invoice is created server-side, so the API
  // key never appears in a browser request
  const viaBridge = await bridge<{ ok: boolean; message?: string }>("test", {}, 25000);
  if (viaBridge) {
    return { ok: !!viaBridge.ok, message: viaBridge.message || (viaBridge.ok ? "Bridge test passed." : "Bridge test failed.") };
  }
  return {
    ok: false,
    message:
      `ppbridge.php is not usable on this host (${bridgeAbsentWhy() || "not probed"}). ` +
      `Upload it into public_html next to index.html, then run the test again — the credential test runs server-side so the API key never reaches the browser.`,
  };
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
  // via:"form" already navigated the browser to the gateway (form POST) —
  // treat it as success with no client-side redirect needed.
  if (res.ok && (res.checkout_url || res.via === "form")) {
    if (res.checkout_url) {
      await dbUpdate(`orders/${order.id}`, {
        "payment/method": "online-payment",
        "payment/gateway": "Online Payment",
        "payment/ppId": res.pp_id || "",
        "payment/checkoutUrl": res.checkout_url,
        "payment/status": "pending",
      }).catch(() => {});
    }
    return { ok: true, checkoutUrl: res.checkout_url };
  }
  return { ok: false, error: res.error || "Payment initialization failed" };
}

export { readGithubCred };
