# Md Mubarok Hossain — Portfolio + Marketplace + Service Studio (Next.js 16 + Firebase RTDB)

Production-ready, **statically exportable** source code in the signature
dark-and-red "studio" design language. Everything visible on the website is
loaded from **Firebase Realtime Database** and controlled from the built-in
**Admin Workspace** (`/admin`). **No Firestore is used anywhere** — only
Realtime Database + Firebase Authentication. Deployable on Hostinger (static
upload or Web App) — see `DEPLOY-HOSTINGER.md`.

Highlights: announcement bar with live countdown, floating pill navbar with
theme + UI-sound toggles, interactive Globe, Magic-UI motion throughout,
pricing with category tabs, campaign banner, client-reviews carousel,
Listing Studio (screenshot designer with PNG export), booking flow,
Online Payment + manual TrxID checkout, customer dashboard with order
timeline / file uploads / progress tracking, sponsor pipeline, and the
interactive "This page sank" 404.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static production build → out/
```

The Firebase configuration is embedded in `src/lib/firebase.ts` (project
`md-mubarok-hossain`). `npm run build` produces a **pure static site** in `out/`
(upload its contents + `ppbridge.php` + `.htaccess` to Hostinger `public_html`).

## Architecture (static-hosting friendly)

| Concern | How it works |
|---|---|
| Rendering | Next.js App Router with `output: "export"` — pure HTML/JS/CSS |
| Data | Firebase **Realtime Database** listeners (`src/lib/db.tsx`) |
| Accounts | Firebase Auth email/password (`src/lib/auth.tsx`); users get `/dashboard` |
| Payments | `src/lib/gateway.ts` — tries the **PHP bridge** (`public/ppbridge.php`) first (API key stays server-side), falls back to direct gateway calls. The gateway is always displayed as **“Online Payment”** |
| Webhook | `ppbridge.php?action=webhook` — HMAC-SHA256 signature + timestamp window, double-check via `/api/verify-payment`, idempotent order update |
| Gateway docs | **`payment-gateway-setup.md`** — the complete integration reference (all code, endpoints, flows, troubleshooting) written so any developer or AI agent can re-create it |
| Media | Browser → **GitHub Contents API** upload → served via **jsDelivr**; indexed in `media` |
| Icons & charts | **bootstrap-icons** + **Chart.js** served **locally** from `public/vendor` — no CDN |
| Detail pages | `/product/view/?id=…`, `/service/view/?id=…`, `/blog/view/?id=…` (static-export safe) |

## First-Run Admin Circle

- Open `/admin`:
  - If the `admins` node is **empty** → the **first-admin registration** page loads and
    the first account becomes the **default admin**.
  - If admins exist → the normal **admin login** loads (non-admin accounts rejected).
  - If all admins are ever removed, registration appears again — the circle continues.
- After the first registration the app can seed default content (Admin → Settings →
  *Seed Default Content*).

## Pages

| Route | Purpose |
|---|---|
| `/` | Hero, stats, about, **merged DataFlow Beam** (admin-controlled mode/nodes/images/order), work, education, skills, projects, services & products previews, testimonials, CTA, contact |
| `/about` | Story, values, experience, skills, education |
| `/projects` | Project gallery |
| `/service` + `/service/view/?id=` | Service marketplace — admin-controlled **preview button**, features, delivery time |
| `/product` + `/product/view/?id=` | Digital product marketplace — search, categories, sale prices, stock, reviews |
| `/cart` → `/checkout` → `/checkout/success` | WooCommerce-style cart, coupons, tax, **Online Payment** hosted checkout, verification + downloads |
| `/login`, `/register` | Customer accounts |
| `/dashboard` | Customer orders (status + downloads), profile, addresses |
| `/blog` + `/blog/view/?id=` | Markdown blog from the database |
| `/contact` | Contact info + form (saves to `messages`) |
| `/admin` | Full admin panel (below) |

## Admin Panel (`/admin`)

- **Dashboard** — revenue/orders/customers, Chart.js graphs (local files).
- **Orders** — WooCommerce-style lifecycle (pending → on-hold → processing → completed /
  cancelled / refunded), detail dialog, **Verify payment**, **Sync payment events**
  (applies signed webhook events), delete.
- **Products / Services** — CRUD: images, sale price, stock, featured, status,
  downloadable file, service preview button control, delivery days, features list.
- **Customers** — order counts, spending, promote/revoke admin (default admin protected).
- **Coupons** — percent/fixed, min order, usage limit, expiry, active switch.
- **Blog** — markdown posts with drafts.
- **Media Library** — GitHub Contents API upload → jsDelivr; the uploader is embedded
  in every editor (products, services, blog, content, beam nodes).
- **Site Content** — identity, navbar, socials, home sections (incl. Beam), about,
  contact, skills, experience, education, projects, testimonials.
- **Messages** — contact submissions with read/unread and delete.
- **Credentials** — add/edit/delete + **live test** for the Online Payment gateway and
  the GitHub media repo.
- **Settings** — store name, currency, tax, coupons/reviews toggles, payment methods,
  order prefix, webhook bridge user, seed-default-content utility.

## WooCommerce feature set ported from woocommerce.11.4.1

Order statuses + history, stock handling (`in`/`out`), sale prices, featured flags,
categories & tags, coupons (percent/fixed, min order, usage limit, expiry), tax,
order numbers with prefix, billing details, order notes, customer accounts with order
history and downloads, reviews, payment-method management and admin order management.

## Merged AnimatedBeam (`DataFlowBeam`)

`src/components/section/dataflow-beam.tsx` merges the three magicui demos
(`MultipleInputs`, `MultipleOutputs`, `Routing`) into one component with an admin
-controlled `mode` (`flow` / `routing`), node labels, **images**, and **order** — all
editable from Admin → Site Content → Home sections → DataFlow Beam.

## Magic UI design system

The site is built with **Magic UI** components (installed locally under
`src/components/magicui/` — same files `npx shadcn@latest add @magicui/...` provides,
so they can be re-added/updated any time):

`globe` (cobe, interactive & theme-aware) · `dot-pattern` · `grid-pattern` ·
`border-beam` · `magic-card` · `shine-border` · `shimmer-button` · `number-ticker` ·
`aurora-text` · `sparkles-text` · `flip-words` · `animated-gradient-text` ·
`animated-shiny-text` · `meteors` · `ripple` · `marquee` · `orbiting-circles` ·
`blur-fade` · `blur-fade-text` · `flickering-grid` · `dock` · `animated-beam` ·
`bento-grid`.

## Database rules

- `database.rules.json` — recommended (paste into Firebase console).
- `database.rules.strict.json` — stricter variant for after setup.
- Orders are writable **only by their owner, an admin, or the configured webhook
  bridge user** (`settings/bridgeEmail`).

## Project structure

```
src/
  app/            all pages (static-export safe; detail pages use ?id=)
  components/     site UI, magicui primitives, shop cards, admin components
  lib/
    firebase.ts   Firebase init (RTDB + Auth + Analytics)
    db.tsx        data hooks + write helpers + cart context
    auth.tsx      auth context incl. first-admin bootstrap
    gateway.ts    Online Payment + media (GitHub/jsDelivr) client layer
    types.ts      shared types
    defaults.ts   seed content used until the admin saves content
public/
  vendor/         bootstrap-icons + chart.js (local, no CDN)
  ppbridge.php    payment bridge (create/verify/webhook/test)
  .htaccess       Apache config for Hostinger
```

## Security notes

- Never commit real API keys — credentials live in the database and are managed from
  the admin panel.
- Publish `database.rules.json` before going live (see `DEPLOY-HOSTINGER.md`).
- The direct-browser payment fallback exposes the gateway key to that browser only
  when the PHP bridge is absent — always deploy `ppbridge.php` in production.
