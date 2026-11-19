/**
 * Renders contact sheets of the stick-man rig so the motion can be judged by eye.
 *   NODE_PATH=$(npm root -g) node scripts/rig-sheet.mjs <outDir>
 * Writes one PNG per scene: strides at several speeds and headings, starts, stops and turns.
 */
import { createRig, stepRig } from "../lib/rig.ts";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const outDir = process.argv[2] || "/tmp/rig-sheets";
mkdirSync(outDir, { recursive: true });
const VMAX = 430;
const DT = 1 / 60;
const P = "#1d1b16";
const PAPER = "#fffdf6";
const ln = `fill="none" stroke="${P}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;

export function svgFrame(o, label = "") {
  const mouth = o.face.vis > 0.02
    ? `<g transform="translate(${o.face.mouth[0].toFixed(2)} ${o.face.mouth[1].toFixed(2)}) scale(${o.face.mouthSx.toFixed(2)} 1)">` +
      `<path d="M-2.6 0Q0 2 2.6 0" ${ln} stroke-width="1.7" opacity="${o.mouth.smile.toFixed(2)}"/>` +
      `<path transform="translate(0 ${(-0.8 * (1 - (0.25 + 0.75 * o.mouth.open))).toFixed(2)}) scale(1 ${(0.25 + 0.75 * o.mouth.open).toFixed(2)})" d="M-3 -0.7Q0 -1.1 3 -0.7Q2.4 4.3 0 4.3Q-2.4 4.3 -3 -0.7Z" fill="${P}" stroke="${P}" stroke-width="1.2" stroke-linejoin="round" opacity="${o.mouth.wide.toFixed(2)}"/></g>`
    : "";
  const parts = {
    legL: `<path d="${o.legs[0]}" ${ln}/>`,
    legR: `<path d="${o.legs[1]}" ${ln}/>`,
    armL: `<path d="${o.arms[0]}" ${ln}/>`,
    armR: `<path d="${o.arms[1]}" ${ln}/>`,
    body:
      `<path d="${o.torso}" fill="${PAPER}" stroke="${P}" stroke-width="2" stroke-linejoin="round"/>` +
      `<circle cx="${o.head.cx}" cy="${o.head.cy}" r="10.5" fill="${PAPER}" stroke="${P}" stroke-width="2"/>` +
      (o.face.vis > 0.02
        ? `<g opacity="${o.face.vis.toFixed(2)}">` +
          o.face.eyes.map((e) => `<ellipse cx="${e[0].toFixed(2)}" cy="${e[1].toFixed(2)}" rx="${o.face.eyeRx.toFixed(2)}" ry="${o.face.eyeRy.toFixed(2)}" fill="${P}"/>`).join("") +
          mouth + `</g>`
        : ""),
  };
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 0 56 86" width="150" height="230">` +
    `<ellipse cx="${24 + o.shadow.dx}" cy="79.5" rx="${o.shadow.rx.toFixed(1)}" ry="3.4" fill="${P}" opacity="${o.shadow.opacity.toFixed(2)}"/>` +
    o.order.map((k) => parts[k]).join("") +
    `<text x="0" y="84" font-size="5" fill="#777" font-family="monospace">${label}</text></svg>`
  );
}

/** steady run seen from `heading`; returns 8 frames evenly spaced over one gait cycle */
function cycle(speed, heading) {
  const S = createRig();
  let prevSpeed = 0;
  for (let i = 0; i < 90; i++) {
    const sp = Math.min(speed, (speed * i) / 12);
    stepRig(S, { dt: DT, speed: sp, vmax: VMAX, accel: (sp - prevSpeed) / DT, heading });
    prevSpeed = sp;
  }
  const frames = [];
  const want = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k / 8);
  let guard = 0;
  while (frames.length < 8 && guard++ < 600) {
    const out = stepRig(S, { dt: DT, speed, vmax: VMAX, accel: 0, heading });
    const target = want[frames.length];
    const diff = Math.abs(((S.phase - target + 1.5) % 1) - 0.5);
    if (diff < 0.012) frames.push(svgFrame(out, `${(S.phase).toFixed(2)}`));
  }
  return frames;
}

