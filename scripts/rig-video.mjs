/**
 * Renders the character's motion as a 60 fps video, straight from the rig (the same code the site runs), so it can be judged
 * as motion rather than as stills: standing, running right / down / left / up, a diagonal, a slow walk, a stop, a yawn.
 *   NODE_PATH=$(npm root -g) node scripts/rig-video.mjs [out.mp4]      (needs Playwright and ffmpeg)
 */
import { createRig, stepRig } from "../lib/rig.ts";
import { createRequire } from "node:module";
import { mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";

const out = process.argv[2] || "/tmp/rig-video.mp4";
const W = 1280;
const H = 720;
const FPS = 60;
const SPEED = 430;
const ACC = 2600;
const ACC_TURN = 5200;
const DEC = 3400;
const K = 3.2; // screen pixels per world pixel
const UNIT = 100 / 84; // world pixels per svg unit
const P = "#1d1b16";
const PAPER = "#fffdf6";
const ln = `fill="none" stroke="${P}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;

// ---- what the player does, second by second (a stick: x right, y down; slow = Shift walk)
const SCRIPT = [
  [0, 3.0, 0, 0, "standing: breathing, a glance"],
  [3.0, 5.6, 1, 0, "run right"],
  [5.6, 7.0, 0, 0, "stop"],
  [7.0, 9.2, 0, 1, "run toward the camera"],
  [9.2, 11.4, -1, 0, "run left"],
  [11.4, 13.6, 0, -1, "run away from the camera"],
  [13.6, 16.0, 0.7071, 0.7071, "diagonal"],
  [16.0, 18.6, 1, 0, "run right", 0.55],
  [18.6, 21.4, 1, 0, "walk right (Shift)", 0.4],
  [21.4, 23.0, 0, 0, "stop"],
  [23.0, 24.6, -1, 0, "run left"],
  [24.6, 25.4, 1, 0, "reverse: right"],
  [25.4, 26.0, 0, 1, "quick turns: down"],
  [26.0, 26.6, -1, 0, "left"],
  [26.6, 27.2, 0, -1, "up"],
  [27.2, 27.8, 1, 0, "right"],
  [27.8, 28.4, 0.7071, 0.7071, "diagonal"],
  [28.4, 29.0, -0.7071, 0.7071, "diagonal"],
  [29.0, 30.6, 0, 0, "stop"],
  [30.6, 41.0, 0, 0, "standing still: breathing, glances, a yawn and stretch"],
];

const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };

function world(camX, camY) {
  // a quiet map: pale roads, neutral blocks, the odd park and pond
  const cell = 360;
  const x0 = Math.floor((camX - W / 2 / K) / cell) - 1;
  const x1 = Math.floor((camX + W / 2 / K) / cell) + 1;
  const y0 = Math.floor((camY - H / 2 / K) / cell) - 1;
  const y1 = Math.floor((camY + H / 2 / K) / cell) + 1;
  let s = "";
  for (let gx = x0; gx <= x1; gx++)
    for (let gy = y0; gy <= y1; gy++) {
      const r = hash(gx, gy);
      const x = gx * cell + 50 + hash(gx, gy + 7) * 30;
      const y = gy * cell + 50 + hash(gx + 3, gy) * 30;
      const w = 160 + hash(gx + 5, gy + 1) * 110;
      const h = 150 + hash(gx + 9, gy + 4) * 110;
      const fill = r < 0.16 ? "#a9dd7f" : r < 0.22 ? "#5fb3f0" : r < 0.6 ? "#ddd3b2" : "#d6cba6";
      const stroke = r < 0.16 ? "#6cbc45" : r < 0.22 ? "#3b96e0" : "#c7bb93";
      s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r < 0.22 ? 40 : 6}" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`;
    }
  return `<g transform="translate(${W / 2} ${H * 0.66}) scale(${K}) translate(${-camX} ${-camY})"><rect x="${camX - 2000}" y="${camY - 2000}" width="4000" height="4000" fill="#fbf6e6"/>${s}</g>`;
}

