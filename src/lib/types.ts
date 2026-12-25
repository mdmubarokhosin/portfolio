// ─── Data types for the entire site. Everything lives in Firebase Realtime DB ───

export type IconValue = string; // "bi-github" | "https://...png" | emoji

export interface SiteIdentity {
  name: string;
  initials: string;
  url: string;
  location: string;
  locationLink?: string;
  description: string;
  summary: string;
  avatarUrl: string;
  email?: string;
  phone?: string;
  resumeUrl?: string;
  availability?: string;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: IconValue;
  external?: boolean;
  enabled?: boolean;
}

export interface SocialItem {
  id: string;
  name: string;
  url: string;
  icon: IconValue;
  navbar?: boolean;
  enabled?: boolean;
}

export interface Skill {
  id: string;
  name: string;
  icon?: IconValue;
  image?: string;
  category?: string;
  order?: number;
}

export interface Experience {
  id: string;
  company: string;
  title: string;
  href?: string;
  badges?: string[];
  start: string;
  end?: string;
  description?: string;
  logoUrl?: string;
  order?: number;
}

export interface Education {
  id: string;
  school: string;
  degree: string;
  href?: string;
  logoUrl?: string;
  start: string;
  end?: string;
  order?: number;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  tags?: string[];
  link?: string;
  dates?: string;
  image?: string;
  video?: string;
  logo?: string;
  accent?: string;
  category?: string;
  featured?: boolean;
  order?: number;
}

export interface Testimonial {
  id: string;
  name: string;
  role?: string;
  quote: string;
  avatar?: string;
  order?: number;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  publishedAt: string;
  updatedAt?: string;
  image?: string;
  tags?: string[];
  status: "published" | "draft";
}

export interface BeamNode {
  id: string;
  label: string;
  icon?: IconValue;
  image?: string;
}

export interface BeamSectionConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  hubLabel: string;
  inputTitle: string;
  outputTitle: string;
  inputs: BeamNode[];
  outputs: BeamNode[];
  mode: "flow" | "routing";
  routingInterval?: number;
  /**
   * Free-layout node positions (percent of the canvas) — set from the admin
   * drag & drop editor. Keyed by node id; the hub uses the key "hub".
   * When present the beam renders as a positional canvas instead of columns.
   */
  positions?: Record<string, { x: number; y: number }>;
}

export interface HomeSections {
  hero: { enabled: boolean; badge?: string };
  stats: {
    enabled: boolean;
    items: { id: string; label: string; value: string; icon?: IconValue }[];
  };
  about: { enabled: boolean; title: string };
  beam: BeamSectionConfig;
  work: { enabled: boolean; title: string };
  education: { enabled: boolean; title: string };
  skills: { enabled: boolean; title: string };
  projects: { enabled: boolean; title: string; showAll?: boolean };
  servicesPreview: { enabled: boolean; title: string };
  productsPreview: { enabled: boolean; title: string };
  testimonials: { enabled: boolean; title: string };
  cta: { enabled: boolean; title: string; subtitle: string; buttonLabel: string; buttonHref: string };
}

export interface AboutPage {
  enabled: boolean;
  title: string;
  subtitle: string;
  story: string;
  image?: string;
  values: { id: string; title: string; description: string; icon?: IconValue }[];
}

export interface ContactPage {
  title: string;
  subtitle: string;
  email?: string;
  phone?: string;
  location?: string;
  socials?: boolean;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string;
  longDescription?: string;
  price: number;
  salePrice?: number | null;
  images?: string[];
  category?: string;
  tags?: string[];
  stock: "in" | "out";
  featured?: boolean;
  status: "active" | "draft";
  fileName?: string;
  fileUrl?: string;
  createdAt?: number;
  salesCount?: number;
  viewCount?: number;
}

export interface Service {
  id: string;
  title: string;
  slug: string;
  description: string;
  longDescription?: string;
  price: number;
  salePrice?: number | null;
  priceUnit?: string; // "project", "month", "hour"
  features?: string[];
  previewEnabled?: boolean;
  previewLabel?: string;
  previewUrl?: string;
  image?: string;
  category?: string;
  deliveryDays?: number;
  status: "active" | "draft";
  createdAt?: number;
  orderCount?: number;
}

export interface CartLine {
  productId: string;
  type: "product" | "service";
  title: string;
  slug: string;
  price: number;
  qty: number;
  image?: string;
}

