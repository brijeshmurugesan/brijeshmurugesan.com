/** Editable copy. Project descriptions are intentionally left as placeholders. */

export const nav = [
  { href: "#home", label: "Home" },
  { href: "#projects", label: "Projects" },
  { href: "#research", label: "Research" },
  { href: "#experience", label: "Experience" },
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
];

export const hero = {
  first: "Brijesh",
  last: "Murugesan",
  intro:
    "I'm interested in AI, engineering, research, and building technology.",
};

export type ProjectArt =
  | "planet"
  | "station"
  | "robot"
  | "scanner"
  | "radar"
  | "trophy"
  | "capitol";

export const projects: {
  title: string;
  kind: string;
  art: ProjectArt;
  blurb: string;
}[] = [
  { title: "Drainage AI", kind: "AI project", art: "planet", blurb: "" },
  { title: "Click Circuit", kind: "Engineering project", art: "station", blurb: "" },
  { title: "AI Desktop Companion", kind: "AI project", art: "robot", blurb: "" },
  { title: "Johns Hopkins Medical Imaging AI Research", kind: "Research", art: "scanner", blurb: "" },
  { title: "NC State SAR and Remote Sensing Research", kind: "Research", art: "radar", blurb: "" },
];

export const about = {
  paragraphs: [
    "Incoming freshman at NC State University through Spring Connect, currently finishing my AA at Central Piedmont Community College.",
    "Based in Concord, North Carolina.",
  ],
  linkedin: "https://www.linkedin.com/in/brijesh-murugesan-485191355",
  github: "https://github.com/brijeshm2026-hash",
  scholar: "https://scholar.google.com/citations?user=VaCoVzYAAAAJ&hl=en",
};
