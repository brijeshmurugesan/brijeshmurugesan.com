/**
 * Joint trails: where the hand, elbow, knee, ankle and head actually travel over one stride, for each speed and view.
 * A natural run draws smooth rounded loops; a kink, a flat spot or a path through the face shows up at once.
 *   NODE_NO_WARNINGS=1 NODE_PATH=$(npm root -g) node scripts/rig-trails.mjs [out.png]
 */
import { createRig, stepRig } from "../lib/rig.ts";
import { createRequire } from "node:module";

const out = process.argv[2] || "/tmp/rig-trails.png";
const DT = 1 / 60;
const VMAX = 430;
const P = "#1d1b16";

function stride(speed, heading) {
  const S = createRig();
  let prev = 0;
  for (let i = 0; i < 100; i++) {
    const sp = Math.min(speed, (speed * i) / 12);
    stepRig(S, { dt: DT, speed: sp, vmax: VMAX, accel: (sp - prev) / DT, heading, idle: 0 });
    prev = sp;
  }
  const frames = [];
  const p0 = S.phase;
  let travelled = 0;
  let last = S.phase;
  while (travelled < 1 && frames.length < 200) {
    const o = stepRig(S, { dt: DT, speed, vmax: VMAX, accel: 0, heading, idle: 0 });
    let d = S.phase - last; if (d < 0) d += 1; travelled += d; last = S.phase;
    frames.push(o);
  }
  return { frames, p0 };
}

const COL = { hand: "#d33", elbow: "#e90", knee: "#2a7", ankle: "#27c", head: "#a3a", hip: "#888" };
function panel(title, speed, heading) {
  const { frames } = stride(speed, heading);
  const trail = (pick, c, w = 0.5, dash = "") => `<polyline points="${frames.map((f) => pick(f).map((v) => v.toFixed(2)).join(",")).join(" ")}" fill="none" stroke="${c}" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ""} stroke-linejoin="round"/>`;
  const mid = frames[Math.floor(frames.length / 3)];
  const ghost = (f, op) => `<g opacity="${op}" fill="none" stroke="${P}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${f.legs[0]}"/><path d="${f.legs[1]}"/><path d="${f.arms[0]}"/><path d="${f.arms[1]}"/><path d="${f.torso}"/><circle cx="${f.head.cx}" cy="${f.head.cy}" r="10.5"/></g>`;
  const lines = [];
  for (const a of [0, 1]) {
    lines.push(trail((f) => [f.joints.arms[a][2][0], f.joints.arms[a][2][1]], COL.hand, 0.7));
    lines.push(trail((f) => [f.joints.arms[a][1][0], f.joints.arms[a][1][1]], COL.elbow, 0.45, "1 1"));
    lines.push(trail((f) => [f.joints.legs[a][1][0], f.joints.legs[a][1][1]], COL.knee, 0.6));
    lines.push(trail((f) => [f.joints.legs[a][2][0], f.joints.legs[a][2][1]], COL.ankle, 0.7));
  }
  lines.push(trail((f) => [f.head.cx, f.head.cy], COL.head, 0.9));
  lines.push(trail((f) => [f.joints.legs[0][0][0], f.joints.legs[0][0][1]], COL.hip, 0.9));
  return `<div style="display:inline-block;margin:4px"><div style="font:600 12px monospace">${title}</div><svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 0 56 86" width="336" height="516" style="background:#fbf8ec">${ghost(mid, 0.25)}${lines.join("")}</svg></div>`;
}

const html = `<body style="margin:6px;background:#efe8d2"><div style="font:12px monospace;margin:2px 0">trails over one stride: hand (red) elbow (orange, dotted) knee (green) ankle (blue) head (purple) hip (grey); the faint figure is one frame of the stride</div>` +
  [panel("side 120 px/s", 120, Math.PI / 2), panel("side 200 px/s", 200, Math.PI / 2), panel("side 300 px/s", 300, Math.PI / 2), panel("side 430 px/s", 430, Math.PI / 2), panel("front 300 px/s", 300, 0)].join("") + `</body>`;
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1760, height: 600 } });
await page.setContent(html);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log("wrote", out);
