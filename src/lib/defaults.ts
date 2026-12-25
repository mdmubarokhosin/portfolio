import type {
  SiteData,
  StoreSettings,
  Credentials,
  AboutPage,
  ContactPage,
  HomeSections,
  PaymentLogo,
} from "./types";
import { PAY_LOGO_DEFAULTS } from "./pay-logos";

/**
 * Default content used ONLY as first-render fallback when the corresponding
 * Firebase Realtime Database node is still empty. Every value below can be
 * changed from the Admin Panel (/admin) — the database is the source of truth.
 */

export const DEFAULT_IDENTITY: SiteData["identity"] = {
  name: "Md Mubarok Hossain",
  initials: "MH",
  url: "https://md-mubarok-hossain.web.app",
  location: "Dhaka, Bangladesh",
  description:
    "Full-Stack Developer & Digital Product Builder. I design, build and ship modern web platforms, marketplaces and payment integrations.",
  summary:
    "I am a full-stack developer focused on building production-ready web platforms — from portfolio sites to complete digital marketplaces with authentication, payments and admin panels. I work with Next.js, React, Firebase, Node.js and modern tooling, and I love turning ideas into polished, revenue-ready products.",
  avatarUrl: "/me.png",
  email: "",
  phone: "",
  resumeUrl: "",
  availability: "Available for new projects",
};

export const DEFAULT_NAVBAR: SiteData["navbar"] = [
  { id: "n1", label: "Home", href: "/", icon: "bi-house-door", enabled: true },
  { id: "n2", label: "About", href: "/about", icon: "bi-person", enabled: true },
  { id: "n3", label: "Projects", href: "/projects", icon: "bi-kanban", enabled: true },
  { id: "n4", label: "Services", href: "/service", icon: "bi-briefcase", enabled: true },
  { id: "n5", label: "Products", href: "/product", icon: "bi-bag", enabled: true },
  { id: "n6", label: "Blog", href: "/blog", icon: "bi-journal-text", enabled: true },
  { id: "n7", label: "Contact", href: "/contact", icon: "bi-envelope", enabled: true },
];

export const DEFAULT_SOCIALS: SiteData["socials"] = [
  { id: "s1", name: "GitHub", url: "https://github.com/mdmubarokhosin", icon: "bi-github", navbar: true, enabled: true },
  { id: "s2", name: "LinkedIn", url: "https://www.linkedin.com/", icon: "bi-linkedin", navbar: false, enabled: true },
  { id: "s3", name: "Facebook", url: "https://www.facebook.com/", icon: "bi-facebook", navbar: false, enabled: true },
  { id: "s4", name: "WhatsApp", url: "https://wa.me/", icon: "bi-whatsapp", navbar: false, enabled: true },
];

export const DEFAULT_SKILLS: SiteData["skills"] = [
  { id: "sk1", name: "React", icon: "bi-lightning-charge", order: 1 },
  { id: "sk2", name: "Next.js", icon: "bi-grid-3x3-gap", order: 2 },
  { id: "sk3", name: "TypeScript", icon: "bi-filetype-tsx", order: 3 },
  { id: "sk4", name: "Node.js", icon: "bi-terminal", order: 4 },
  { id: "sk5", name: "Firebase", icon: "bi-fire", order: 5 },
  { id: "sk6", name: "Tailwind CSS", icon: "bi-palette", order: 6 },
  { id: "sk7", name: "Payment Integration", icon: "bi-credit-card", order: 7 },
  { id: "sk8", name: "UI/UX Design", icon: "bi-vector-pen", order: 8 },
  { id: "sk9", name: "WordPress / WooCommerce", icon: "bi-shop", order: 9 },
  { id: "sk10", name: "Git & CI/CD", icon: "bi-diagram-2", order: 10 },
];

export const DEFAULT_EXPERIENCES: SiteData["experiences"] = [
  {
    id: "ex1",
    company: "Independent / Freelance",
    title: "Full-Stack Developer & Founder",
    href: "https://github.com/mdmubarokhosin",
    badges: ["Next.js", "Firebase", "Payments"],
    start: "2021",
    end: "Present",
    description:
      "Building client platforms, digital marketplaces and payment-gateway integrations end to end — architecture, UI, backend and deployment.",
    logoUrl: "",
    order: 1,
  },
  {
    id: "ex2",
    company: "Profess0rPay (Online Payment)",
    title: "Developer & Maintainer",
    href: "https://pay.mdmubarok.com",
    badges: ["Payment Gateway", "Node.js", "SDK"],
    start: "2023",
    end: "Present",
    description:
      "Designing and maintaining a self-hosted payment gateway with hosted checkout, verification, webhooks and developer SDKs for PHP and Node.js.",
    logoUrl: "",
    order: 2,
  },
];