/** a scripted sequence: [{t0, t1, speed, heading}] sampled every `every` seconds */
function sequence(script, every = 0.05, total = 1.2) {
  const S = createRig();
  const frames = [];
  let next = 0;
  let prev = 0;
  for (let t = 0; t < total; t += DT) {
    const seg = script.find((s) => t >= s.t0 && t < s.t1) || script[script.length - 1];
    const k = Math.min(1, (t - seg.t0) / (seg.ramp ?? 0.18));
    const sp = seg.from + (seg.speed - seg.from) * k;
    const accel = (sp - prev) / DT;
    prev = sp;
    const out = stepRig(S, { dt: DT, speed: sp, vmax: VMAX, accel, heading: seg.heading });
    if (t >= next) { frames.push(svgFrame(out, `${t.toFixed(2)}s`)); next += every; }
  }
  return frames;
}

const scenes = {
  "side-speeds": [60, 120, 200, 300, 430].map((v) => ({ title: `side ${v}px/s`, frames: cycle(v, Math.PI / 2) })),
  "front-back": [
    { title: "toward camera 300", frames: cycle(300, 0) },
    { title: "away 300", frames: cycle(300, Math.PI) },
    { title: "three-quarter 300", frames: cycle(300, Math.PI / 4) },
    { title: "three-quarter back 300", frames: cycle(300, (3 * Math.PI) / 4) },
    { title: "toward camera 120", frames: cycle(120, 0) },
  ],
  "start-stop": [
    { title: "start (every 0.05s)", frames: sequence([{ t0: 0, t1: 9, from: 0, speed: 430, heading: Math.PI / 2, ramp: 0.17 }], 0.05, 0.8) },
    { title: "stop", frames: sequence([{ t0: 0, t1: 0.5, from: 430, speed: 430, heading: Math.PI / 2 }, { t0: 0.5, t1: 9, from: 430, speed: 0, heading: Math.PI / 2, ramp: 0.12 }], 0.05, 1.3).slice(8) },
  ],
  idle: [
    { title: "standing still: breathing, a glance, then (6 s) a yawn and stretch; every 0.4 s", frames: sequence([{ t0: 0, t1: 99, from: 0, speed: 0, heading: 0 }], 0.4, 8.4).slice(0, 11) },
    { title: "... continued", frames: sequence([{ t0: 0, t1: 99, from: 0, speed: 0, heading: 0 }], 0.4, 8.4).slice(11, 21) },
  ],
  turns: [
    { title: "run right then reverse left", frames: sequence([{ t0: 0, t1: 0.9, from: 430, speed: 430, heading: Math.PI / 2 }, { t0: 0.9, t1: 9, from: 430, speed: 430, heading: -Math.PI / 2 }], 0.05, 1.9).slice(14) },
    { title: "run right then turn toward camera", frames: sequence([{ t0: 0, t1: 0.9, from: 430, speed: 430, heading: Math.PI / 2 }, { t0: 0.9, t1: 9, from: 430, speed: 430, heading: 0 }], 0.05, 1.9).slice(14) },
  ],
};

const html = (rows) =>
  `<html><body style="margin:0;background:#efe8d2;font-family:monospace;padding:8px">` +
  rows.map((r) => `<div style="margin-bottom:6px"><div style="font-size:12px;color:#444">${r.title}</div><div style="display:flex;gap:0">${r.frames.map((f) => `<div style="width:150px;height:230px;background:#f6efd3;border-right:1px solid #e0d8bd">${f}</div>`).join("")}</div></div>`).join("") +
  `</body></html>`;

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1800, height: 800 }, deviceScaleFactor: 1 });
for (const [name, rows] of Object.entries(scenes)) {
  const maxCols = Math.max(...rows.map((r) => r.frames.length));
  await page.setViewportSize({ width: Math.max(900, maxCols * 150 + 20), height: rows.length * 252 + 20 });
  await page.setContent(html(rows));
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true });
  console.log("wrote", `${outDir}/${name}.png`);
}
await browser.close();
