import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Providers from "@/components/providers";
import "./globals.css";

/* Self-hosted fonts (no build-time network dependency) */
const body = localFont({
  src: "../fonts/DMSans-var.woff2",
  variable: "--font-body",
  weight: "400 700",
  display: "swap",
});

const heading = localFont({
  src: "../fonts/BricolageGrotesque-var.woff2",
  variable: "--font-heading",
  weight: "500 800",
  display: "swap",
});

const serif = localFont({
  src: "../fonts/InstrumentSerif-400.woff2",
  variable: "--font-serif",
  weight: "400",
  display: "swap",
});

const hand = localFont({
  src: "../fonts/Caveat-var.woff2",
  variable: "--font-hand",
  weight: "500 600",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://md-mubarok-hossain.web.app"),
  title: {
    default: "Md Mubarok Hossain — Developer, Digital Products & Services",
    template: "%s | Md Mubarok Hossain",
  },
  description:
    "Portfolio, digital product marketplace and service studio of Md Mubarok Hossain — full-stack developer. Secure Online Payment checkout, live order tracking, user dashboards and a complete admin panel.",
  openGraph: {
    title: "Md Mubarok Hossain",
    description:
      "Multi-page portfolio + marketplace + service studio. Built with Next.js & Firebase.",
    url: "https://md-mubarok-hossain.web.app",
    siteName: "Md Mubarok Hossain",
    locale: "en_US",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0a0b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="stylesheet" href="/vendor/bootstrap-icons/bootstrap-icons.css" />
      </head>
      <body
        className={`${body.variable} ${heading.variable} ${serif.variable} ${hand.variable} page-glow min-h-dvh bg-background font-sans antialiased relative`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
