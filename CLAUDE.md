# brijeshmurugesan.com — project context

Home base for all work on Brijesh Murugesan's personal site. This file was built from the earlier website chats
("Personal portfolio website UI", "Portfolio website continuation") so those can be deleted. The README covers the
character rig, scripts and quality checks; this file covers the decisions, preferences and history behind them.

## What it is
An interactive, map-style personal portfolio. A stick-man walks a hand-drawn paper map (WASD / arrows, `0` = follow mouse,
`E` opens a place; touch joystick on phones). No sign-in, no backend, no purpose beyond "all about me".
Live at https://brijeshmurugesan.com (www and http redirect to the https apex).

Stack: Next.js 15 (App Router), React 19, TypeScript, Tailwind v4 (`@theme` tokens in `app/globals.css`).
Fonts via next/font: Bricolage Grotesque (display), Patrick Hand (body, handwritten), IBM Plex Mono.
Almost the whole site is one client component, `components/World.tsx` (rAF game loop; keys, joystick, camera/zoom,
minimap, teleport holes, sleep/wake state machine). Character: `lib/rig.ts`, `lib/anatomy.ts`, `components/Stickman.tsx`.
Copy/i18n: `lib/i18n.ts` (10 languages), `lib/content.ts`, `lib/site.ts`.

## Places (top-bar chips, then numbers)
1 Work (professional; spawn/home point, a dotted route from spawn points here), 2 About me, 3 India, 4 DECA, 5-7 blank for now.
Top-bar chips show names for the filled places (work, about, india, deca) and plain numbers for the rest.
Content rule: where Brijesh hasn't given content, leave spaces blank. Never invent copy. Don't name projects/research/DECA/SGA
on empty places. Place text must be real selectable text (not images). No per-image captions in the India panel.

## Decisions — do not change without asking
- Keep the original stick man: white fill, black outline, no hair, no colours. Face keeps the drawing's own smile.
- Site icon (`app/icon.svg`, `app/apple-icon.png`, `public/icons/*`) is the original white smiley head. Never recolour.
- Map buildings neutral grey; parks, water, roads and UI stay vivid. Light/white-ish paper-map look. NO space theme, no
  gaming/RPG look (an early attempt was rejected hard).
- Top bar is plain crisp white, no gradient.
- Sleeping = stick man lying on a thin mat. No bed/furniture, keep it slim. Sleep after 10 s of no real activity.
  Activity = movement, key presses, pressing real controls. Mouse wiggle, scrolling, tapping empty space do NOT count.