export const DEFAULT_EDUCATION: SiteData["education"] = [
  {
    id: "ed1",
    school: "Computer Science & Engineering",
    degree: "Undergraduate studies",
    start: "2018",
    end: "Present",
    logoUrl: "",
    order: 1,
  },
];

export const DEFAULT_PROJECTS: SiteData["projects"] = [
  {
    id: "p1",
    title: "Profess0rPay — Online Payment Gateway",
    description:
      "Self-hosted payment gateway with hosted checkout, instant verification, signed webhooks and zero-dependency PHP/Node SDKs. Integrated as this site's payment provider.",
    tags: ["Payment Gateway", "Node.js", "PHP", "Webhooks"],
    link: "https://pay.mdmubarok.com",
    dates: "2023 — Present",
    category: "Fintech",
    featured: true,
    order: 1,
  },
  {
    id: "p2",
    title: "Multi-Page Portfolio + Marketplace",
    description:
      "This very website: a responsive multi-page portfolio with a digital product marketplace, service marketplace, user dashboards and a complete admin panel — all driven by Firebase Realtime Database.",
    tags: ["Next.js", "Firebase", "Marketplace"],
    link: "/",
    dates: "2025",
    category: "Web Platform",
    featured: true,
    order: 2,
  },
  {
    id: "p3",
    title: "WooCommerce-Style Store Engine",
    description:
      "A WooCommerce-inspired commerce engine rebuilt for the JAMstack: catalog, cart, coupons, order lifecycle, customer accounts and sales reports.",
    tags: ["E-commerce", "RTDB", "Chart.js"],
    dates: "2025",
    category: "E-commerce",
    featured: false,
    order: 3,
  },
];

export const DEFAULT_TESTIMONIALS: SiteData["testimonials"] = [
  {
    id: "t1",
    name: "Rahim Uddin",
    role: "Store Owner",
    quote:
      "Delivered a complete digital marketplace with payments and admin panel exactly as promised. Fast, responsive and reliable communication.",
    avatar: "",
    order: 1,
  },
  {
    id: "t2",
    name: "Tanvir Ahmed",
    role: "Startup Founder",
    quote:
      "The payment integration worked on the first try — checkout, verification and webhooks all handled cleanly. Highly recommended developer.",
    avatar: "",
    order: 2,
  },
];

export const DEFAULT_HOME: HomeSections = {
  hero: { enabled: true, badge: "Available for new projects" },
  stats: {
    enabled: true,
    items: [
      { id: "st1", label: "Projects Delivered", value: "20+", icon: "bi-rocket-takeoff" },
      { id: "st2", label: "Happy Clients", value: "15+", icon: "bi-emoji-smile" },
      { id: "st3", label: "Years Experience", value: "4+", icon: "bi-clock-history" },
      { id: "st4", label: "Payment Volume Processed", value: "৳10L+", icon: "bi-cash-stack" },
    ],
  },
  about: { enabled: true, title: "About" },
  beam: {
    enabled: true,
    title: "How I Work",
    subtitle:
      "A connected workflow: requirements, design and data flow into the hub, and polished products ship out.",
    hubLabel: "Studio",
    inputTitle: "Inputs",
    outputTitle: "Outputs",
    inputs: [
      { id: "bi1", label: "Ideas", icon: "bi-lightbulb" },
      { id: "bi2", label: "Design", icon: "bi-vector-pen" },
      { id: "bi3", label: "Data", icon: "bi-database" },
    ],
    outputs: [
      { id: "bo1", label: "Websites", icon: "bi-window-stack" },
      { id: "bo2", label: "Marketplaces", icon: "bi-shop" },
      { id: "bo3", label: "Payments", icon: "bi-credit-card" },
    ],
    mode: "flow",
    routingInterval: 1800,
  },
  work: { enabled: true, title: "Work Experience" },
  education: { enabled: true, title: "Education" },
  skills: { enabled: true, title: "Skills" },
  projects: { enabled: true, title: "Projects", showAll: false },
  servicesPreview: { enabled: true, title: "Services" },
  productsPreview: { enabled: true, title: "Digital Products" },
  testimonials: { enabled: true, title: "What Clients Say" },
  cta: {
    enabled: true,
    title: "Have a project in mind?",
    subtitle: "Let's turn your idea into a production-ready product.",
    buttonLabel: "Start a Conversation",
    buttonHref: "/contact",
  },
};

