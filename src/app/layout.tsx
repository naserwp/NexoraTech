import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = "https://nexora-tech-ebon.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "NexoraTech | Practical Technology for Real Businesses",
    template: "%s | NexoraTech",
  },
  description:
    "Naser Hossain's technology and innovation hub for practical digital products, AI automation, business systems, and new ideas.",
  applicationName: "NexoraTech",
  authors: [{ name: "Naser Hossain" }],
  creator: "Naser Hossain",
  keywords: [
    "NexoraTech",
    "Naser Hossain",
    "AI automation",
    "digital products",
    "business systems",
    "technology Bangladesh",
  ],
  alternates: { canonical: "/", types: { "application/rss+xml": [{ url: "/feed/articles.xml", title: "NexoraTech Articles" }, { url: "/feed/briefings.xml", title: "NexoraTech Briefings" }] } },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "NexoraTech",
    title: "NexoraTech | Practical Technology for Real Businesses",
    description:
      "Technology platforms, AI automations, business systems, and experimental ideas built and managed by Naser Hossain.",
  },
  twitter: {
    card: "summary",
    title: "NexoraTech | Practical Technology for Real Businesses",
    description:
      "Technology platforms, AI automations, business systems, and experimental ideas built and managed by Naser Hossain.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#080B17",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${spaceGrotesk.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