- Clicking a top-bar chip must never show a ring or red bracket (clicked buttons don't take focus; Tab shows a plain dark ring).
- Turning stays fast (~150 ms quarter turn); the character faces where you steer.
- Clicking the map or minimap must NOT walk the character. The bottom-left minimap opens the full Map, same as the Map button.
  Teleport = double-click a top-bar chip (character hops into a hole, exits at the destination). Single click shows directions.
- Opening a place scrolls its panel to the top.
- Loading screen: progress bar to 100%, then a Play button, plus a bottom shortcut straight to LinkedIn for people short on time.
- Hint note is dismissible (? button), auto-fades ~15 s after opening, must not overlap other UI.
- Text: all UI and map street names use the site's handwritten font; no random fonts ("press E", "click a place to teleport").
- Language button: any of 10 languages, always starts in English; leaving and returning resets to English.
- Phone UI matters a lot: touch joystick (light push walks, full push runs), minimap top-left, full-screen panels with a Close
  button, swipeable photos. Laptop UI was loved; don't change it when improving phone. Test with real touch.
- Tone of copy: chill, humanized, not hype ("what fires me up", "where code, AI and maps collide" were rejected as cringe).

## Content facts already on the site (from Brijesh; verify against `lib/` and `app/page.tsx` before editing)
- About me: likes building technical projects, especially geospatial tech; does research because he likes it (don't detail the
  research there); basketball and volleyball; favourite dessert is Boot Daddy from Andy's.
- India (place 3): born in Coimbatore, Tamil Nadu; grew up mostly in the US moving state to state; visited India once in the
  last decade, about 3 years ago; favourite Bollywood actor Thalapathy Vijay. Location label says "India". Temple photo is the
  big top image.
- DECA (blue, place 4): 2nd place in CDC Finance Operations Research (done solo, company: Ally Bank); top 10 in Entrepreneurship
  recognition testing at CDC; qualified for ICDC. Includes the written research report PDF (19 MB, only audit warning) and photos.
- Work (place 1), in this order of importance, with official logos shown in the same style as the top-right social icons:
  SeaFlux Tech (remote), Johns Hopkins University undergraduate researcher (remote), Greenridge Capital Partners investment
  analyst intern (remote), NC State research assistant (satellite/SAR change detection), SGA Central Campus Senator at CPCC
  (from about Sept, to present), Subway sandwich artist (March 2025 to present). Vertical timeline with a yellow dot centered
  on each card; resume viewable in-page (no forced download).
  Open question from before: exact company name/role title for SeaFlux (user said "Sealux Tech"/SeaFlux Technologies) and the SGA end date.
- Socials in top right and About panel: LinkedIn, GitHub `https://github.com/brijeshmurugesan` (new account), Google Scholar
  (`user=VaCoVzYAAAAJ`).
- Hidden/sr-only SEO text must match what visitors can see (Google hidden-text policy). Neutral pronouns, no unverifiable claims.

## Workflow rules
- Develop on a branch. Do NOT merge or push to `main` (that deploys via Vercel) until Brijesh says "deploy". Ask each time.
  This replaces the older standing "push every change to main immediately" instruction from the first chat; the newer rule wins.
- No pull requests unless asked.
- Before finishing: `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build`, then
  `node scripts/audit.mjs <url>` against `next start`. Last good audit: 353 passed, 0 failed, 1 warning (the 19 MB DECA PDF).
- Commits: short, clear, authored as Brijesh (the repo's configured git identity) so they count on the GitHub contribution graph.
- Show results as screenshots/videos/files; check with him before adding a live GitHub-activity section.
- Don't touch DNS or Economic Mosaic. Brijesh is direct and wants pushback when something is weak.

## Environment notes (Windows)
- `npm test` uses `NODE_NO_WARNINGS=1 node ...` which fails in cmd.exe; run `node scripts/test-rig.mjs` or fix with cross-env.
- Playwright is installed globally, not in the repo. Run audits with
  `$env:NODE_PATH = (npm root -g); node scripts/audit.mjs http://localhost:3123`.
- Never run `npm run build` while `next dev` runs (corrupts `.next`; delete `.next` and restart).
- Node lives in `%LOCALAPPDATA%\Programs\nodejs`. Preview config: `.claude/launch.json` (git-ignored), port 3001.
- The built-in preview pane throttles rAF to ~1 fps and `document.hasFocus()` is false there, so real-time movement tests are
  unreliable; verify logic or seek animations instead.
- SVG presentation attributes don't resolve `var()`; use `style={{ fontFamily }}`.
- Repo remote is still `brijeshm2026-hash/brijeshmurugesan.com` (old account); GitHub says it moved to
  `brijeshmurugesan/brijeshmurugesan.com`. Confirm before changing the remote or the commit email.
- Hosting: Vercel project `brijesh-portfolio`, production branch `main`, domain brijeshmurugesan.com. The Vercel MCP is read-mostly.
  Submit /sitemap.xml in Google Search Console.

## Where things stand (2026-11-22)
- Local branch `chore/baseline-audit`, clean, nothing committed or pushed since syncing with `origin/main` at `c67bf5b`.
- Next: (1) fix `npm test` on Windows, (2) compress or lazy-load the DECA PDF, (3) SEO, performance, accessibility/mobile
  passes, (4) propose a live GitHub activity section (mock first), (5) small commits per day on branches.
- Unconfirmed user bug: "loaded the site and it ran left on its own and couldn't be steered" — defended against (last key wins,
  Esc / blur releases keys, stale follow target cleared) but never reproduced; ask device and whether `0` or touch was involved.

## Separate project (not this repo)
Pixel Projects, the Click Circuits rebrand to pixelprojects.org, lives in its own workspace and chat. Don't mix it into this repo.
