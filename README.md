# brijeshmurugesan.com

An interactive, map-style personal site. A small character walks around a hand-drawn map to reach each place.

- **Walk:** W A S D or the arrow keys. Press `0` to make the character follow the mouse. `E` opens the place you are standing next to.
- **Get around fast:** numbered topics (top right) show directions on click and teleport on double-click. There is also a minimap, a full Map, and zoom controls.
- **Language:** the globe button switches the whole site between 10 languages. It always starts in English.
- **Idle:** the character falls asleep after 30 seconds without input.

Place content is intentionally blank for now; the panels are placeholders.

## Develop

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm run lint         # ESLint (next/core-web-vitals + TypeScript rules)
npm run typecheck    # tsc --noEmit
npm run build && npm start
npm run audit:site   # SEO, crawlability, structured data, headers, links, plus a desktop + mobile browser smoke test
node scripts/audit.mjs https://brijeshmurugesan.com   # audit the live site
```

The browser part of the audit needs Playwright (`npm i -D playwright`); without it that step is skipped.

SEO setup: metadata, canonical URL, Open Graph / Twitter large-card image (`app/opengraph-image.tsx`), JSON-LD graph
(`Person`, `WebSite`, `ProfilePage`, `ScholarlyArticle`) in `app/page.tsx`, `robots.txt`, `sitemap.xml`, web manifest,
and a server-rendered text version of the whole portfolio so crawlers and screen readers see the content.

Built with Next.js (App Router), React, TypeScript and Tailwind CSS v4. No sign-in, no backend.