export interface OrderItem {
  id: string;
  type: "product" | "service";
  title: string;
  slug?: string;
  price: number;
  qty: number;
  image?: string;
  /** Digital deliverable snapshot — copied from the product at purchase time. */
  fileName?: string;
  fileUrl?: string;
}

export type OrderStatus =
  | "pending"
  | "on-hold"
  | "processing"
  | "completed"
  | "cancelled"
  | "refunded";

export interface Order {
  id: string;
  orderNumber?: string;
  userId: string;
  userEmail: string;
  userName: string;
  phone?: string;
  address?: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  currency: string;
  couponCode?: string;
  status: OrderStatus;
  payment: {
    method: string; // "online-payment" | "manual"
    gateway?: string;
    ppId?: string;
    checkoutUrl?: string;
    transactionId?: string;
    sender?: string;
    status?: "unpaid" | "completed" | "failed" | "pending";
    paidAt?: number;
    channelLabel?: string; // manual channel name, e.g. "bKash"
    verifiedAt?: number;
    submittedAt?: number;
    gatewaySnapshot?: Record<string, unknown>;
  };
  createdAt: number;
  updatedAt?: number;
  flow?: OrderFlow;
}

export interface Coupon {
  id: string;
  code: string;
  type: "percent" | "fixed";
  amount: number;
  minOrder?: number;
  usageLimit?: number;
  usedCount?: number;
  expiresAt?: string;
  active: boolean;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  photoURL?: string;
  address?: string;
  city?: string;
  country?: string;
  createdAt?: number;
  role?: string;
}

export interface AdminRecord {
  uid: string;
  name: string;
  email: string;
  role: "default" | "admin";
  createdAt: number;
  createdBy?: string;
}

export interface Message {
  id: string;
  name: string;
  email: string;
  subject?: string;
  message: string;
  read?: boolean;
  createdAt: number;
}

export interface Review {
  id: string;
  targetType: "product" | "service";
  targetId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  approved?: boolean;
  createdAt: number;
}

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  path: string;
  provider: "github";
  size?: number;
  createdAt: number;
}

export interface GithubCredential {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  basePath: string;
  customDomain?: string; // e.g. cdn.example.com (jsDelivr compatible)
}

export interface OnlinePaymentCredential {
  baseUrl: string;
  apiKey: string;
  webhookSecret: string;
  active: boolean;
  label: string;
}

export interface Credentials {
  github?: GithubCredential;
  onlinepayment?: OnlinePaymentCredential;
}

export interface StoreSettings {
  storeName: string;
  currency: string;
  currencySymbol: string;
  taxRate?: number;
  enableCoupons?: boolean;
  enableReviews?: boolean;
  paymentMethods?: { id: string; label: string; enabled: boolean; note?: string }[];
  orderPrefix?: string;
}

export interface ThemeSettings {
  defaultTheme?: "light" | "dark" | "system";
  accent?: string;
}

/* ─── mojahidx-style platform features (all admin-editable) ─── */

export interface Announcement {
  enabled: boolean;
  emoji: string;
  message: string; // e.g. "Campaign is live 🎁 Winter Offer"
  priceLabel?: string; // e.g. "৳698"
  href?: string;
  countdownEndsAt?: string; // ISO date or "" — renders a live countdown when set
  countdownPrefix?: string; // e.g. "Offer ends in"
}

export interface SponsorStrip {
  id: string;
  name: string;
  icon?: IconValue;
  image?: string;
  href?: string;
  note?: string;
  order?: number;
  enabled?: boolean;
}

export interface CampaignBanner {
  enabled: boolean;
  theme: "red" | "gold";
  emoji: string;
  /** Small tracked badge above the title (e.g. "LIMITED TIME", "WINTER SALE"). */
  badgeLabel?: string;
  title: string; // "The Winter offer is here."
  subtitle: string; // "Publish … from ৳698."
  ctaLabel?: string;
  ctaHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  image?: string;
  drip?: boolean;
  /** Optional live countdown — any season, any date, fully admin-controlled. */
  countdownEndsAt?: string; // ISO date or ""
  countdownPrefix?: string; // e.g. "Offer ends in"
}

export interface ReviewCard {
  id: string;
  service: string; // headline e.g. "Web Development"
  channel?: string; // e.g. WhatsApp
  quote: string;
  image?: string;
  order?: number;
}

export interface AffiliateCard {
  id: string;
  name: string;
  description?: string;
  icon?: IconValue;
  image?: string;
  href?: string;
  note?: string;
  order?: number;
  enabled?: boolean;
}

