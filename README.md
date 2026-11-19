# brijeshmurugesan.com

An interactive, map-style personal site. A small character walks around a hand-drawn map to reach each place.

- **Walk:** W A S D or the arrow keys. Press `0` to make the character follow the mouse. `E` opens the place you are standing next to.
- **Get around fast:** numbered topics (top bar) show directions on click and teleport on double-click. There is also a minimap, a full Map, zoom buttons, and mouse-wheel / trackpad-pinch zoom.
- **On a phone:** drag the on-screen stick to walk, tap **Open** at a place, pinch with two fingers to zoom. The Map lists every place as a big button, panels go full screen with a Close button, photos swipe left and right, and the layout respects notches and the home indicator in portrait and landscape.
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
npm run audit:site   # SEO, crawlability, structured data, headers, links, a desktop + mobile smoke test, then the phone matrix
npm run audit:phone  # just the phone matrix: 6 devices (320px to iPad, portrait + landscape) driven with real multi-touch
node scripts/audit.mjs https://brijeshmurugesan.com   # audit the live site
```

The browser parts of the audit need Playwright (`npm i -D playwright`); without it they are skipped.
The phone matrix checks that nothing shifts or clips, controls never overlap or hide the character, tap targets are at least 40 px,
the joystick, pinch zoom, language list, panels, photo swipe and map list all work, and that it stays smooth under a 4x CPU slowdown.

SEO setup: metadata, canonical URL, Open Graph / Twitter large-card image (`app/opengraph-image.tsx`), JSON-LD graph
(`Person`, `WebSite`, `ProfilePage`, `ScholarlyArticle`) in `app/page.tsx`, `robots.txt`, `sitemap.xml`, web manifest,
and a server-rendered text version of the whole portfolio so crawlers and screen readers see the content.

Built with Next.js (App Router), React, TypeScript and Tailwind CSS v4. No sign-in, no backend.
