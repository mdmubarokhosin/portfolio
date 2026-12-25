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

/* ══════════════════ CONFIG — edit these lines only ══════════════════

SECURITY MODEL (hardened):
  1. PREFERRED — server-side config file ONE LEVEL ABOVE public_html:
       ../config/profess0rpay.php   (i.e. <webroot parent>/config/profess0rpay.php)
     returning: ['base_url','api_key','webhook_secret','allowed_origins'].
     It never ships in the ZIP's public_html folder and is unreachable by URL.
     A template lives in the site package at config/profess0rpay.php.
  2. Environment variables: PROFESSORPAY_BASE_URL / PROFESSORPAY_API_KEY /
     PROFESSORPAY_WEBHOOK_SECRET (set in hPanel → PHP configuration).
  3. The constants below (zero-setup defaults) — overridden by the Admin panel
     values in Realtime Database → settings/credentials/onlinepayment, so the
     key can also be rotated from the Admin UI without touching this file.
*/

define('FB_API_KEY', 'AIzaSyDuKB0w9GeyXPTr9pBlyjjLrgumqqQPePU');
define('FB_DB_URL',  'https://md-mubarok-hossain-default-rtdb.firebaseio.com');

define('FB_BRIDGE_EMAIL', '');     // e.g. 'bridge@mdmubarok.com' (optional)
define('FB_BRIDGE_PASSWORD', '');

// Pre-configured gateway credential (Profess0rPay Brand API key).
define('PP_BASE_URL', 'https://pay.mdmubarok.com');
define('PP_API_KEY',  '44a973ddf6f855b7fcc20932ceac2ce34d390565f2902651e6');

// Default CORS whitelist for THIS site. The external config file (option 1)
// overrides it via 'allowed_origins'. Exact origin match only — no wildcards.
define('PP_ALLOWED_ORIGINS', 'https://php.mdmubarok.com,https://www.php.mdmubarok.com,https://md-mubarok-hossain.web.app');

/* ═════════════════════ END OF CONFIG ══════════════════════════════ */

/* ─── optional external config file, one level above public_html ─── */
$__extConfig = null;
$__cfgPath = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . 'profess0rpay.php';
if (is_readable($__cfgPath)) {
    $__cfg = require $__cfgPath;
    if (is_array($__cfg)) $__extConfig = $__cfg;
}

/* ─── strict CORS — exact-match whitelist, never reflect unknown origins ─── */
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Vary: Origin');

if (!function_exists('pp_origin_allowed')) {
    function pp_origin_allowed(string $origin): bool {
        static $allowed = null;
        if ($allowed === null) {
            $list = '';
            global $__extConfig;
            if (is_array($__extConfig) && !empty($__extConfig['allowed_origins']) && is_array($__extConfig['allowed_origins'])) {
                $list = implode(',', $__extConfig['allowed_origins']);
            }
            $list = trim($list) !== '' ? $list : PP_ALLOWED_ORIGINS;
            $allowed = array_values(array_filter(array_map('trim', explode(',', $list))));
        }
        $origin = rtrim(strtolower(trim($origin)), '/');
        foreach ($allowed as $a) {
            if (rtrim(strtolower($a), '/') === $origin) return true;
        }
        // allow the site's own host (same-origin navigation never sends Origin,
        // but some tools do) and localhost for local development
        $host = strtolower($_SERVER['HTTP_HOST'] ?? '');
        if ($host !== '' && parse_url($origin, PHP_URL_HOST) === $host) return true;
        if (preg_match('#^https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$#', $origin)) return true;
        return false;
    }
}

$__origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($__origin === '' && isset($_SERVER['HTTP_REFERER']) && preg_match('#^https?://[^/]+#i', $_SERVER['HTTP_REFERER'], $__m)) {
    $__origin = $__m[0]; // health probes may omit Origin; fall back to the referer host
}
if ($__origin !== '' && !pp_origin_allowed($__origin)) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'error' => 'Origin not allowed']);
    exit;
}
if ($__origin !== '') {
    header('Access-Control-Allow-Origin: ' . $__origin);
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Max-Age: 600');
}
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
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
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
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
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
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2]);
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
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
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
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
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
    global $__extConfig;
    // 1) external config file one level above public_html (preferred)
    if (is_array($__extConfig)) {
        $baseUrl = trim((string) ($__extConfig['base_url'] ?? ''));
        $apiKey  = trim((string) ($__extConfig['api_key'] ?? ''));
        $secret  = trim((string) ($__extConfig['webhook_secret'] ?? ''));
        $source  = 'config/profess0rpay.php (outside public_html)';
        if ($baseUrl !== '' && $apiKey !== '') return [$baseUrl, $apiKey, $secret, $source];
    }
    // 2) environment variables
    $baseUrl = (getenv('PROFESSORPAY_BASE_URL') ?: (PP_BASE_URL !== '' ? PP_BASE_URL : ''));
    $apiKey  = (getenv('PROFESSORPAY_API_KEY') ?: (PP_API_KEY !== '' ? PP_API_KEY : ''));
    $secret  = (string) (getenv('PROFESSORPAY_WEBHOOK_SECRET') ?: '');
    $source  = ($baseUrl !== '' && $apiKey !== '') ? 'ppbridge.php defaults / env' : 'not set';
    // 3) Admin panel (Realtime Database) — rotate the key from the Admin UI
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
        $secret = (string) ($cred['webhookSecret'] ?? '') !== '' ? (string) $cred['webhookSecret'] : $secret;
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
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2]);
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
