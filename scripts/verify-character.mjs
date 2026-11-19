/**
 * Plays the REAL site and checks that the character looks right on screen, not just in the maths:
 *   - a keyboard run (right, down, left, up) and a shaky-thumb touch-joystick run on an iPhone-sized screen
 *   - samples the character's SVG every frame: facing flips, hands in the face, NaN, frame rate
 *   - takes a filmstrip of the run so it can be looked at
 * Needs the site running:  npm run build && npx next start -p 3100
 *   NODE_PATH=$(npm root -g) node scripts/verify-character.mjs [outDir]
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:3100";
const outDir = process.argv[2] || "/tmp/verify-character";
mkdirSync(outDir, { recursive: true });

let pass = 0;
const fails = [];
const ok = (c, name, detail = "") => { if (c) { pass++; console.log(`  ✓ ${name}`); } else { fails.push(name); console.log(`  ✗ ${name} ${detail}`); } };

// ---- in-page sampler: reads the rig's SVG once per frame
const SAMPLER = () => {
  const num = (s) => (s || "").match(/-?\d+(\.\d+)?/g)?.map(Number) || [];
  const rig = () => document.querySelector('.walker [data-v="rig"]');
  window.__rec = [];
  window.__recOn = false;
  let last = performance.now();
  const loop = (now) => {
    const dt = now - last;
    last = now;
    if (window.__recOn) {
      const g = rig();
      const walker = document.querySelector(".walker");
      if (g && walker) {
        const paths = [...g.querySelectorAll(":scope > g > path")]; // legs, arms, then the body group's torso is inside a nested g
        const circles = g.querySelectorAll("circle");
        const head = [...circles].find((c) => c.getAttribute("r") === "10.5");
        const eyes = [...g.querySelectorAll(".eye")];
        const faceG = eyes[0]?.parentElement;
        const mouthG = faceG?.querySelector("g");
        const mouthPaths = mouthG ? [...mouthG.querySelectorAll("path")] : [];
        const all = [...g.querySelectorAll("path")].map((p) => p.getAttribute("d") || "");
        const tr = new DOMMatrixReadOnly(getComputedStyle(walker).transform);
        window.__rec.push({
          dt,
          t: now,
          x: tr.m41,
          y: tr.m42,
          view: walker.dataset.view,
          hx: head ? +head.getAttribute("cx") : NaN,
          hy: head ? +head.getAttribute("cy") : NaN,
          faceVis: faceG ? +faceG.getAttribute("opacity") : NaN,
          eyeL: eyes[0] ? +eyes[0].getAttribute("cx") : NaN,
          eyeR: eyes[1] ? +eyes[1].getAttribute("cx") : NaN,
          smile: mouthPaths[0] ? +mouthPaths[0].getAttribute("opacity") : NaN,
          wide: mouthPaths[1] ? +mouthPaths[1].getAttribute("opacity") : NaN,
          paths: all.length,
          bad: all.some((d) => /NaN|Infinity/.test(d)),
          arms: paths.length,
          // every coordinate pair of the two arm paths (the first four paths are legs then arms in DOM order at that moment)
          pts: all.map((d) => { const n = num(d); const pr = []; for (let i = 0; i + 1 < n.length; i += 2) pr.push([n[i], n[i + 1]]); return pr; }),
        });
        if (window.__rec.length > 4000) window.__rec.shift();
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};

// the facing angle (degrees, 0 = toward the camera, +90 = right) estimated from where the eyes sit on the head; only while the face shows
const yawEst = (r) => {
  if (!(r.faceVis > 0.5)) return null;
  const off = ((r.eyeL + r.eyeR) / 2 - r.hx) / 5.4;
  return (Math.asin(Math.max(-1, Math.min(1, off))) * 180) / Math.PI;
};
const facing = (r) => {
  if (!(r.faceVis > 0.5)) return "back";
  if (Math.abs(r.eyeR - r.eyeL) > 3) return "front";
  return r.eyeL > r.hx ? "right" : "left";
};

function analyse(rec, label, { minFrames = 30, spreadInfo = true } = {}) {
  console.log(`\n${label}: ${rec.length} frames`);
  ok(rec.length >= minFrames, "the character was sampled");
  if (rec.length < minFrames) return;
  ok(!rec.some((r) => r.bad || Number.isNaN(r.hx) || Number.isNaN(r.hy)), "no NaN anywhere in the drawing");
  const views = rec.map((r) => (r.view === "rig" ? facing(r) : r.view));
  let flips = 0;
  for (let i = 1; i < views.length; i++) if (views[i] !== views[i - 1]) flips++;
  const counts = {};
  for (const v of views) counts[v] = (counts[v] || 0) + 1;
  console.log(`      facing over the run: ${JSON.stringify(counts)}, ${flips} changes`);
  // how steady the facing is once it has turned (after the first 0.7 s): the spread of the estimated angle
  const settled = rec.filter((r) => r.t - rec[0].t > 700).map(yawEst).filter((v) => v !== null);
  let spread = 0;
  if (spreadInfo && settled.length > 20) {
    const mean = settled.reduce((a, b) => a + b, 0) / settled.length;
    spread = Math.sqrt(settled.reduce((a, b) => a + (b - mean) ** 2, 0) / settled.length);
    console.log(`      facing spread once settled: ${spread.toFixed(1)}° (std of the face angle)`);
  }
  // a hand (any coordinate of the two limb paths nearest the head) inside the head circle
  let touching = 0;
  for (const r of rec) {
    if (r.view !== "rig" || !(r.faceVis >= 0) || !r.pts.length) continue;
    // the arms are the 3rd and 4th path in the SVG's own order only before the depth reorder, so test every limb path and
    // ignore the torso (whose corners sit on the head's bottom edge by design)
    const limbs = r.pts.slice(0, 4);
    for (const pts of limbs) {
      if (pts.length < 6 || pts.length > 14) continue;
      let hit = false;
      for (const [px, py] of pts) if (Math.hypot(px - r.hx, py - r.hy) < 9.4 && py < r.hy + 12) hit = true;
      if (hit) { touching++; break; }
    }
  }
  ok(touching === 0, `no limb enters the head (${touching} frames)`);
  const dts = rec.map((r) => r.dt).filter((d) => d > 0 && d < 200);
  dts.sort((a, b) => a - b);
  const med = dts[Math.floor(dts.length / 2)] || 16.7;
  const worst = dts[Math.floor(dts.length * 0.99)] || med;
  console.log(`      frame time median ${med.toFixed(1)} ms, 99th percentile ${worst.toFixed(1)} ms`);
  return { views, flips, counts, spread };
}

const browser = await chromium.launch();

// =====================================================================================================================
// 1. desktop, keyboard
// =====================================================================================================================
{
  console.log("DESKTOP, keyboard");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.addInitScript(SAMPLER);
  await page.evaluate(`(${SAMPLER.toString()})()`);
  await page.getByRole("button", { name: /play/i }).first().click();
  await page.waitForTimeout(900);
  await page.evaluate(() => { window.__recOn = true; window.__rec.length = 0; });

  const frames = [];
  const grab = async (tag) => {
    const box = await page.evaluate(() => { const b = document.querySelector(".walker .sprite").getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    const pad = 26;
    const buf = await page.screenshot({ clip: { x: Math.max(0, box.x - pad - 20), y: Math.max(0, box.y - pad), width: box.w + 2 * pad + 40, height: box.h + 2 * pad } });
    frames.push({ tag, b64: buf.toString("base64") });
  };
  const hold = async (key, ms, every = 0) => {
    await page.keyboard.down(key);
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (every) await grab(`${key} ${((Date.now() - t0) / 1000).toFixed(2)}s`);
      else await page.waitForTimeout(40);
    }
    await page.keyboard.up(key);
  };
  await hold("ArrowRight", 1800, 1);
  await page.waitForTimeout(700);
  await hold("ArrowDown", 1200, 1);
  await page.waitForTimeout(500);
  await hold("ArrowLeft", 1200, 1);
  await page.waitForTimeout(500);
  await hold("ArrowUp", 1200, 1);
  await page.waitForTimeout(1200);
  const rec = await page.evaluate(() => window.__rec);
  analyse(rec, "keyboard run in four directions", { spreadInfo: false });
  ok(errors.length === 0, "no console errors", errors.join(" | "));

  // filmstrip
  const per = 14;
  const rows = [];
  for (let i = 0; i < frames.length; i += per) rows.push(frames.slice(i, i + per));
  const html = `<body style="margin:6px;background:#efe8d2;font:11px monospace">${rows
    .map((r) => `<div style="display:flex;gap:2px;margin-bottom:4px">${r.map((f) => `<div style="position:relative"><img src="data:image/png;base64,${f.b64}" style="height:260px;display:block"/><span style="position:absolute;left:3px;bottom:2px">${f.tag}</span></div>`).join("")}</div>`)
    .join("")}</body>`;
  const sheet = await ctx.newPage();
  await sheet.setViewportSize({ width: 2800, height: 400 });
  await sheet.setContent(html);
  await sheet.screenshot({ path: `${outDir}/desktop-filmstrip.png`, fullPage: true });
  console.log(`      wrote ${outDir}/desktop-filmstrip.png (${frames.length} frames)`);
  await ctx.close();
}

// =====================================================================================================================
// 2. phone, shaky thumb on the touch joystick
// =====================================================================================================================
{
  console.log("\nPHONE, shaky thumb on the joystick");
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(`(${SAMPLER.toString()})()`);
  await page.getByRole("button", { name: /play/i }).first().click();
  await page.waitForTimeout(900);
  const pad = await page.evaluate(() => { const b = document.querySelector('[aria-label="Joystick"]')?.getBoundingClientRect(); return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width } : null; });
  ok(!!pad, "the on-screen joystick is there");
  if (pad) {
    // a seeded noise source, so every run is the same
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) - 0.5;
    const scenarios = [
      ["steady right, thumb trembling", (t) => ({ x: 30 + 7 * rnd() * 2, y: 9 * Math.sin(t * 2.6) + 6 * rnd() * 2 })],
      ["diagonal down-right, wandering", (t) => ({ x: 24 + 5 * Math.sin(t * 1.3) + 6 * rnd() * 2, y: 24 + 7 * Math.sin(t * 1.9) + 6 * rnd() * 2 })],
      ["lazy half push to the left", (t) => ({ x: -16 + 4 * Math.sin(t * 2.2) + 5 * rnd() * 2, y: 3 * Math.sin(t * 3.1) + 5 * rnd() * 2 })],
    ];
    for (const [name, fn] of scenarios) {
      await page.evaluate(() => { window.__recOn = true; window.__rec.length = 0; });
      await touch("touchStart", [{ x: pad.x, y: pad.y }]);
      const t0 = Date.now();
      while (Date.now() - t0 < 3200) {
        const t = (Date.now() - t0) / 1000;
        const d = fn(t);
        await touch("touchMove", [{ x: pad.x + d.x, y: pad.y + d.y }]);
        await page.waitForTimeout(16);
      }
      await touch("touchEnd", []);
      await page.waitForTimeout(500);
      const rec = await page.evaluate(() => { window.__recOn = false; return window.__rec; });
      const moving = rec.filter((r) => r.view === "rig");
      const res = analyse(moving.length ? rec : rec, name);
      if (res) ok(res.spread < 6, `facing stays steady under a shaky thumb (spread ${res.spread.toFixed(1)}°)`);
      await page.waitForTimeout(400);
    }
  }
  ok(errors.length === 0, "no console errors", errors.join(" | "));
  await ctx.close();
}

// =====================================================================================================================
// 3. sleeping: a slim figure on a thin mat (no bed), and he wakes straight into the standing pose
// =====================================================================================================================
{
  console.log("\nSLEEPING (waits about 11 s)");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /play/i }).first().click();
  await page.waitForFunction(() => document.querySelector(".walker")?.dataset.view === "sleep", null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  const body = await page.evaluate(() => { const b = (sel) => document.querySelector(sel).getBoundingClientRect(); const l = b(".walker .lie"), m = b(".walker .mat"); return { w: Math.max(l.right, m.right) - Math.min(l.left, m.left), h: Math.max(l.bottom, m.bottom) - Math.min(l.top, m.top) }; });
  console.log(`      the sleeper and his mat take ${body.w.toFixed(0)} x ${body.h.toFixed(0)} px (the old bed scene was about 200 x 80)`);
  ok(body.w < 130 && body.h < 50, "the sleeper is slim, not bulky");
  ok((await page.evaluate(() => document.querySelectorAll(".walker .bed, .walker .lamp-glow").length)) === 0, "no bed or lamp is drawn");
  await page.keyboard.press("d");
  await page.waitForFunction(() => document.querySelector(".walker")?.dataset.view !== "sleep", null, { timeout: 5000 });
  await page.waitForTimeout(1500);
  ok((await page.evaluate(() => document.querySelector(".walker")?.dataset.view)) === "rig", "he wakes and is back to normal");
  await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fails.length} failed`);
writeFileSync(`${outDir}/result.json`, JSON.stringify({ pass, fails }, null, 2));
if (fails.length) { console.log(" - " + fails.join("\n - ")); process.exit(1); }