export interface ManualChannel {
  id: string;
  name: string; // bKash / Nagad / Rocket / Bank / UPI
  number: string;
  qr?: string;
  logo?: string; // payment method logo image (admin-managed)
  instructions?: string;
  enabled?: boolean;
}

export interface PaymentManualSettings {
  enabled: boolean;
  paused?: boolean;
  channels: ManualChannel[];
  instructions?: string;
  pausedNote?: string;
}

export interface PaymentLogo {
  id: string;
  name: string;
  image: string; // logo URL or data URI
  enabled?: boolean;
}

export interface PaymentSettings {
  onlineEnabled: boolean;
  onlineNote?: string;
  manual: PaymentManualSettings;
  /** Accepted-method logo strip (footer + checkout). Fully admin-managed. */
  logos?: PaymentLogo[];
}

export interface PayMeSettings {
  enabled: boolean;
  title: string;
  description: string;
  methodsLabel: string[];
  qr?: string;
  detailsHref?: string;
}

export interface GuideStep {
  id: string;
  title: string;
  description: string;
}

export interface LegalDoc {
  id: string; // about | contact | terms | privacy | refund | delivery
  label: string;
  title: string;
  body: string; // markdown-lite
}

export interface ContactHubSettings {
  eyebrow: string;
  title: string;
  subtitle: string;
  infoTiles: { id: string; label: string; value: string; note?: string }[];
  emailButton?: string;
}

export interface StudioSettings {
  enabled: boolean;
  headline: string;
  subline: string;
}

/**
 * A-to-Z UI copy — every label, heading, subtitle and button text of the
 * public site. Stored in RTDB at `settings/copy` as a flat key→string map.
 * The admin panel exposes every key under Site Content → "UI Texts A→Z".
 * Empty value = keep the default.
 */
export type SiteCopy = Record<string, string>;