export const DEFAULT_ABOUT: AboutPage = {
  enabled: true,
  title: "About Me",
  subtitle: "Developer, builder and problem-solver.",
  story:
    "I build for the modern web. My work spans complete web platforms: multi-page portfolios, digital marketplaces, payment-gateway integrations and custom admin panels. I care about clean architecture, responsive design and shipping products that are genuinely production-ready.\n\nI work primarily with Next.js and React on the front end, Firebase for realtime data and authentication, and Node.js for server-side integrations. I have deep experience integrating payment gateways — including building one end to end.\n\nWhen I'm not shipping features, I improve tooling, write about engineering practices and help clients turn rough ideas into polished products.",
  image: "",
  values: [
    { id: "v1", title: "Production-Ready", description: "Everything I ship is tested, responsive and deploy-ready — no half-finished work.", icon: "bi-shield-check" },
    { id: "v2", title: "Data-Driven", description: "Content, products and settings live in databases, so the team can edit anything without touching code.", icon: "bi-bar-chart-line" },
    { id: "v3", title: "Fast Communication", description: "Clear updates, honest timelines and quick responses throughout the project.", icon: "bi-chat-dots" },
    { id: "v4", title: "Secure by Default", description: "Verified payments, protected admin areas and safe credential handling baked in.", icon: "bi-lock" },
  ],
};

export const DEFAULT_CONTACT: ContactPage = {
  title: "Contact",
  subtitle: "Have a question or a project idea? Send a message — I usually reply within 24 hours.",
  email: "",
  phone: "",
  location: "Dhaka, Bangladesh",
  socials: true,
};

export const DEFAULT_SITE: SiteData = {
  identity: DEFAULT_IDENTITY,
  navbar: DEFAULT_NAVBAR,
  socials: DEFAULT_SOCIALS,
  skills: DEFAULT_SKILLS,
  experiences: DEFAULT_EXPERIENCES,
  education: DEFAULT_EDUCATION,
  projects: DEFAULT_PROJECTS,
  testimonials: DEFAULT_TESTIMONIALS,
  home: DEFAULT_HOME,
  about: DEFAULT_ABOUT,
  contact: DEFAULT_CONTACT,
  theme: { defaultTheme: "system" },
};

export const DEFAULT_STORE: StoreSettings = {
  storeName: "Mubarok Digital Store",
  currency: "BDT",
  currencySymbol: "৳",
  taxRate: 0,
  enableCoupons: true,
  enableReviews: true,
  orderPrefix: "ORD-",
  paymentMethods: [
    { id: "online-payment", label: "Online Payment", enabled: true, note: "Pay securely with the hosted checkout." },
    { id: "manual", label: "Bank / Manual Transfer", enabled: false, note: "Transfer manually and share the reference." },
  ],
};

export const DEFAULT_CREDENTIALS: Credentials = {
  onlinepayment: {
    baseUrl: "https://pay.mdmubarok.com",
    apiKey: "",
    webhookSecret: "",
    active: true,
    label: "Online Payment",
  },
  github: { token: "", owner: "", repo: "", branch: "main", basePath: "media", customDomain: "" },
};

/* ─── mojahidx-style platform defaults ─── */

export const DEFAULT_ANNOUNCEMENT = {
  enabled: true,
  emoji: "🎄",
  message: "Winter Offer — Web Development packages",
  priceLabel: "৳15k",
  href: "/service",
  countdownEndsAt: "",
  countdownPrefix: "Offer ends in",
};

export const DEFAULT_CAMPAIGN = {
  enabled: true,
  theme: "red" as const,
  emoji: "🔔",
  badgeLabel: "Limited time",
  title: "The Winter offer is here.",
  subtitle: "Launch your website or digital product this winter — packages from ৳1,999.",
  ctaLabel: "Book a service",
  ctaHref: "/service",
  secondaryLabel: "See products",
  secondaryHref: "/product",
  image: "",
  drip: true,
  countdownEndsAt: "",
  countdownPrefix: "Offer ends in",
};

