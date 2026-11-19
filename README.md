# brijeshmurugesan.com

An interactive, map-style personal site. A small character walks around a hand-drawn map to reach each place.

- **Walk:** W A S D or the arrow keys (hold **Shift** to walk instead of run). Press `0` to make the character follow the mouse. `E` opens the place you are standing next to.
- **Get around fast:** numbered topics (top bar) show directions on click and teleport on double-click. There is also a minimap, a full Map, zoom buttons, and mouse-wheel / trackpad-pinch zoom.
- **On a phone:** drag the on-screen stick to walk (a light push walks, a full push runs), tap **Open** at a place, pinch with two fingers to zoom. The Map lists every place as a big button, panels go full screen with a Close button, photos swipe left and right, and the layout respects notches and the home indicator in portrait and landscape.
- **Language:** the globe button switches the whole site between 10 languages. It always starts in English.
- **Idle:** the character breathes, glances around, does a big yawn and stretch after about six seconds, and falls asleep after ten.

Place content is intentionally blank for now; the panels are placeholders.

## Develop

```bash
npm install
npm run dev
```

## The character

The stick man is a small procedural rig (`lib/rig.ts`, drawn by `components/Stickman.tsx`) instead of a few hand-keyframed views:

- a 3D skeleton projected to the screen, so it can face any direction and turns smoothly (the face turns with the head)
- the gait is a function of speed: a start is a few quick steps, a sprint is long strides with a flight phase, and everything in between blends
- two-bone IK keeps planted feet planted; pelvis bob, arm swing, elbow bend, lean into acceleration and back on braking all follow the motion
- breathing, glances, catching your breath after a run, a yawn and stretch before bedtime; dust where the feet land
- the teleport hop, waking up and the bed use the original hand-keyframed stick man

`npm test` runs numerical checks on the rig (skating, floor contact, bone lengths, smooth turns, bad input). To see the motion as contact sheets:
`NODE_PATH=$(npm root -g) node scripts/rig-sheet.mjs /tmp/sheets` (needs Playwright).

## Quality checks

```bash
npm test             # numerical checks on the character rig (fast, no browser)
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
