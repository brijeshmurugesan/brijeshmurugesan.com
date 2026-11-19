/**
 * Diagnostics for the stick-man rig: drives it the way the game does and measures what makes motion look odd.
 *   NODE_NO_WARNINGS=1 NODE_PATH=$(npm root -g) node scripts/rig-diagnose.mjs [outDir]
 *
 * Scenarios: clean keyboard input and a model of a real thumb on the touch joystick (tremor, slow drift, frame-time
 * jitter). Measures: facing jitter, face sliding, speed/cadence jitter, hands entering the face, mouth flips,
 * foot sliding while standing, head versus hip bounce, per-frame limb jumps. Writes plots as PNG.
 */
import { createRig, stepRig } from "../lib/rig.ts";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const outDir = process.argv[2] || "/tmp/rig-diagnose";
mkdirSync(outDir, { recursive: true });

const SPEED = 430;
const ACC = 2600;
const ACC_TURN = 5200;
const DEC = 3400;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- deterministic noise
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

// ---------- the game's pipeline, as it is now (copied from components/World.tsx)
function makeGame() {
  return { v: { x: 0, y: 0 }, rig: createRig(), prevSpeed: 0, t: 0, lastActive: 0, jf: { x: 0, y: 0 }, on: false };
}
function stepGame(G, dt, stick) {
  let dx = 0;
  let dy = 0;
  let scale = 1;
  // the touch stick conditioning from components/World.tsx: a firmer push to start than to keep going, and a light low-pass
  const jm = Math.hypot(stick.x, stick.y);
  if (jm > (G.on ? 0.16 : 0.26)) {
    if (!G.on) { G.jf.x = stick.x; G.jf.y = stick.y; } else { const k = 1 - Math.exp(-dt / 0.06); G.jf.x += (stick.x - G.jf.x) * k; G.jf.y += (stick.y - G.jf.y) * k; }
    G.on = true;
  } else { G.on = false; G.jf.x = 0; G.jf.y = 0; }
  if (G.on) {
    dx = G.jf.x;
    dy = G.jf.y;
    scale = 0.3 + 0.7 * clamp((Math.hypot(dx, dy) - 0.26) / 0.5, 0, 1);
  }
  const len = Math.hypot(dx, dy);
  const want = len > 0 ? SPEED * scale : 0;
  const wvx = len > 0 ? (dx / len) * want : 0;
  const wvy = len > 0 ? (dy / len) * want : 0;
  const v = G.v;
  const cs = Math.hypot(v.x, v.y);
  const ex = wvx - v.x;
  const ey = wvy - v.y;
  const el = Math.hypot(ex, ey);
  const turning = el > Math.abs(want - cs) + 60;
  const rate = (turning ? ACC_TURN : want < cs - 1 ? DEC : ACC) * dt;
  if (el <= rate || el < 1e-6) { v.x = wvx; v.y = wvy; } else { v.x += (ex / el) * rate; v.y += (ey / el) * rate; }
  const speed = Math.hypot(v.x, v.y);
  const moving = len > 0 || speed > 12;
  G.t += dt;
  if (moving) G.lastActive = G.t;
  const out = stepRig(G.rig, { dt, speed, vmax: SPEED, accel: (speed - G.prevSpeed) / Math.max(dt, 0.001), heading: len > 0 ? Math.atan2(dx, dy) : Math.atan2(v.x, v.y), idle: G.t - G.lastActive });
  G.prevSpeed = speed;
  return { out, speed, moving, S: G.rig };
}

// ---------- input scenarios
function scenario(name, seed = 7) {
  const r = rng(seed);
  let tremX = 0;
  let tremY = 0;
  const tremor = (amp) => {
    // low-passed gaussian: roughly a 7-10 Hz physiological tremor plus slower wander
    tremX += (gauss(r) * amp - tremX) * 0.35;
    tremY += (gauss(r) * amp - tremY) * 0.35;
    return [tremX, tremY];
  };
  switch (name) {
    case "keyboard-right": return () => ({ x: 1, y: 0 });
    case "keyboard-down": return () => ({ x: 0, y: 1 });
    case "keyboard-diagonal": return () => ({ x: 0.7071, y: 0.7071 });
    case "stick-steady-right": return () => { const [a, b] = tremor(0.05); return { x: 0.9 + a, y: 0.08 + b }; };
    case "stick-diagonal": return () => { const [a, b] = tremor(0.05); return { x: 0.62 + a, y: 0.62 + b }; };
    case "stick-circle": return (t) => { const [a, b] = tremor(0.04); const ang = (t / 8) * Math.PI * 2; return { x: Math.sin(ang) * 0.9 + a, y: Math.cos(ang) * 0.9 + b }; };
    case "stick-deadzone-edge": return () => { const [a, b] = tremor(0.045); return { x: 0.25 + a, y: 0.02 + b }; };
    case "stick-lazy-push": return () => { const [a, b] = tremor(0.05); return { x: 0.45 + a, y: 0.2 + b }; };
    default: throw new Error(name);
  }
}