export const DEFAULT_SPONSOR_STRIP = [
  { id: "sp1", name: "Online Payment", icon: "bi-credit-card-2-front", href: "/pay", note: "Secure checkout", order: 1, enabled: true },
  { id: "sp2", name: "Your product here", icon: "bi-plus-circle", href: "/sponsor", note: "Become a sponsor", order: 2, enabled: true },
];

export const DEFAULT_AFFILIATES = [
  {
    id: "af1",
    name: "Hosting Partner",
    description: "Reliable cloud hosting for your next project — recommended plans with the best uptime.",
    icon: "bi-hdd-network",
    href: "https://hostinger.com?REFERRALCODE=",
    note: "Referral partner",
    order: 1,
    enabled: true,
  },
  {
    id: "af2",
    name: "Design Assets",
    description: "Premium UI kits and design assets used across my production builds.",
    icon: "bi-palette2",
    href: "https://www.figma.com/",
    note: "Referral partner",
    order: 2,
    enabled: true,
  },
];

export const DEFAULT_PAYME = {
  enabled: true,
  title: "Pay me",
  description: "Scan the QR or use the payment details for a bank transfer, bKash or Nagad. Details for every channel are on the payment page.",
  methodsLabel: ["bKash", "Nagad", "Bank"],
  qr: "",
  detailsHref: "/pay",
};

export const DEFAULT_GUIDE_STEPS = [
  { id: "g1", title: "Choose a service or product", description: "Compare the catalog and open a service or product to see everything that is included." },
  { id: "g2", title: "Create your account or sign in", description: "Continue with your email. Your selected item will be ready when you return." },
  { id: "g3", title: "Share the details", description: "Fill the booking details requested for your service. You can order without uploading any files first." },
  { id: "g4", title: "Pay via Online Payment or manual transfer", description: "Check out securely with the Online Payment gateway, or send a manual transfer and submit the transaction ID." },
  { id: "g5", title: "Track your order", description: "Once payment is verified, follow live progress, files and delivery updates in your dashboard." },
];

export const DEFAULT_LEGAL_DOCS = [
  {
    id: "about",
    label: "About",
    title: "About",
    body: "I build for the modern web — multi-page platforms, digital marketplaces, payment integrations and custom admin panels. Everything you see on this site is production-ready and admin-editable.",
  },
  {
    id: "contact",
    label: "Contact",
    title: "Contact & Support",
    body: "For pre-order questions, existing order tracking, payment verification, or refund requests, reach out using the official channels below. Please include your **Order ID** or registered email address for faster resolution.",
  },
  {
    id: "terms",
    label: "Terms & Conditions",
    title: "Terms & Conditions",
    body: "By placing an order you agree to provide accurate details and to use the delivered work for lawful purposes. Digital products are licensed per project unless a separate agreement is made.",
  },
  {
    id: "privacy",
    label: "Privacy Policy",
    title: "Privacy Policy",
    body: "Your account data, order details and uploads are stored securely. Payment credentials are never stored on this site — Online Payment is processed by the hosted gateway and manual transfers are verified manually.",
  },
  {
    id: "refund",
    label: "Refund Policy",
    title: "Refund & Cancellation",
    body: "Orders can be cancelled before work starts for a full refund. Once work has started, refunds are prorated. Digital product deliveries are final once the file is downloaded.",
  },
  {
    id: "delivery",
    label: "Delivery Policy",
    title: "Delivery Policy",
    body: "Service timelines are stated on each service card. Digital products are delivered instantly to your dashboard after the order is completed.",
  },
];

export const DEFAULT_CONTACT_HUB = {
  eyebrow: "Contact & Support",
  title: "Contact",
  subtitle: "Customer support, order verification & grievance redressal",
  infoTiles: [
    { id: "c1", label: "OPERATED BY", value: "Md Mubarok Hossain", note: "Full-Stack Developer" },
    { id: "c2", label: "OFFICIAL SUPPORT EMAIL", value: "support@mdmubarok.com", note: "Response within 24 business hours" },
    { id: "c3", label: "SUPPORT HOURS", value: "Sat — Thu, 10:00 AM — 8:00 PM", note: "(GMT+6 Bangladesh Time)" },
    { id: "c4", label: "OPERATING LOCATION", value: "Dhaka, Bangladesh", note: "100% digital delivery" },
  ],
  emailButton: "",
};

