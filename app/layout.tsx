import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Patrick_Hand, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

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
  title: "Brijesh Murugesan",
  description: "Brijesh Murugesan: an interactive map of who I am and what I do.",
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
