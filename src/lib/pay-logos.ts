/**
 * Payment method logo defaults — crisp inline-SVG brand tiles encoded as
 * data URIs (zero external requests, no CDN). The admin panel can replace
 * any of these with real uploaded logos (Settings → Payments → Method logos).
 */

function svgUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}`;
}

function tile(bg: string, label: string, fg = "#ffffff", italic = false): string {
  return svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="48" viewBox="0 0 120 48">` +
      `<rect x="1" y="1" width="118" height="46" rx="10" fill="${bg}" stroke="rgba(255,255,255,.35)"/>` +
      `<text x="60" y="30" font-family="Arial, Helvetica, sans-serif" font-size="${label.length > 7 ? 15 : 18}" font-weight="800" ${
        italic ? 'font-style="italic"' : ""
      } letter-spacing="1" fill="${fg}" text-anchor="middle">${label}</text>` +
      `</svg>`
  );
}

/** VISA-style wordmark, Mastercard twin circles, and the local MFS tiles. */
export const PAY_LOGO_DEFAULTS = {
  bkash: tile("#E2136E", "bKash"),
  nagad: tile("#F6921E", "Nagad"),
  rocket: tile("#8C3494", "Rocket"),
  upay: tile("#00A99D", "Upay"),
  visa: tile("#1A1F71", "VISA", "#ffffff", true),
  mastercard: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="48" viewBox="0 0 120 48">` +
      `<rect x="1" y="1" width="118" height="46" rx="10" fill="#16161d" stroke="rgba(255,255,255,.2)"/>` +
      `<circle cx="48" cy="24" r="12" fill="#EB001B"/><circle cx="64" cy="24" r="12" fill="#F79E1B" fill-opacity=".92"/>` +
      `<path d="M56 14a12 12 0 0 1 0 20 12 12 0 0 1 0-20z" fill="#FF5F00"/>` +
      `</svg>`
  ),
  amex: tile("#2E77BC", "AMEX", "#ffffff"),
  bank: tile("#243B53", "Bank", "#d7e6f4"),
  card: svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="48" viewBox="0 0 120 48">` +
      `<rect x="1" y="1" width="118" height="46" rx="10" fill="#0f172a" stroke="rgba(255,255,255,.2)"/>` +
      `<rect x="16" y="14" width="26" height="18" rx="3" fill="none" stroke="#7dd3fc" stroke-width="2"/>` +
      `<rect x="16" y="20" width="26" height="5" fill="#7dd3fc" opacity=".7"/>` +
      `<rect x="50" y="14" width="54" height="4" rx="2" fill="#475569"/><rect x="50" y="22" width="40" height="4" rx="2" fill="#475569"/>` +
      `<rect x="50" y="30" width="30" height="4" rx="2" fill="#334155"/>` +
      `</svg>`
  ),
};
