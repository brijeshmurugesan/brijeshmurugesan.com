import World from "@/components/World";
import { about, projects } from "@/lib/content";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

const ID = {
  person: `${SITE_URL}/#person`,
  website: `${SITE_URL}/#website`,
  page: `${SITE_URL}/#webpage`,
};

const person = {
  "@type": "Person",
  "@id": ID.person,
  name: SITE_NAME,
  url: SITE_URL,
  image: `${SITE_URL}/about-brijesh.jpg`,
  description: SITE_DESCRIPTION,
  jobTitle: "Student researcher and software engineer",
  homeLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: "Concord", addressRegion: "NC", addressCountry: "US" } },
  birthPlace: { "@type": "Place", name: "Coimbatore, Tamil Nadu, India" },
  knowsAbout: ["Medical imaging AI", "Computer vision", "Satellite imagery", "Synthetic aperture radar", "Geospatial analysis", "Investment research"],
  sameAs: [about.linkedin, about.github, about.scholar],
  alumniOf: [{ "@type": "CollegeOrUniversity", name: "Central Piedmont Community College" }],
  affiliation: [
    { "@type": "CollegeOrUniversity", name: "North Carolina State University" },
    { "@type": "CollegeOrUniversity", name: "Central Piedmont Community College" },
    { "@type": "CollegeOrUniversity", name: "The Johns Hopkins University" },
  ],
};

const website = {
  "@type": "WebSite",
  "@id": ID.website,
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: "en",
  publisher: { "@id": ID.person },
};

const profilePage = {
  "@type": "ProfilePage",
  "@id": ID.page,
  url: SITE_URL,
  name: SITE_TITLE,
  description: SITE_DESCRIPTION,
  inLanguage: "en",
  isPartOf: { "@id": ID.website },
  mainEntity: { "@id": ID.person },
  primaryImageOfPage: { "@type": "ImageObject", url: `${SITE_URL}/opengraph-image` },
};

const papers = [
  {
    "@type": "ScholarlyArticle",
    headline: "Decision-Focused Observation Scheduling for Satellite Conjunction Assessment",
    author: { "@id": ID.person },
    datePublished: "2026",
    isPartOf: { "@type": "Periodical", name: "SSRN" },
    identifier: "SSRN 7297478",
  },
  {
    "@type": "ScholarlyArticle",
    headline: "The Taxpayer Seat: Nonresident Enrollment Caps, Public Access, and the Fiscal Tradeoff at State Flagship Universities",
    author: [{ "@id": ID.person }, { "@type": "Person", name: "S. Samavedam" }],
    datePublished: "2026",
  },
];

// "<" is escaped so the JSON can never close the script tag.
const jsonLd = JSON.stringify({ "@context": "https://schema.org", "@graph": [person, website, profilePage, ...papers] }).replace(/</g, "\\u003c");

export default function Home() {
  return (
    <>
      {/* Text version of the map for screen readers and keyboard users, reachable with a skip link.
          Every line mirrors content a visitor can open on the map (Work, India, DECA, About me). */}
      <a
        href="#text-version"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:border-[2.5px] focus:border-ink focus:bg-[#f6c94a] focus:px-4 focus:py-2 focus:text-lg focus:font-bold focus:text-ink"
      >
        Skip to a text version of this portfolio
      </a>
      <World />
      <main id="text-version" aria-label="Text version of the portfolio" className="sr-only">
        <h2>About Brijesh Murugesan</h2>
        <p>Based in Concord, North Carolina.</p>
        <p>
          Brijesh Murugesan is a student researcher and builder who loves creating technical projects, especially in geospatial
          tech, and does research because they like doing research. Born in Coimbatore, Tamil Nadu, India, and raised across the United States. Hobbies: basketball and
          volleyball.
        </p>
        <h2>Education</h2>
        <ul>
          <li>North Carolina State University: incoming freshman through the Spring Connect program.</li>
          <li>Central Piedmont Community College: finishing an Associate in Arts (AA).</li>
        </ul>
        <h2>Projects</h2>
        <ul>
          {projects.map((p) => (
            <li key={p.title}>{p.title} ({p.kind})</li>
          ))}
        </ul>
        <h2>Experience</h2>
        <ul>
          <li>Software Engineer, SeaFlux Technologies (remote): AI-powered software, including medical imaging tools and computer vision applications.</li>
          <li>Undergraduate Researcher, The Johns Hopkins University (remote): AI for medical imaging, focused on CT analysis and medical image segmentation.</li>
          <li>Investment Analyst Intern, Greenridge Capital Partners (remote): finding and evaluating private companies as acquisition targets, industry research and investment theses.</li>
          <li>Research Assistant, North Carolina State University: satellite imagery and synthetic aperture radar (SAR) analysis, focused on change detection.</li>
          <li>SGA Central Campus Senator, Central Piedmont Community College: representing students and planning campus events.</li>
          <li>Sandwich Artist, Subway.</li>
        </ul>
        <h2>Research</h2>
        <ul>
          <li>Decision-Focused Observation Scheduling for Satellite Conjunction Assessment (B. Murugesan, SSRN 7297478, 2026)</li>
          <li>The Taxpayer Seat: Nonresident Enrollment Caps, Public Access, and the Fiscal Tradeoff at State Flagship Universities (B. Murugesan and S. Samavedam, 2026)</li>
        </ul>
        <h2>DECA</h2>
        <p>
          2nd place in Finance Operations Research at the North Carolina DECA Career Development Conference, top 10 on the
          entrepreneurship recognition test, and qualified for the International Career Development Conference.
        </p>
        <h2>Links</h2>
        <ul>
          <li><a href={about.linkedin}>Brijesh Murugesan on LinkedIn</a></li>
          <li><a href={about.github}>Brijesh Murugesan on GitHub</a></li>
          <li><a href={about.scholar}>Brijesh Murugesan on Google Scholar</a></li>
          <li><a href="/Brijesh_Murugesan_Resume.pdf">Brijesh Murugesan resume (PDF)</a></li>
        </ul>
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
    </>
  );
}
