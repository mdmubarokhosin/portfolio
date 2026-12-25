<?php
/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  Profess0rPay server-side configuration — Profess0rPay PHP SDK v2.0.0
 * ─────────────────────────────────────────────────────────────────────────────
 *  UPLOAD LOCATION (important): keep this file ONE LEVEL ABOVE public_html
 *  (i.e. <account root>/config/profess0rpay.php), NOT inside public_html.
 *  It is then unreachable from the web and the API key never ships with the
 *  static site bundle.
 *
 *  ppbridge.php looks for it automatically at:
 *      dirname(__DIR__) . '/config/profess0rpay.php'
 *
 *  Precedence: this file → environment variables (PROFESSORPAY_BASE_URL,
 *  PROFESSORPAY_API_KEY, PROFESSORPAY_WEBHOOK_SECRET) → the zero-setup
 *  defaults in ppbridge.php → Admin-panel values stored in Realtime Database
 *  (settings/credentials/onlinepayment). Whichever non-empty value is found
 *  first wins; the RTDB Admin-panel values always win over the static ones
 *  so the key can be rotated from the Admin UI without a re-upload.
 * ─────────────────────────────────────────────────────────────────────────────
 */

declare(strict_types=1);

return [
    // Gateway host (Profess0rPay brand endpoint). No trailing slash.
    'base_url' => getenv('PROFESSORPAY_BASE_URL') ?: 'https://pay.mdmubarok.com',

    // Brand API key (Bearer). Keep it ONLY here — never in frontend code.
    'api_key' => getenv('PROFESSORPAY_API_KEY') ?: '44a973ddf6f855b7fcc20932ceac2ce34d390565f2902651e6',

    // Webhook signing secret (X-PP-Signature HMAC-SHA256). Optional: when set,
    // the webhook rejects unsigned/tampered/timed-out callbacks (5-min window).
    'webhook_secret' => getenv('PROFESSORPAY_WEBHOOK_SECRET') ?: '',

    // Strict CORS whitelist for ppbridge.php — exact origin match, no
    // wildcards. Same-origin requests and localhost dev origins are allowed
    // automatically; everything else gets HTTP 403.
    'allowed_origins' => [
        'https://php.mdmubarok.com',
        'https://www.php.mdmubarok.com',
        'https://md-mubarok-hossain.web.app',
    ],
];