export const DEFAULT_SPONSOR_PLANS = [
  { id: "pl1", name: "Footer Spotlight", months: 1, price: 1500, note: "Your brand in the home footer sponsor strip.", order: 1, enabled: true },
  { id: "pl2", name: "Hero Sponsor", months: 3, price: 3500, note: "Sponsored card on the hero sponsor row.", order: 2, enabled: true },
];

export const DEFAULT_PAYMENT_SETTINGS = {
  onlineEnabled: true,
  onlineNote: "Pay securely with the hosted Online Payment checkout. Verification is automatic.",
  manual: {
    enabled: true,
    paused: false,
    channels: [
      { id: "ch1", name: "bKash", number: "01XXXXXXXXX", instructions: "Send Money (Personal)", enabled: true, logo: PAY_LOGO_DEFAULTS.bkash },
      { id: "ch2", name: "Nagad", number: "01XXXXXXXXX", instructions: "Send Money (Personal)", enabled: true, logo: PAY_LOGO_DEFAULTS.nagad },
      { id: "ch3", name: "Bank Transfer", number: "Account details on the payment page", instructions: "Include your order number as reference", enabled: true, logo: PAY_LOGO_DEFAULTS.bank },
    ],
    instructions: "Send the total amount to any channel below, then submit the transaction ID (TrxID) on the checkout page. The order is confirmed after admin verification.",
    pausedNote: "Manual payments are temporarily paused — please use Online Payment.",
  },
  logos: [
    { id: "pl-bkash", name: "bKash", image: PAY_LOGO_DEFAULTS.bkash, enabled: true },
    { id: "pl-nagad", name: "Nagad", image: PAY_LOGO_DEFAULTS.nagad, enabled: true },
    { id: "pl-visa", name: "VISA", image: PAY_LOGO_DEFAULTS.visa, enabled: true },
    { id: "pl-mc", name: "Mastercard", image: PAY_LOGO_DEFAULTS.mastercard, enabled: true },
    { id: "pl-card", name: "Online Payment", image: PAY_LOGO_DEFAULTS.card, enabled: true },
  ] as PaymentLogo[],
};

export const DEFAULT_PRODUCTS = [
  {
    id: "prod-demo-1",
    title: "Multi-Page Portfolio Website Template (Full Source)",
    slug: "multipage-portfolio-template",
    description:
      "The complete source code of this website — Next.js 16, Firebase Realtime Database, admin panel, marketplace and payment integration.",
    longDescription:
      "A production-ready Next.js 16 multi-page portfolio with a digital product marketplace, service marketplace, user accounts, WooCommerce-style order management and a complete admin panel. All content loads from Firebase Realtime Database and is editable from the built-in admin panel. Includes media library with GitHub + jsDelivr CDN delivery and an Online Payment gateway integration.",
    price: 4999,
    salePrice: 2999,
    category: "Templates",
    tags: ["nextjs", "firebase", "portfolio"],
    stock: "in" as const,
    featured: true,
    status: "active" as const,
    images: ["/prod-template.svg"],
    fileName: "portfolio-source.zip",
    fileUrl: "",
  },
  {
    id: "prod-demo-2",
    title: "Payment Gateway Integration Kit",
    slug: "payment-gateway-integration-kit",
    description:
      "Copy-paste checkout, verification and webhook flows for integrating a hosted payment gateway into any Next.js or PHP app.",
    longDescription:
      "A developer kit containing production-grade checkout, verification and double-verified webhook examples, idempotent order updates and credential management patterns. Works with any hosted gateway API (tested against pay.mdmubarok.com).",
    price: 1499,
    salePrice: null,
    category: "Developer Tools",
    tags: ["payments", "webhooks", "sdk"],
    stock: "in" as const,
    featured: true,
    status: "active" as const,
    images: ["/prod-kit.svg"],
    fileName: "integration-kit.zip",
    fileUrl: "",
  },
  {
    id: "prod-demo-3",
    title: "Firebase Admin Panel Starter",
    slug: "firebase-admin-panel-starter",
    description:
      "A ready-made admin panel with first-admin registration, CRUD managers, media uploads and analytics charts for Firebase RTDB projects.",
    longDescription:
      "Kick-start any Firebase Realtime Database project with a complete admin panel: first-admin registration flow, credential management with live API tests, GitHub-backed media uploads served over jsDelivr, Chart.js analytics and generic CRUD resources.",
    price: 2499,
    salePrice: 1999,
    category: "Templates",
    tags: ["firebase", "admin", "dashboard"],
    stock: "in" as const,
    featured: false,
    status: "active" as const,
    images: ["/prod-admin.svg"],
    fileName: "admin-starter.zip",
    fileUrl: "",
  },
];

