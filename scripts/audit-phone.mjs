/**
 * Phone audit: drives the site like a person on a phone, using real multi-touch input over the DevTools protocol.
 * Called from audit.mjs (or run on its own: node scripts/audit-phone.mjs http://localhost:3000).
 *
 * For every device in the matrix it checks:
 *   - nothing is scrolled or clipped (the stage must never shift), every control sits inside the screen
 *   - the main controls never overlap each other, and the character is never hidden behind them
 *   - tap targets are at least 40 CSS px
 *   - joystick walks, two-finger pinch zooms in and out, language list fits, panels fill the screen and scroll
 * On the main phone it also swipes through the photo gallery and measures frame rate under a 4x CPU slowdown.
 */

export const DEVICES = [
  { name: "iPhone SE 320x568", viewport: { width: 320, height: 568 } },
  { name: "Android 360x640", viewport: { width: 360, height: 640 } },
  { name: "iPhone 390x844", viewport: { width: 390, height: 844 }, deep: true },
  { name: "Large phone 430x932", viewport: { width: 430, height: 932 } },
  { name: "Landscape 844x390", viewport: { width: 844, height: 390 } },
  { name: "iPad portrait 768x1024", viewport: { width: 768, height: 1024 } },
];

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const overlap = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;

export async function runPhoneAudit({ BASE, chromium, check, warn, section }) {
  const browser = await chromium.launch();

  const only = (process.env.PHONE_ONLY || "").split(",").filter(Boolean);
  for (const dev of DEVICES) {
    if (only.length && !only.some((o) => dev.name.includes(o))) continue;
    section(`Phone: ${dev.name}`);
    const { width: vw, height: vh } = dev.viewport;
    const ctx = await browser.newContext({ viewport: dev.viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: UA });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

    const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
    const drag = async (from, to, steps = 8, hold = 0) => {
      await touch("touchStart", [from]);
      for (let i = 1; i <= steps; i++) {
        await touch("touchMove", [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }]);
        await page.waitForTimeout(16);
      }
      if (hold) await page.waitForTimeout(hold);
      await touch("touchEnd", []);
    };
    const dbg = async (tag) => { if (process.env.PHONE_DEBUG) console.log(`    [debug] ${tag}: ${JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute("aria-label").slice(0, 20))))}`); };
    const rects = () => page.evaluate(() => {
      const r = (el) => {
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return b.width ? { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height } : null;
      };
      const part = (n) => r(document.querySelector(`[data-part="${n}"]`));
      return {
        header: part("header"), banner: part("banner"), minimap: part("minimap"), stick: part("stick"), actions: part("actions"), hint: part("hint"),
        pad: r(document.querySelector('[aria-label="Joystick"]')), sprite: r(document.querySelector(".walker .sprite")),
      };
    });
    const zoomNow = () => page.evaluate(() => {
      const world = document.querySelector("div.fixed.inset-0 > div.origin-top-left");
      const m = new DOMMatrixReadOnly(getComputedStyle(world).transform);
      return m.a;
    });
    const playerX = () => page.evaluate(() => {
      const m = new DOMMatrixReadOnly(getComputedStyle(document.querySelector(".walker")).transform);
      return m.e;
    });

    await page.goto(BASE, { waitUntil: "networkidle" });
    // record the largest scroll offset the stage ever has, from before Play is tapped
    await page.evaluate(() => {
      const area = document.querySelector("div.fixed.inset-0");
      window.__scroll = 0;
      const t = () => { window.__scroll = Math.max(window.__scroll, area.scrollLeft, area.scrollTop, scrollX, scrollY); requestAnimationFrame(t); };
      t();
    });
    const play = page.getByRole("button", { name: /play/i });
    await play.waitFor({ timeout: 30000 });

    // ---- intro
    const intro = await page.evaluate(() => {
      const h1 = document.querySelector("h1").getBoundingClientRect();
      const foot = [...document.querySelectorAll("a")].find((a) => a.textContent.includes("\u2197") && a.getBoundingClientRect().width > 0).getBoundingClientRect();
      const btn = [...document.querySelectorAll("button")].find((b) => /play/i.test(b.textContent)).getBoundingClientRect();
      return { h1: { l: h1.left, r: h1.right }, footTop: foot.top, footBottom: foot.bottom, btnBottom: btn.bottom, sw: document.documentElement.scrollWidth };
    });
    check(intro.h1.l >= 0 && intro.h1.r <= vw, "intro title fits the screen width", `${Math.round(intro.h1.l)}..${Math.round(intro.h1.r)} of ${vw}`);
    check(intro.btnBottom <= intro.footTop && intro.footBottom <= vh, "intro Play button and LinkedIn link do not overlap and fit", `play ends ${Math.round(intro.btnBottom)}, link ${Math.round(intro.footTop)}-${Math.round(intro.footBottom)} of ${vh}`);

    await play.tap();
    await page.waitForTimeout(1500);

    // ---- stage never shifts
    check((await page.evaluate(() => window.__scroll)) === 0, "stage never scrolls or shifts (Play, intro fade)", String(await page.evaluate(() => window.__scroll)));

    // ---- layout: everything inside the screen, nothing overlapping, character visible
    const R = await rects();
    const inside = (n, b) => !b || (b.l >= -0.5 && b.r <= vw + 0.5 && b.t >= -0.5 && b.b <= vh + 0.5);
    for (const [n, b] of Object.entries(R)) if (b && n !== "sprite") check(inside(n, b), `${n} is fully on screen`, JSON.stringify(b));
    for (const [a, b] of [["header", "banner"], ["header", "minimap"], ["banner", "minimap"], ["minimap", "stick"], ["stick", "actions"], ["header", "stick"], ["header", "actions"], ["banner", "stick"], ["minimap", "actions"]]) {
      check(!overlap(R[a], R[b]), `${a} and ${b} do not overlap`);
    }
    const covered = await page.evaluate(() => {
      const s = document.querySelector(".walker .sprite").getBoundingClientRect();
      const pts = [[0.5, 0.15], [0.5, 0.5], [0.5, 0.85]].map(([fx, fy]) => [s.left + s.width * fx, s.top + s.height * fy]);
      return pts.filter(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.closest("[data-ui]"); }).length;
    });
    check(covered === 0, "the character is never hidden behind a control", `${covered} of 3 points covered`);

    // ---- tap targets
    const small = await page.evaluate((limit) => {
      const out = [];
      for (const el of document.querySelectorAll("button, a[href], [role=button]")) {
        const b = el.getBoundingClientRect();
        if (b.width <= 1 || b.height <= 1 || el.closest(".sr-only")) continue; // visually hidden (skip link, text version)
        if (b.right < 0 || b.left > innerWidth || b.bottom < 0 || b.top > innerHeight) continue; // off screen (map pins far away)
        if (el.closest("nav") && b.left < 0) continue;
        if (Math.min(b.width, b.height) < limit) out.push(`${(el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 18)} ${Math.round(b.width)}x${Math.round(b.height)}`);
      }
      return out;
    }, 40);
    check(small.length === 0, "every visible tap target is at least 40 px", small.join("; "));

    // ---- joystick walks
    if (R.pad) {
      const c = { x: (R.pad.l + R.pad.r) / 2, y: (R.pad.t + R.pad.b) / 2 };
      const x0 = await playerX();
      await drag(c, { x: c.x + 34, y: c.y }, 5, 500);
      const x1 = await playerX();
      check(x1 - x0 > 60, "joystick drag walks the character", `moved ${Math.round(x1 - x0)} px`);
      await page.waitForTimeout(200);
      const x2 = await playerX();
      await page.waitForTimeout(300);
      check((await playerX()) === x2, "character stops when the finger lifts");
    } else warn("joystick not found");

    // ---- pinch to zoom (two fingers on open map, away from the controls)
    const free = await page.evaluate(() => {
      for (let y = innerHeight * 0.45; y < innerHeight * 0.85; y += 10) for (let x = innerWidth * 0.3; x < innerWidth * 0.75; x += 10) {
        const ok = [-110, -70, -30, 0, 30, 70, 110].every((dx) => { const e = document.elementFromPoint(x + dx, y); return e && !e.closest("[data-ui]") && !e.closest("button"); });
        if (ok) return { x, y };
      }
      return null;
    });
    if (free) {
      const z0 = await zoomNow();
      await touch("touchStart", [{ x: free.x - 30, y: free.y }, { x: free.x + 30, y: free.y }]);
      for (let i = 1; i <= 8; i++) { await touch("touchMove", [{ x: free.x - 30 - i * 8, y: free.y }, { x: free.x + 30 + i * 8, y: free.y }]); await page.waitForTimeout(16); }
      await touch("touchEnd", []);
      await page.waitForTimeout(900);
      const z1 = await zoomNow();
      check(z1 > z0 * 1.15, "pinch outward zooms in", `${z0.toFixed(2)} -> ${z1.toFixed(2)}`);
      await touch("touchStart", [{ x: free.x - 90, y: free.y }, { x: free.x + 90, y: free.y }]);
      for (let i = 1; i <= 8; i++) { await touch("touchMove", [{ x: free.x - 90 + i * 9, y: free.y }, { x: free.x + 90 - i * 9, y: free.y }]); await page.waitForTimeout(16); }
      await touch("touchEnd", []);
      await page.waitForTimeout(900);
      const z2 = await zoomNow();
      check(z2 < z1 * 0.85, "pinch inward zooms out", `${z1.toFixed(2)} -> ${z2.toFixed(2)}`);
      check(z2 >= 0.19 && z1 <= 1.41, "zoom stays within its limits", `${z2.toFixed(2)}..${z1.toFixed(2)}`);
      // back to normal for the remaining checks
    } else warn("no free map area for the pinch test");

    // ---- language list fits and scrolls
    await page.getByRole("button", { name: /language/i }).tap();
    await page.waitForTimeout(250);
    const lang = await page.evaluate(() => { const l = document.querySelector('[role="listbox"]'); const b = l.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, rows: l.querySelectorAll("button").length, minRow: Math.min(...[...l.querySelectorAll("button")].map((x) => x.getBoundingClientRect().height)) }; });
    check(lang.l >= 0 && lang.r <= vw && lang.t >= 0 && lang.b <= vh, "language list fits the screen", JSON.stringify(lang));
    check(lang.minRow >= 40, "language rows are easy to tap", `${Math.round(lang.minRow)} px`);
    await page.getByRole("button", { name: /language/i }).tap();

    // ---- big map: tappable pins, a place list, "(Esc)" hint hidden, tap a place to teleport
    await page.getByRole("button", { name: /^map$/i }).tap();
    await page.waitForTimeout(400);
    const bigmap = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]').getBoundingClientRect();
      const pins = [...document.querySelectorAll('svg [role="button"]')].map((g) => { const b = g.getBoundingClientRect(); return Math.min(b.width, b.height); });
      return { dlg: { w: dlg.width, h: dlg.height }, minPin: Math.min(...pins), pins: pins.length, text: document.querySelector('[role="dialog"]').textContent };
    });
    check(bigmap.pins === 7, "big map shows all 7 places");
    check(bigmap.minPin >= 40, "big-map pins are big enough to tap", `${Math.round(bigmap.minPin)} px`);
    check(!/\(Esc\)/.test(bigmap.text), "no keyboard-only (Esc) hint on a touch screen");
    check(/Tap a place/.test(bigmap.text), "map hint says Tap, not Click");
    const list = await page.locator('[role="dialog"] ul button').count();
    check(list === 7, "map has a big-button list of places", String(list));

    // teleport to DECA (place 4) from the list
    const px = await playerX();
    await page.locator('[role="dialog"] ul button', { hasText: "DECA" }).tap();
    await page.waitForTimeout(3900);
    const px2 = await playerX();
    check(Math.abs(px2 - px) > 200, "tapping a place in the list teleports there", `${Math.round(px)} -> ${Math.round(px2)}`);

    // ---- panel: fills a phone screen, scrolls by touch, closes with the Close button
    const openBtn = page.getByRole("button", { name: /^open/i }).first();
    await openBtn.waitFor({ timeout: 5000 });
    await openBtn.tap();
    await page.waitForTimeout(900);
    const panel = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); const b = d.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, sh: d.scrollHeight, ch: d.clientHeight }; });
    const fullScreen = vw < 640 || vh <= 520;
    if (fullScreen) check(panel.w >= vw - 1 && panel.h >= vh - 1, "panel fills the screen", `${Math.round(panel.w)}x${Math.round(panel.h)} of ${vw}x${vh}`);
    else check(panel.l >= 0 && panel.t >= 0 && panel.w <= vw && panel.h <= vh, "panel fits the screen", `${Math.round(panel.w)}x${Math.round(panel.h)} of ${vw}x${vh}`);
    const closeBtn = page.locator('[role="dialog"]').getByRole("button", { name: /close/i }).first();
    check((await closeBtn.count()) > 0 && (await closeBtn.isVisible()), "panel has a Close button at the top on a touch screen");
    if (panel.sh > panel.ch + 20) {
      await drag({ x: vw / 2, y: vh * 0.8 }, { x: vw / 2, y: vh * 0.25 }, 10);
      await page.waitForTimeout(300);
      const st = await page.evaluate(() => document.querySelector('[role="dialog"]').scrollTop);
      check(st > 40, "panel scrolls with a finger swipe", `scrollTop ${Math.round(st)}`);
      await page.waitForTimeout(900); // let the momentum scroll settle: a tap during a fling only stops the fling, as on a real phone
    } else warn("panel content fits without scrolling");

    // ---- gallery swipe (main phone only)
    if (dev.deep) {
      const thumb = page.locator('[role="dialog"] button:has(img)').first();
      await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); d.scrollTop = 0; });
      await page.locator('[role="dialog"] ul button:has(img)').first().scrollIntoViewIfNeeded().catch(() => {});
      if (await thumb.count()) {
        await thumb.scrollIntoViewIfNeeded();
        await dbg("before thumb tap");
        await thumb.tap();
        await page.waitForTimeout(500);
        await dbg("after thumb tap");
        const src0 = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].pop().querySelector("img").getAttribute("src"));
        await drag({ x: vw * 0.8, y: vh * 0.4 }, { x: vw * 0.2, y: vh * 0.4 }, 6);
        await page.waitForTimeout(400);
        const src1 = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].pop().querySelector("img").getAttribute("src"));
        check(src0 !== src1, "swiping left in the photo viewer shows the next photo", `${src0} -> ${src1}`);
        await drag({ x: vw * 0.2, y: vh * 0.4 }, { x: vw * 0.8, y: vh * 0.4 }, 6);
        await page.waitForTimeout(400);
        const src2 = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].pop().querySelector("img").getAttribute("src"));
        check(src2 === src0, "swiping right goes back to the previous photo");
        const photo = await page.evaluate(() => { const b = [...document.querySelectorAll('[role="dialog"]')].pop().querySelector("img").getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; });
        check(photo.l >= 0 && photo.r <= vw && photo.t >= 0 && photo.b <= vh, "photo viewer image fits the screen");
        // a very fast flick makes the browser swallow the next tap (its fling-cancel rule), so tap Close at a human pace
        await page.waitForTimeout(1000);
        await page.getByRole("button", { name: /close photo|close$/i }).last().tap();
        await page.waitForTimeout(700);
        await dbg("after lightbox close");
      } else warn("no photos in this panel");
    }

    await closeBtn.tap().catch((e) => { if (process.env.PHONE_DEBUG) console.log("    [debug] closeBtn tap error:", e.message.split("\n")[0]); });
    await page.waitForTimeout(400);
    await dbg("after panel close");
    const left = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].map((d) => `${d.getAttribute("aria-label")} st=${Math.round(d.scrollTop)}`));
    check(left.length === 0, "Close button closes the panel", left.join("; "));

    // ---- stage still never shifted after all of that
    check((await page.evaluate(() => window.__scroll)) === 0, "stage never scrolled during the whole session", String(await page.evaluate(() => window.__scroll)));
    check(errors.length === 0, "no console errors or failed requests", errors.slice(0, 3).join(" | "));

    // ---- Back button / back swipe closes layers one at a time and never reloads or leaves the site (main phone only)
    if (dev.deep) {
      await page.evaluate(() => { window.__alive = 1; window.__len0 = history.length; });
      const dialogs = () => page.locator('[role="dialog"]').count();
      const alive = () => page.evaluate(() => window.__alive === 1);
      await page.getByRole("button", { name: /^map$/i }).tap();
      await page.waitForTimeout(500);
      check((await dialogs()) === 1, "map opens for the Back test");
      await page.goBack();
      await page.waitForTimeout(600);
      check((await dialogs()) === 0, "Back closes the map");
      check(await alive(), "Back does not reload the page");
      // panel, then a photo on top of it
      await page.getByRole("button", { name: /^open/i }).first().tap();
      await page.waitForTimeout(900);
      check((await dialogs()) === 1, "panel opens for the Back test");
      const thumb2 = page.locator('[role="dialog"] button:has(img)').first();
      await thumb2.scrollIntoViewIfNeeded();
      await thumb2.tap();
      await page.waitForTimeout(600);
      check((await dialogs()) === 2, "photo viewer opens on top of the panel");
      await page.goBack();
      await page.waitForTimeout(600);
      check((await dialogs()) === 1, "Back closes only the photo viewer");
      await page.goBack();
      await page.waitForTimeout(600);
      check((await dialogs()) === 0, "a second Back closes the panel");
      check(await alive(), "still the same page after Back (no reload)");
      // closing by hand must not leave stray history entries behind
      await page.getByRole("button", { name: /^open/i }).first().tap();
      await page.waitForTimeout(800);
      await page.locator('[role="dialog"]').getByRole("button", { name: /close/i }).first().tap();
      await page.waitForTimeout(800);
      const grew = await page.evaluate(() => history.length - window.__len0);
      check(grew <= 2, "opening and closing leaves no pile of history entries", `+${grew}`);
      check((await dialogs()) === 0 && (await alive()), "closing by hand still works after Back");
    }

    // ---- performance on a slow phone (main phone only)
    if (dev.deep) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await page.evaluate(() => { window.__f = []; let l = performance.now(); const t = (n) => { window.__f.push(n - l); l = n; requestAnimationFrame(t); }; requestAnimationFrame(t); });
      await page.keyboard.down("d"); await page.waitForTimeout(2000); await page.keyboard.up("d");
      await page.keyboard.down("s"); await page.waitForTimeout(1500); await page.keyboard.up("s");
      const f = (await page.evaluate(() => window.__f)).slice(5);
      const avg = f.reduce((a, b) => a + b, 0) / f.length;
      const fps = 1000 / avg;
      if (fps >= 40) check(true, `smooth on a slow phone: ${fps.toFixed(0)} fps with a 4x CPU slowdown`);
      else warn(`slow on a slow phone: ${fps.toFixed(0)} fps with a 4x CPU slowdown`);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    }
    await ctx.close();
  }
  await browser.close();
}

// run on its own
if (import.meta.url === `file://${process.argv[1]}`) {
  const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
  let pass = 0;
  const fails = [];
  const check = (c, n, d) => { if (c) { pass++; console.log(`  ✓ ${n}`); } else { fails.push(n); console.log(`  ✗ ${n}${d ? ` (${d})` : ""}`); } };
  const warn = (n, d) => console.log(`  ! ${n}${d ? ` (${d})` : ""}`);
  let chromium;
  try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = (await import("node:module")).createRequire(import.meta.url)("playwright")); }
  await runPhoneAudit({ BASE, chromium, check, warn, section: (t) => console.log(`\n${t}`) });
  console.log(`\n${pass} passed, ${fails.length} failed`);
  if (fails.length) { console.log(" - " + fails.join("\n - ")); process.exit(1); }
}