function simulate(name, seconds = 6, { warm = 0, jitterDt = true, seed = 7 } = {}) {
  const G = makeGame();
  G.t = 20; // pretend we have been on the page a while
  G.lastActive = 20;
  const inputAt = scenario(name, seed);
  const r = rng(seed + 100);
  const frames = [];
  let t = 0;
  while (t < seconds) {
    let dt = 1 / 60;
    if (jitterDt) dt += (r() - 0.5) * 0.006 + (r() < 0.01 ? 1 / 60 : 0); // frame pacing wobble and the odd dropped frame
    const stick = inputAt(t);
    const res = stepGame(G, dt, stick);
    t += dt;
    if (t >= warm) frames.push({ t, dt, stick, ...res, yaw: G.rig.yaw, gait: G.rig.gait, n: G.rig.n, phase: G.rig.phase });
  }
  return frames;
}

// ---------- measurements
const unwrap = (arr) => { const o = [arr[0]]; for (let i = 1; i < arr.length; i++) { let d = arr[i] - arr[i - 1]; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); o.push(o[i - 1] + d); } return o; };
const std = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
const rms = (a) => Math.sqrt(a.reduce((x, y) => x + y * y, 0) / a.length);
function armClearance(f) {
  return f.out.joints.headClear;
}
const mouthState = (f) => { const m = f.out.mouth; return m.wide > m.smile ? "open" : "smile"; }; // the dominant mouth shape

function report(name, frames, { steadyFrom = 1.5 } = {}) {
  const steady = frames.filter((f) => f.t > steadyFrom);
  const yaw = unwrap(steady.map((f) => f.yaw));
  const dts = steady.map((f) => f.dt);
  const yawAcc = [];
  for (let i = 1; i < yaw.length - 1; i++) yawAcc.push((yaw[i + 1] - 2 * yaw[i] + yaw[i - 1]) / (dts[i] * dts[i]));
  const eyeX = steady.map((f) => f.out.face.eyes[0][0] - f.out.head.cx);
  const clear = steady.map(armClearance);
  const flips = (() => { let n = 0; for (let i = 1; i < frames.length; i++) if (mouthState(frames[i]) !== mouthState(frames[i - 1])) n++; return n; })();
  const cad = []; for (let i = 1; i < steady.length; i++) cad.push(((steady[i].phase - steady[i - 1].phase + 1.5) % 1 - 0.5) / steady[i].dt);
  const hipUp = steady.map((f) => f.out.joints.hipUp);
  const headY = steady.map((f) => f.out.head.cy);
  const pp = (a) => Math.max(...a) - Math.min(...a);
  let jump = 0; let prev = null;
  for (const f of steady) {
    const cur = [...f.out.joints.legs[0], ...f.out.joints.legs[1], ...f.out.joints.arms[0], ...f.out.joints.arms[1]];
    if (prev) for (let k = 0; k < cur.length; k++) jump = Math.max(jump, Math.hypot(cur[k][0] - prev[k][0], cur[k][1] - prev[k][1]));
    prev = cur;
  }
  console.log(`\n${name}`);
  console.log(`  facing: span ${((Math.max(...yaw) - Math.min(...yaw)) * 57.3).toFixed(1)} deg, jitter ${rms(yawAcc).toFixed(0)} rad/s^2, face slides ${std(eyeX).toFixed(2)} u (std)`);
  console.log(`  speed: mean n ${(steady.reduce((a, f) => a + f.n, 0) / steady.length).toFixed(2)}, std ${std(steady.map((f) => f.n)).toFixed(3)}; cadence std ${std(cad).toFixed(3)} cycles/s`);
  console.log(`  arms vs face: closest ${Math.min(...clear).toFixed(1)} u, ${((100 * clear.filter((c) => c < 1).length) / clear.length).toFixed(0)}% of frames touching/overlapping the head`);
  let maxMouthStep = 0;
  for (let i = 1; i < frames.length; i++) maxMouthStep = Math.max(maxMouthStep, Math.abs(frames[i].out.mouth.wide - frames[i - 1].out.mouth.wide));
  console.log(`  mouth: dominant shape changes ${flips}, largest change in one frame ${maxMouthStep.toFixed(2)} (1 = a pop)`);
  console.log(`  bounce: hip ${pp(hipUp).toFixed(1)} u, head ${pp(headY).toFixed(1)} u; largest limb jump ${jump.toFixed(1)} u/frame`);
  return { yaw, clear, steady };
}

