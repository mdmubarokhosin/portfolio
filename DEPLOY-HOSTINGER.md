# Deploy to Hostinger — complete guide

The site builds to a **100% static export** (`output: "export"`), so it runs on
every Hostinger product — **Web App / Website Builder hosting, Shared, Premium,
Cloud or VPS** — with no Node server required. The bundled `ppbridge.php` adds
server-side payment security wherever PHP is available.

Two deployment paths are documented below. **Option A is recommended.**

---

## 1. Build the site (your machine or Hostinger terminal)

```bash
npm install
npm run build
```

The ready-to-upload site is generated in **`out/`**.
Fonts, Chart.js and Bootstrap Icons are **bundled locally** — no CDN calls, no
build-time network dependency.

## 2. Firebase — one-time setup (5 minutes)

1. **Realtime Database** — https://console.firebase.google.com/project/md-mubarok-hossain/database
2. **Rules** tab — paste the contents of `database.rules.json` → **Publish**.
   (Locks orders to their owners, admin writes to the admins node, public
   content readable. A stricter variant ships as `database.rules.strict.json`.)
3. **Authentication → Sign-in method** — enable **Email/Password** and, if you
   want the "Continue with Google" button, **Google** as well.
4. **Authentication → Settings → Authorized domains** — add the domain you host
   the site on (e.g. `mdmubarok.com`, `www.mdmubarok.com`). `localhost` works by default.

## 3. Admin panel — first run

1. Open `https://your-domain/admin`.
2. If no admin exists yet, the **first-admin registration** appears — the very
   first account registered becomes the **default (super) admin** and the
   default site content (catalog, announcement, campaign, legal pages…) is
   seeded into the database automatically.
3. If an admin already exists (e.g. `contact.mdmubarok@gmail.com`), the login
   page appears instead. After signing in you land in the **Admin Workspace**:

   | Section | What you control |
   |---|---|
   | Dashboard | Live revenue, queue health, Chart.js analytics |
   | Orders | Verification queue (TrxID/Online Payment), approve / request new TrxID / cancel, progress meter + notes, file requests, delivery files |
   | Sponsors | Plans & pricing, application review, live placements |
   | Products / Services / Coupons | Full catalog CRUD (WooCommerce-style) |
   | Customers / Messages | Accounts and inbox |
   | Blog / Media Library / Site Content | Content, GitHub-backed media uploads — Site Content includes **"UI Texts A→Z"**: every label, heading, subtitle and button of the public site (135 keys) editable and searchable |
   | Settings | Store, **Payments** (Online Payment + manual channels with QR + pause), **Announcement bar** (with live countdown), **Campaign banner**, Contact hub, **Home sections** (services card style: lens slider ↔ products scroll, footer winter trees), Database tools |
   | Credentials | Online Payment gateway + GitHub media repo (with live tests) |
   | Backup & Restore | Download the entire Realtime Database as one JSON file, or restore a backup into the live database |
   | Full Scan | Probe the database for orphan / empty / unused collections and delete them with confirmation dialogs |

## 4. Deploy — Option A: static upload (recommended)

> **v11 note — fix for "Application error: a client-side exception"**: this
> error on the live site means the browser is running an OLD `index.html`
> (or a half-updated file set) that references `_next` chunks which no longer
> exist on the server. The fix is a **complete, clean re-upload of everything**
> in one pass (delete the old files first or overwrite the whole set), then
> one hard refresh (Ctrl+F5). Never upload a new build partially.

1. hPanel → **File Manager** → open `public_html`.
2. Upload **the contents of `out/`** (including `.htaccess` and `ppbridge.php`).
   - Using the static-upload zip: it contains a `public_html/` folder —
     upload its **contents** into `public_html`.
3. **Secrets stay out of the web root (recommended):** upload the zip's
   `config/profess0rpay.php` to `<account root>/config/profess0rpay.php`
   — ONE level above `public_html`. ppbridge.php auto-detects it and the
   API key then lives outside any web-servable path (env vars
   `PROFESSORPAY_BASE_URL/API_KEY/WEBHOOK_SECRET` and the Admin panel's
   saved values still override it when present).
4. Publish the updated **database.rules.json** in the Firebase console
   (the `settings/credentials` node is now admin-only).
5. Done — Apache serves the static pages, `.htaccess` forces HTTPS, and
   ppbridge.php handles server-side payment calls. The three immersive
   campaign pages live at `/Maison/`, `/VirtualFit/` and `/FittingRoom/`.

### Hostinger Web App / Node hosting (Option B)

If you use a **Hostinger Web App** (Node.js runtime):

- **Build command:** `npm ci && npm run build`
- **Startup command:** `npx serve out -l $PORT --single`
- Keep the Node version ≥ 18 (`.nvmrc`-style `engines` field is in package.json).

Option A still works on those plans too — the app is fully static.

## 5. Online Payment (gateway shown as "Online Payment") — final wiring

The gateway is the **Profess0rPay API** (`https://pay.mdmubarok.com/api`), integrated
with the **official Profess0rPay PHP/Node SDK v2.0.0** (vendored in `sdk/` and
`scripts/lib/`) and called with **cURL from `ppbridge.php`** (server-side) — always
displayed in the UI as "Online Payment". The API key is sent as
`Authorization: Bearer <key>` **and** the `mh-profess0rpay-api-key` header;
`POST /api/create-payment` is the primary endpoint with `POST /api/checkout/redirect`
as automatic fallback, and `POST /api/verify-payment` confirms every transaction.