/** Groups used by the admin editor (order = display order). */
export const COPY_GROUPS: { group: string; keys: { key: string; label: string }[] }[] = [
  {
    group: "Header & navigation",
    keys: [
      { key: "header_brand", label: "Brand label (empty = first name)" },
      { key: "header_login", label: "Log in" },
      { key: "header_getStarted", label: "Get started button" },
      { key: "header_dashboard", label: "Dashboard link" },
      { key: "header_signOut", label: "Sign out (title)" },
      { key: "header_cart", label: "Cart (aria)" },
      { key: "header_adminPanel", label: "Admin Panel link" },
    ],
  },
  {
    group: "Footer",
    keys: [
      { key: "footer_colServices", label: "Column 1 title" },
      { key: "footer_colPlatform", label: "Column 2 title" },
      { key: "footer_colLegal", label: "Column 3 title" },
      { key: "footer_contactUs", label: "Contact us line" },
      { key: "footer_allServices", label: "All services link" },
      { key: "footer_sponsorLink", label: "Sponsor link" },
      { key: "footer_payBadges", label: "Payment badges (comma separated)" },
      { key: "footer_platform_track", label: "Platform: track order" },
      { key: "footer_platform_guide", label: "Platform: how it works" },
      { key: "footer_platform_studio", label: "Platform: listing studio" },
      { key: "footer_platform_dashboard", label: "Platform: dashboard" },
      { key: "footer_platform_register", label: "Platform: create account" },
      { key: "footer_platform_login", label: "Platform: sign in" },
      { key: "footer_credits", label: "Credits line" },
    ],
  },
  {
    group: "Home extras",
    keys: [
      { key: "home_sponsoredBy", label: "Sponsored by eyebrow" },
      { key: "home_mostPopular", label: "Most popular badge" },
      { key: "home_limitedOffer", label: "Limited offer badge" },
      { key: "home_bookService", label: "Book this service button" },
      { key: "home_allServicesTab", label: "All services tab" },
      { key: "home_moreFrom", label: "More from (title)" },
      { key: "home_moreFromAccent", label: "More from (accent)" },
      { key: "home_trust1", label: "Trust item 1" },
      { key: "home_trust2", label: "Trust item 2" },
      { key: "home_trust3", label: "Trust item 3" },
      { key: "home_storeTitle", label: "Store block title" },
      { key: "home_storeTitleAccent", label: "Store block title accent" },
      { key: "home_openStore", label: "Open the store button" },
    ],
  },
  {
    group: "Catalog pages",
    keys: [
      { key: "product_eyebrow", label: "Products eyebrow" },
      { key: "product_title", label: "Products title" },
      { key: "product_titleAccent", label: "Products title accent" },
      { key: "product_subtitle", label: "Products subtitle" },
      { key: "product_search", label: "Search placeholder" },
      { key: "product_viewDetails", label: "View details button" },
      { key: "product_addToCart", label: "Add to cart (aria)" },
      { key: "product_empty", label: "No products message" },
      { key: "service_eyebrow", label: "Services eyebrow" },
      { key: "service_title", label: "Services title" },
      { key: "service_titleAccent", label: "Services title accent" },
      { key: "service_subtitle", label: "Services subtitle" },
      { key: "service_search", label: "Search placeholder" },
      { key: "service_book", label: "Book now button" },
      { key: "service_empty", label: "No services message" },
    ],
  },
  {
    group: "Blog & Projects",
    keys: [
      { key: "blog_title", label: "Blog title" },
      { key: "blog_subtitle", label: "Blog subtitle" },
      { key: "blog_empty", label: "Blog empty message" },
      { key: "blog_loading", label: "Blog loading text" },
      { key: "projects_title", label: "Projects title" },
      { key: "projects_subtitle", label: "Projects subtitle" },
      { key: "projects_empty", label: "Projects empty message" },
      { key: "projects_allTab", label: "All projects tab" },
    ],
  },
  {
    group: "Guide & Track",
    keys: [
      { key: "guide_title", label: "Guide title" },
      { key: "guide_subtitle", label: "Guide subtitle" },
      { key: "track_eyebrow", label: "Track eyebrow" },
      { key: "track_title", label: "Track title" },
      { key: "track_titleAccent", label: "Track title accent" },
      { key: "track_signinNote", label: "Sign-in note" },
      { key: "track_signinBtn", label: "Sign in button" },
      { key: "track_createBtn", label: "Create account button" },
      { key: "track_card1t", label: "Card 1 title" },
      { key: "track_card1d", label: "Card 1 text" },
      { key: "track_card2t", label: "Card 2 title" },
      { key: "track_card2d", label: "Card 2 text" },
      { key: "track_card3t", label: "Card 3 title" },
      { key: "track_card3d", label: "Card 3 text" },
    ],
  },
  {
    group: "Store flow (cart & checkout)",
    keys: [
      { key: "cart_eyebrow", label: "Cart eyebrow" },
      { key: "cart_title", label: "Cart title" },
      { key: "cart_titleAccent", label: "Cart title accent" },
      { key: "cart_emptyTitle", label: "Empty cart title" },
      { key: "cart_emptyNote", label: "Empty cart note" },
      { key: "cart_browseProducts", label: "Browse products button" },
      { key: "cart_browseServices", label: "Browse services button" },
      { key: "cart_checkout", label: "Checkout button" },
      { key: "cart_continue", label: "Continue shopping" },
      { key: "cart_subtotal", label: "Subtotal label" },
      { key: "cart_discount", label: "Discount label" },
      { key: "cart_total", label: "Total label" },
      { key: "checkout_title", label: "Checkout title" },
      { key: "checkout_titleAccent", label: "Checkout title accent" },
      { key: "checkout_billing", label: "Billing details" },
      { key: "checkout_payment", label: "Payment method" },
      { key: "checkout_yourOrder", label: "Your order" },
      { key: "checkout_couponPlaceholder", label: "Coupon placeholder" },
      { key: "checkout_apply", label: "Apply button" },
      { key: "checkout_pay", label: "Pay button" },
      { key: "checkout_placeOrder", label: "Place order button" },
      { key: "checkout_emptyTitle", label: "Empty title" },
      { key: "checkout_emptyNote", label: "Empty note" },
      { key: "checkout_shopProducts", label: "Shop products button" },
      { key: "checkout_exploreServices", label: "Explore services button" },
    ],
  },
  {
    group: "Payments & booking",
    keys: [
      { key: "pay_eyebrow", label: "Pay page eyebrow" },
      { key: "pay_title", label: "Pay page title" },
      { key: "pay_subtitle", label: "Pay page subtitle" },
      { key: "pay_titleAccent", label: "Pay page accent" },
      { key: "pay_onlineTitle", label: "Online payment heading" },
      { key: "pay_manualTitle", label: "Manual transfer heading" },
      { key: "book_notFound", label: "Service not found title" },
      { key: "book_needTitle", label: "What you'll need" },
      { key: "book_continueTitle", label: "Continue booking" },
      { key: "book_step1", label: "Step 1 label" },
      { key: "book_step2", label: "Step 2 label" },
      { key: "book_step3", label: "Step 3 label" },
    ],
  },
  {
    group: "Auth & account",
    keys: [
      { key: "auth_loginTitle", label: "Login title (| = line break)" },
      { key: "auth_loginBtn", label: "Sign in button" },
      { key: "auth_googleBtn", label: "Google button" },
      { key: "auth_forgot", label: "Forgot password" },
      { key: "auth_adminSignIn", label: "Admin sign in link" },
      { key: "auth_noAccount", label: "No account line" },
      { key: "auth_createOne", label: "Create one link" },
      { key: "auth_registerTitle", label: "Register title (| = line break)" },
      { key: "auth_registerBtn", label: "Register button" },
      { key: "auth_haveAccount", label: "Have account line" },
      { key: "auth_signInLink", label: "Sign in link" },
      { key: "dash_overview", label: "Sidebar: overview" },
      { key: "dash_myOrders", label: "Sidebar: my orders" },
      { key: "dash_profile", label: "Sidebar: profile" },
      { key: "dash_track", label: "Sidebar: track order" },
      { key: "dash_signOut", label: "Sign out button" },
      { key: "dash_welcome", label: "Welcome prefix" },
      { key: "dash_noOrders", label: "No active orders note" },
      { key: "dash_bookService", label: "Book a service button" },
      { key: "dash_shopProducts", label: "Shop products button" },
    ],
  },
  {
    group: "404 & misc",
    keys: [
      { key: "nf_title", label: "404 title" },
      { key: "nf_titleAccent", label: "404 accent" },
      { key: "nf_note1", label: "404 note line 1" },
      { key: "nf_note2", label: "404 note line 2" },
      { key: "nf_backHome", label: "Back home button" },
      { key: "nf_explore", label: "Explore services button" },
      { key: "misc_viewAll", label: "View all link" },
    ],
  },
];

