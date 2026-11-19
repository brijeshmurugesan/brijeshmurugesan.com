import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// The site is a single interactive page; the panels are states of "/", not separate URLs.
// The resume and DECA report are real, crawlable documents, so they are listed too.
const LAST_UPDATED = new Date("2026-11-19");

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, lastModified: LAST_UPDATED, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/Brijesh_Murugesan_Resume.pdf`, lastModified: LAST_UPDATED, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/deca/finance-operations-research-report.pdf`, lastModified: LAST_UPDATED, changeFrequency: "yearly", priority: 0.4 },
  ];
}
