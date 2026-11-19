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

The stick man is a small procedural rig (`lib/rig.ts`, drawn by `components/Stickman.tsx`) built on the exact proportions of the
original hand-drawn figure (`lib/anatomy.ts` holds every measurement, taken off the original SVG):

- a 3D skeleton projected to the screen, so it can face any direction and turns smoothly (the face turns with the head). It turns
  the instant you steer (it faces where you push, not where the momentum still points) and pivots in about 150 ms. Its facing is
  magnetic to the four clean views of the drawing: within ~20 degrees of front, side or back it settles exactly into it, so a
  shaky thumb on the phone stick never makes it shimmy, and a diagonal run is seen at three quarters. A reversal pivots through
  the front so you see its face
- the gait is a function of speed: a start is a few quick steps, a sprint is long strides with a flight phase, and everything in between blends
- two-bone IK keeps planted feet planted; pelvis bob, lean into acceleration and back on braking all follow the motion
- arms swing against the legs with a real backswing, the elbow closes as the hand comes forward, and a hand never wipes across the face;
  the head bobs less than the hips
- the face keeps the drawing's own smile, opening into a happy pant in a hard run, and a wide yawn at bedtime (mouth shapes crossfade, never pop)
- breathing, glances, a yawn and stretch after about six seconds idle, then sleep: he tips over onto a thin mat (no bed, nothing bulky) and
  the wake-up springs from that exact pose; dust where the feet land
- the teleport hop, waking up and the bed use the original hand-keyframed stick man

`npm test` runs numerical checks on the rig (skating, floor contact, bone lengths, smooth turns, hands vs face, mouth pops, idle feet,
head vs hip bounce, facing under a shaky thumb, reversals, bad input). The motion can be inspected with these (they need Playwright):

```bash
NODE_PATH=$(npm root -g) node scripts/rig-sheet.mjs /tmp/sheets        # contact sheets: strides at several speeds, front/back, start/stop, idle, turns
NODE_PATH=$(npm root -g) node scripts/rig-model-sheet.mjs out.png      # the original drawing (red) with the rig's rest pose on top (blue), at 10x with a grid
NODE_PATH=$(npm root -g) node scripts/rig-trails.mjs out.png           # where the hand, elbow, knee, ankle and head travel over one stride
NODE_PATH=$(npm root -g) node scripts/rig-diagnose.mjs /tmp/diag       # keyboard and shaky-thumb runs: facing jitter, hands in the face, mouth pops, idle feet
NODE_PATH=$(npm root -g) node scripts/verify-character.mjs /tmp/v      # plays the real site (needs it running): keyboard + touch joystick, filmstrip
NODE_PATH=$(npm root -g) node scripts/rig-video.mjs out.mp4            # a 60 fps video of the rig: stand, run in every direction, walk, stop, yawn (needs ffmpeg)
```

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