export const DEFAULT_SERVICES = [
  {
    id: "serv-demo-1",
    title: "Web Development",
    slug: "web-development",
    description:
      "Modern, responsive multi-page websites and web apps built with Next.js — portfolio, business site or custom platform.",
    longDescription:
      "Get a production-ready website or web application designed, built and deployed end to end. Includes responsive design for mobile and desktop, admin-editable content, authentication when needed and deployment support. Suitable for portfolios, business sites, dashboards and custom platforms.",
    price: 15000,
    salePrice: null,
    priceUnit: "project",
    features: [
      "Multi-page responsive design (mobile + desktop)",
      "Admin panel to edit all content",
      "Firebase / database integration",
      "SEO-friendly pages",
      "Deployment & handover",
    ],
    previewEnabled: true,
    previewLabel: "Live Preview",
    previewUrl: "/",
    image: "bi-window-stack",
    category: "Development",
    deliveryDays: 14,
    status: "active" as const,
  },
  {
    id: "serv-demo-2",
    title: "Payment Gateway Integration",
    slug: "payment-gateway-integration",
    description:
      "Integrate Online Payment checkout into your store or app: hosted checkout, verification, webhooks and order automation.",
    longDescription:
      "End-to-end payment integration: hosted checkout redirect, server-side verification, signed webhook handling, idempotent order updates and a thank-you page. Includes testing with real transactions and credential setup in your admin panel.",
    price: 5999,
    salePrice: 4999,
    priceUnit: "project",
    features: [
      "Hosted checkout integration",
      "Server-side payment verification",
      "Signed webhook receiver",
      "Order status automation",
      "Credential management UI",
    ],
    previewEnabled: false,
    previewLabel: "Preview",
    previewUrl: "",
    image: "bi-credit-card-2-front",
    category: "Fintech",
    deliveryDays: 5,
    status: "active" as const,
  },
  {
    id: "serv-demo-3",
    title: "Digital Marketplace Setup",
    slug: "digital-marketplace-setup",
    description:
      "A WooCommerce-style digital marketplace with catalog, coupons, orders, customer dashboards and reports.",
    longDescription:
      "Complete digital marketplace: product catalog with categories and sale prices, cart and coupons, the full order lifecycle (pending → processing → completed → refunded), customer accounts with order history, sales analytics with charts and a full admin panel.",
    price: 25000,
    priceUnit: "project",
    features: [
      "Product & service catalog",
      "Cart, checkout & coupons",
      "Customer dashboards",
      "Admin panel with analytics",
      "Payment gateway ready",
    ],
    previewEnabled: true,
    previewLabel: "Demo Store",
    previewUrl: "/product",
    image: "bi-shop",
    category: "E-commerce",
    deliveryDays: 21,
    status: "active" as const,
  },
];

/* ─── Home-section presentation defaults (admin selectable in Settings) ────── */

export const DEFAULT_SECTION_STYLES = {
  servicesStyle: "slider" as "slider" | "marquee",
  footerTrees: false,
};

/**
 * "More from the studio" defaults — the studio showcase works. Stored at
 * RTDB `studio-sections`; fully add/edit/delete-able from Admin → Site
 * Content → "More from Studio". `details` keeps the long-form brief so the
 * concept is never lost.
 */