### ZERO-SETUP: upload `ppbridge.php` and payments work

`ppbridge.php` ships **pre-configured** (gateway base + Brand API key are filled
in, and it also auto-reads whatever your Admin panel saves in the Realtime
Database — Admin values always win). So:

1. Upload `ppbridge.php` (and the `sdk/profess0rpay/` folder if you want the
   official SDK file loaded; the bridge also works as a single file) into
   `public_html` next to `index.html`.
2. Open **`https://YOURDOMAIN/ppbridge.php?action=health`** — it reports PHP
   version, cURL availability, which credential source is active and whether the
   Realtime Database is reachable. If this returns JSON, online payments are live.
3. In **Admin → Credentials → Online Payment** press **Test** — a 1-unit test
   invoice proves the gateway is live end-to-end.
4. Optional: fill the two `FB_*` constants in `ppbridge.php` with a Firebase Auth
   user (and set the same email in **Admin → Settings → Bridge email**) so
   webhooks/verify can also update orders from PHP. Without it the customer's
   browser applies the update after the redirect — both paths are implemented,
   and **verification works without any bridge account** because the browser
   sends the saved `pp_id` to the bridge directly.

> Complete integration reference with every line of code:
> **`payment-gateway-setup.md`** (in this package).

### Verify the whole flow with one payment (no whitelist needed)

On your own computer (Node 18+), from the project folder:

```
node scripts/test-payment.js                 # creates a ৳1 test invoice, prints the pay URL
node scripts/test-payment.js verify <pp_id>  # after paying → expect "completed"
```

Open the printed URL, pay ৳1 with any live channel, then run the verify command —
`Status: completed` confirms the exact same create → verify pipeline the site uses.

### Purchase → payment portal → download (end-to-end)

1. Customer checks out and chooses **Online Payment** → the site stores the
   order, then redirects straight to the hosted payment portal (`checkout_url`).
2. If the payment is not completed there, the order stays in
   **Dashboard → My orders** with a **Pay now** button that opens the payment
   gateway directly (a fresh invoice is created automatically); "I have paid —
   check status" re-verifies any time.
3. The portal webhook (`ppbridge.php?action=webhook`) verifies the HMAC-SHA256
   signature + 5-minute window, re-checks the transaction with
   `POST /api/verify-payment` and marks the order paid **only when
   `status === "completed"` and the amount matches** (idempotent).
4. After verification the customer sees **Your downloads** instantly; every
   purchased file also stays in **Dashboard → Downloads** forever.
5. The deliverable file (name + URL) is snapshotted from the product at
   checkout — later product edits never change what was already purchased.
   Set each product's file in **Admin → Products → Download File Name / URL**.

## 6. Media uploads (GitHub + jsDelivr)

**Admin → Credentials → GitHub media repository**: token (`Contents: read & write`),
owner, repository, branch, base path. Every media-library upload and every
customer file upload is pushed to that repo and served via jsDelivr — no
storage bill. Press **Test** to verify the connection.

## 7. Feature map (customer side)

| Route | Feature |
|---|---|
| `/` | Announcement bar + countdown, pill navbar, hero + Globe, services lens-card slider, pricing card grid with tab filters, offer banner, stats, workflow beam, products marquee, reviews carousel, campaign / pay-me bento, CTA |
| `/service` · `/service/view` | Service marketplace, detail pages, admin-controlled live preview |
| `/product` · `/product/view` | Digital products marketplace, reviews, instant buy |
| `/book` | Service booking flow (steps, requirements, continue to checkout) |
| `/cart` · `/checkout` · `/checkout/success` | WooCommerce-style cart, coupons, **Online Payment** hosted checkout or manual TrxID submission with per-channel QRs |
| `/dashboard` | Overview, active-order progress cards, notifications |
| `/dashboard/orders` | Searchable order list with status filters + "Files ready" download badges |
| `/dashboard/order` | Order hub: status hero, progress meter, payment panel, file uploads, admin file requests, delivery downloads, timeline |
| `/dashboard/downloads` | All unlocked digital purchases with search, stats and secure download buttons |
| `/dashboard/profile` | Profile, photo (GitHub upload), password change |
| `/track` · `/guide` · `/campaign` · `/affiliate` · `/sponsor` · `/pay` · `/studio` · `/contact` | Public pages: tracking gate, how-it-works, merch campaign, referral partners, sponsorship applications, payment details, Listing Studio (PNG export), legal & support hub |
| `/admin` | First-admin registration → Admin Workspace |
| 404 | Interactive "This page sank" underwater page |

## 8. Troubleshooting

- **Blank content** — the site seeds defaults on first admin registration; you
  can also press **Settings → Database → Seed default content**.
- **"Failed to fetch" on verify/pay** — the browser called the gateway host
  directly and CORS blocked it: upload `ppbridge.php` to `public_html` (option 1)
  or add `GATEWAY-CORS.htaccess` to the **gateway host's** `.htaccess`
  (option 2). Full diagnosis flow: `payment-gateway-setup.md` → Troubleshooting.
- **Payments not updating** — open `https://your-domain/ppbridge.php?action=health`
  and check `ordersReadable` / `writeAccess`; customers can always press
  *Check payment status* in their order.
- **Download button missing** — the order is not paid yet (downloads unlock
  only after verification) or the product has no Download File URL set in
  **Admin → Products**.
- **Uploads failing** — GitHub credential missing/expired; re-test in
  **Credentials**.
- **"This account is not an administrator"** — the email is not in the
  `admins` node; only the first registration or an existing admin can manage.