function figure(o) {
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
          `<g transform="translate(${o.face.mouth[0].toFixed(2)} ${o.face.mouth[1].toFixed(2)}) scale(${o.face.mouthSx.toFixed(2)} 1)">` +
          `<path d="M-2.6 0Q0 2 2.6 0" ${ln} stroke-width="1.7" opacity="${o.mouth.smile.toFixed(2)}"/>` +
          `<path transform="translate(0 ${(-0.8 * (1 - (0.25 + 0.75 * o.mouth.open))).toFixed(2)}) scale(1 ${(0.25 + 0.75 * o.mouth.open).toFixed(2)})" d="M-3 -0.7Q0 -1.1 3 -0.7Q2.4 4.3 0 4.3Q-2.4 4.3 -3 -0.7Z" fill="${P}" stroke="${P}" stroke-width="1.2" stroke-linejoin="round" opacity="${o.mouth.wide.toFixed(2)}"/></g></g>`
        : ""),
  };
  const k = K * UNIT;
  // the figure's feet (24, 79) sit at the screen anchor
  return `<g transform="translate(${W / 2} ${H * 0.66}) scale(${k}) translate(-24 -79)">` +
    `<ellipse cx="${24 + o.shadow.dx}" cy="79.5" rx="${o.shadow.rx.toFixed(1)}" ry="3.4" fill="${P}" opacity="${o.shadow.opacity.toFixed(2)}"/>` +
    o.order.map((id) => parts[id]).join("") + `</g>`;
}

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const frames = "/tmp/rig-video-frames";
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(`<body style="margin:0;background:#fbf6e6"><div id="c" style="width:${W}px;height:${H}px"></div></body>`);

const rig = createRig();
const v = { x: 0, y: 0 };
const pos = { x: 600, y: 600 };
let prevSpeed = 0;
let lastActive = 0;
const total = SCRIPT[SCRIPT.length - 1][1];
const dt = 1 / FPS;
let n = 0;
for (let t = 0; t < total; t += dt, n++) {
  const seg = SCRIPT.find((s) => t >= s[0] && t < s[1]) || SCRIPT[SCRIPT.length - 1];
  const [, , sx, sy, label, sc] = seg;
  const len = Math.hypot(sx, sy);
  const scale = sc ?? 1;
  const want = len > 0 ? SPEED * scale : 0;
  const wvx = len > 0 ? (sx / len) * want : 0;
  const wvy = len > 0 ? (sy / len) * want : 0;
  const cs = Math.hypot(v.x, v.y);
  const ex = wvx - v.x;
  const ey = wvy - v.y;
  const el = Math.hypot(ex, ey);
  const turning = el > Math.abs(want - cs) + 60;
  const rate = (turning ? ACC_TURN : want < cs - 1 ? DEC : ACC) * dt;
  if (el <= rate || el < 1e-6) { v.x = wvx; v.y = wvy; } else { v.x += (ex / el) * rate; v.y += (ey / el) * rate; }
  pos.x += v.x * dt;
  pos.y += v.y * dt;
  const speed = Math.hypot(v.x, v.y);
  if (len > 0 || speed > 12) lastActive = t;
  const o = stepRig(rig, { dt, speed, vmax: SPEED, accel: (speed - prevSpeed) / dt, heading: len > 0 ? Math.atan2(sx, sy) : Math.atan2(v.x, v.y), idle: t - lastActive }); // he faces where you steer, as in the game
  prevSpeed = speed;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${world(pos.x, pos.y)}${figure(o)}` +
    `<text x="24" y="${H - 24}" font-family="monospace" font-size="22" fill="#1d1b16" opacity=".75">${label}  ·  ${Math.round(speed)} px/s</text></svg>`;
  await page.evaluate((h) => { document.getElementById("c").innerHTML = h; }, svg);
  await page.screenshot({ path: `${frames}/f${String(n).padStart(5, "0")}.png` });
  if (n % 120 === 0) console.log(`  ${t.toFixed(1)} s / ${total} s`);
}
await browser.close();
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", `${frames}/f%05d.png`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", out]);
rmSync(frames, { recursive: true, force: true });
console.log("wrote", out);