export const DEFAULT_STUDIO_SECTIONS = [
  {
    id: "studio-maison",
    order: 1,
    title: "Maison",
    category: "Ecommerce",
    description:
      "A clean, stylish shopping app where you build an outfit on a 3D model, pick tops, skirts and bags from shops and see the total price.",
    details:
      "Maison Edit — Build Your Look. A wide, warm off-white fashion web app with three columns: a shop panel (search, category tabs, stores, product grid), a large 3D model on a 360° turntable in the centre, and look panels (your look, style & fit checks, Shop the Look). Every piece can be swapped live on the model — tops, skirts, shoes and bags mix freely across 81 combinations, revealed with a sweep-line compositor. AI stylist looks, AR room preview, drag-to-rotate and saved pieces are built in.",
    icon: "bi-bag-heart",
    href: "/Maison",
    image: "",
    enabled: true,
  },
  {
    id: "studio-virtualfit",
    order: 2,
    title: "VirtualFit",
    category: "Man · Ecommerce",
    description:
      "A bright app screen for trying on clothes online, with a man in a white tee surrounded by floating glass cards of hoodies, sweaters and shirts.",
    details:
      "VirtualFit: Spatial Try-On. A visionOS-style hero — a man stands in a softly blurred bright living room in front of a huge ghosted FIT word, with frosted-glass garment cards curving around him in a 3D arc. Drag, flick, scroll, arrow keys or buttons move the arc; when it settles, a glowing scan line sweeps down the model and reveals him wearing that garment. Glass pill tabs, a tool rail and a glass buy card with rolling name/price, size chips and colour dots complete the scene.",
    icon: "bi-smartwatch",
    href: "/VirtualFit",
    image: "",
    enabled: true,
  },
  {
    id: "studio-fittingroom",
    order: 3,
    title: "Fitting Room",
    category: "Woman · Fashion",
    description:
      "Slide a glass wardrobe rail and every piece that reaches the model is put on her — a bright daylight loft with eighteen hanging garments and live colour swaps.",
    details:
      "ORREL Fitting Room. A model stands full height in a bright daylight loft while eighteen garments hang as frosted-glass cards on a rail to her left and right. Sliding the rail (scroll, drag, arrows or clicking a card) brings a garment to her and a line of light sweeps down her body replacing what she wears. Six swatches recolour whatever she is wearing, live, down to the floor reflection — the shader separates the garment, rebuilds its shading and repaints the rail card with the same rule.",
    icon: "bi-rainbow",
    href: "/FittingRoom",
    image: "",
    enabled: true,
  },
];

/**
 * A-to-Z UI copy defaults — every public-facing label, heading, subtitle and
 * button. Stored at RTDB `settings/copy`; admin edits live in Site Content →
 * "UI Texts A→Z". A remote value overrides its default; empty = keep default.
 */