console.log("=== Rig diagnostics (current behaviour) ===");
const results = {};
for (const sc of ["keyboard-right", "keyboard-down", "keyboard-diagonal", "stick-steady-right", "stick-diagonal", "stick-circle", "stick-deadzone-edge", "stick-lazy-push"]) {
  results[sc] = report(sc, simulate(sc, 7));
}

// foot sliding while standing, over 9 s
{
  const G = makeGame();
  G.t = 20; G.lastActive = 0; // idle for a long time
  const pos = [[], []];
  for (let i = 0; i < 60 * 9; i++) {
    const res = stepGame(G, 1 / 60, { x: 0, y: 0 });
    for (const s of [0, 1]) pos[s].push([res.out.joints.legs[s][2][0], res.out.joints.legs[s][2][1]]);
  }
  const range = (arr, k) => Math.max(...arr.map((p) => p[k])) - Math.min(...arr.map((p) => p[k]));
  console.log("\nstanding still for 9 s");
  console.log(`  left foot moves ${range(pos[0], 0).toFixed(2)} x ${range(pos[1 - 1], 1).toFixed(2)} u, right foot ${range(pos[1], 0).toFixed(2)} x ${range(pos[1], 1).toFixed(2)} u (should be ~0: feet stay planted)`);
}

// ---------- plots: hand paths against the head, and time series
const bySpeed = {};
for (const sp of [120, 200, 300, 430]) {
  const G = makeGame(); G.t = 20; G.lastActive = 20;
  const pts = [];
  for (let i = 0; i < 60 * 3; i++) {
    const res = stepGame(G, 1 / 60, { x: sp / SPEED > 0.99 ? 1 : 0.22 + ((sp / SPEED - 0.3) / 0.7) * 0.5 + 0.22 * 0, y: 0 });
    if (i > 60 * 1.5) pts.push(res);
  }
  bySpeed[sp] = pts;
}
// profile run: use yaw heading right (x>0): world x maps to yaw pi/2 automatically
const svgParts = [];
let ox = 0;
for (const [sp, pts] of Object.entries(bySpeed)) {
  const lines = [];
  const col = ["#d33", "#36c"];
  for (let a = 0; a < 2; a++) {
    const path = pts.map((p) => `${p.out.joints.arms[a][2][0].toFixed(2)},${p.out.joints.arms[a][2][1].toFixed(2)}`).join(" ");
    lines.push(`<polyline points="${path}" fill="none" stroke="${col[a]}" stroke-width="0.6" opacity=".9"/>`);
    const el = pts.map((p) => `${p.out.joints.arms[a][1][0].toFixed(2)},${p.out.joints.arms[a][1][1].toFixed(2)}`).join(" ");
    lines.push(`<polyline points="${el}" fill="none" stroke="${col[a]}" stroke-width="0.4" stroke-dasharray="1.2 1.2" opacity=".7"/>`);
  }
  svgParts.push(`<g transform="translate(${ox} 0)"><rect x="-12" y="0" width="60" height="86" fill="#f6efd3"/>` +
    pts.filter((_, i) => i % 6 === 0).map((p) => `<circle cx="${p.out.head.cx}" cy="${p.out.head.cy}" r="10.5" fill="none" stroke="#999" stroke-width=".25"/>`).join("") +
    lines.join("") + `<text x="-10" y="6" font-size="4" font-family="monospace">hand (solid) & elbow (dashed) paths, ${sp} px/s</text></g>`);
  ox += 62;
}
const hands = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 0 ${ox} 86" width="${ox * 6}" height="${86 * 6}">${svgParts.join("")}</svg>`;
writeFileSync(`${outDir}/hand-paths.svg`, hands);

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: ox * 6, height: 86 * 6 } });
await page.setContent(`<body style="margin:0">${hands}</body>`);
await page.screenshot({ path: `${outDir}/hand-paths.png` });
await browser.close();
console.log(`\nplots: ${outDir}/hand-paths.png`);
