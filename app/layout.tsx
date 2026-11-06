import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Patrick_Hand, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

const figtree = Patrick_Hand({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hand",
  display: "swap",
});

const plex = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Brijesh Murugesan | Portfolio", template: "%s | Brijesh Murugesan" },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: "Brijesh Murugesan | Portfolio",
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: { card: "summary", title: "Brijesh Murugesan | Portfolio", description: SITE_DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#efe8d2" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${figtree.variable} ${plex.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