export const DEFAULT_COPY: Record<string, string> = {
  /* header */
  "header_brand": "",
  "header_login": "Log in",
  "header_getStarted": "Get started",
  "header_dashboard": "Dashboard",
  "header_signOut": "Sign out",
  "header_cart": "Cart",
  "header_adminPanel": "Admin Panel",

  /* footer */
  "footer_colServices": "Services",
  "footer_colPlatform": "Platform",
  "footer_colLegal": "Company & Legal",
  "footer_contactUs": "Contact Us",
  "footer_allServices": "All Services",
  "footer_sponsorLink": "Sponsor",
  "footer_payBadges": "bKash, Nagad, VISA, Mastercard",
  "footer_platform_track": "Track Order Status",
  "footer_platform_guide": "How it works",
  "footer_platform_studio": "Listing Studio",
  "footer_platform_dashboard": "Customer Dashboard",
  "footer_platform_register": "Create Account",
  "footer_platform_login": "Sign in",
  "footer_credits": "Crafted with Next.js & Firebase",

  /* home extras */
  "home_sponsoredBy": "Sponsored by",
  "home_mostPopular": "Most popular",
  "home_limitedOffer": "Limited offer",
  "home_bookService": "Book this service",
  "home_allServicesTab": "All services",
  "home_moreFrom": "More from",
  "home_moreFromAccent": "the studio.",
  "home_trust1": "Private file uploads",
  "home_trust2": "Verified Online Payment",
  "home_trust3": "Live order tracking",
  "home_heroNote": "Trusted delivery · verified payments · live order tracking",
  "home_storeTitle": "Ready-made",
  "home_storeTitleAccent": "digital products.",
  "home_openStore": "Open the store",

  /* catalog */
  "product_eyebrow": "Digital store",
  "product_title": "Digital",
  "product_titleAccent": "products.",
  "product_subtitle":
    "Source code, templates and developer kits — delivered instantly to your dashboard after verified payment.",
  "product_search": "Search products...",
  "product_viewDetails": "View details",
  "product_addToCart": "Add to cart",
  "product_empty": "No products in this category yet — new drops are on the way.",
  "service_eyebrow": "Services & pricing",
  "service_title": "Services &",
  "service_titleAccent": "pricing.",
  "service_subtitle":
    "Fixed scope, fixed price. Every service includes verified payment, live order tracking and delivery updates in your dashboard.",
  "service_search": "Search services...",
  "service_book": "Book now",
  "service_empty": "No services in this category yet — check back soon.",

  /* blog & projects */
  "blog_title": "Blog",
  "blog_subtitle": "Notes, guides and lessons learned from building for the web.",
  "blog_empty": "No posts published yet — check back soon.",
  "blog_loading": "Loading posts...",
  "projects_title": "Projects",
  "projects_subtitle":
    "Things I have designed, built and shipped — platforms, integrations and experiments.",
  "projects_empty": "No projects yet — check back soon.",
  "projects_allTab": "All",

  /* guide & track */
  "guide_title": "How it works",
  "guide_subtitle": "",
  "track_eyebrow": "Live order status",
  "track_title": "Track order",
  "track_titleAccent": "status.",
  "track_signinNote":
    "Sign in with your account to check real-time order progress, payment verification, file requests and delivery status.",
  "track_signinBtn": "Sign in to continue",
  "track_createBtn": "Create account",
  "track_card1t": "Private uploads",
  "track_card1d": "Files are exchanged privately for each order.",
  "track_card2t": "Payment verification",
  "track_card2d": "Every payment is verified before work starts.",
  "track_card3t": "Live tracking",
  "track_card3d": "Follow progress, files and delivery in real time.",

  /* cart & checkout */
  "cart_title": "Your",
  "cart_titleAccent": "cart.",
  "cart_eyebrow": "Shopping cart",
  "cart_emptyTitle": "Your cart is empty",
  "cart_emptyNote": "Browse the store or services and add something you love.",
  "cart_browseProducts": "Shop products",
  "cart_browseServices": "Browse services",
  "cart_checkout": "Proceed to checkout",
  "cart_continue": "Continue shopping",
  "cart_subtotal": "Subtotal",
  "cart_discount": "Discount",
  "cart_total": "Total",
  "checkout_title": "Complete your",
  "checkout_titleAccent": "order.",
  "checkout_billing": "Billing details",
  "checkout_payment": "Payment method",
  "checkout_yourOrder": "Your order",
  "checkout_couponPlaceholder": "e.g. WELCOME10",
  "checkout_apply": "Apply",
  "checkout_pay": "Pay",
  "checkout_placeOrder": "Place order",
  "checkout_emptyTitle": "Nothing to check out",
  "checkout_emptyNote": "Your cart is empty.",
  "checkout_shopProducts": "Shop products",
  "checkout_exploreServices": "Explore services",

  /* payments & booking */
  "pay_title": "Payment",
  "pay_titleAccent": "details.",
  "pay_eyebrow": "Payments",
  "pay_subtitle":
    "Two ways to pay: the secure Online Payment hosted checkout (automatic verification) or a manual transfer with transaction-ID verification.",
  "pay_onlineTitle": "Online Payment",
  "pay_manualTitle": "Manual transfer",
  "book_notFound": "Service not found",
  "book_needTitle": "What you’ll need",
  "book_continueTitle": "Continue your booking",
  "book_step1": "Submit booking details",
  "book_step2": "Pay via Online Payment or manual transfer",
  "book_step3": "Track progress after verification",

  /* auth & dashboard */
  "auth_loginTitle": "Sign in to|continue",
  "auth_loginBtn": "Sign in",
  "auth_googleBtn": "Continue with Google",
  "auth_forgot": "Forgot password?",
  "auth_adminSignIn": "Admin sign in",
  "auth_noAccount": "Don't have an account?",
  "auth_createOne": "Create one",
  "auth_registerTitle": "Create your|account",
  "auth_registerBtn": "Create account",
  "auth_haveAccount": "Already have an account?",
  "auth_signInLink": "Sign in",
  "dash_overview": "Overview",
  "dash_myOrders": "My orders",
  "dash_downloads": "Downloads",
  "dash_profile": "Profile & security",
  "dash_track": "Track order",
  "dash_signOut": "Sign out",
  "dash_welcome": "Welcome back,",
  "dash_noOrders": "No active orders right now.",
  "dash_bookService": "Book a service",
  "dash_shopProducts": "Shop products",

  /* 404 & misc */
  "nf_title": "This page",
  "nf_titleAccent": "sank",
  "nf_note1": "Stir the water or shake the window,",
  "nf_note2": "or grab a digit and toss it back in.",
  "nf_backHome": "Back to home",
  "nf_explore": "Explore services",
  "misc_viewAll": "View all",
};