export interface SponsorApplication {
  id: string;
  brand: string;
  name: string;
  email: string;
  planId: string;
  planName: string;
  months: number;
  amount: number;
  logo?: string;
  website?: string;
  message?: string;
  status: "pending" | "paid" | "approved" | "rejected";
  paymentStatus: "unpaid" | "verifying" | "paid" | "failed";
  paymentMethod?: string;
  transactionId?: string;
  paymentRef?: string;
  reviewNote?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface SponsorPlan {
  id: string;
  name: string;
  months: number;
  price: number;
  note?: string;
  enabled?: boolean;
  order?: number;
}

export interface OrderEvent {
  id?: string;
  status: string;
  note?: string;
  at: number;
  by?: string; // "customer" | "admin" | "system"
}

export interface OrderFile {
  id: string;
  name: string;
  url: string;
  size?: number;
  kind: "upload" | "delivery" | "request";
  note?: string;
  at: number;
  by?: string;
}

/* Order extended with mojahidx-style flow fields */
export interface OrderFlow {
  progress?: number; // 0..100
  progressNote?: string;
  events?: Record<string, OrderEvent>;
  files?: Record<string, OrderFile>;
  fileRequests?: Record<string, { id: string; label: string; note?: string; createdAt: number }>;
  channelLabel?: string; // manual channel used, e.g. "bKash"
}

export interface SiteData {
  identity: SiteIdentity;
  navbar: NavItem[];
  socials: SocialItem[];
  skills: Skill[];
  experiences: Experience[];
  education: Education[];
  projects: Project[];
  testimonials: Testimonial[];
  home: HomeSections;
  about: AboutPage;
  contact: ContactPage;
  theme?: ThemeSettings;
}

/* ─── "More from the studio" — admin-managed showcase cards ────────────────── */

export interface StudioSection {
  id: string;
  title: string; // e.g. "Maison"
  category?: string; // e.g. "Ecommerce"
  description?: string; // one-liner shown on the card
  /** Long-form brief / concept note shown in the detail view (markdown). */
  details?: string;
  href?: string; // optional live link
  image?: string; // cover image URL (media library)
  icon?: IconValue; // bootstrap icon fallback
  enabled?: boolean;
  order?: number;
}

/* ─── Home-section presentation styles (admin selectable) ──────────────────── */

export interface SectionStyles {
  /** Home "Services built for results" card layout: lens slider | marquee scroll. */
  servicesStyle: "slider" | "marquee";
  /** Seasonal pine-tree + snow edge above the footer — OFF by default. */
  footerTrees?: boolean;
}
