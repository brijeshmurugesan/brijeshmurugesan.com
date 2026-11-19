/**
 * Model sheet: the ORIGINAL hand-drawn stick man (red) with the rig's standing pose laid over it (blue), at 10x with a
 * coordinate grid, for front, side and back. Anything that is not on top of the red drawing is a difference to fix.
 *   NODE_NO_WARNINGS=1 NODE_PATH=$(npm root -g) node scripts/rig-model-sheet.mjs [out.png]
 */
import { createRig, stepRig } from "../lib/rig.ts";
import { createRequire } from "node:module";

const out = process.argv[2] || "/tmp/rig-model-sheet.png";
const ln = (c) => `fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;

// ---- the original drawings, exactly as they were hand-written (commit eb0e30d)
const ORIGINAL = {
  front: (c) => `
    <path d="M21 52 L20 79 M20 79 H16.5" ${ln(c)}/><path d="M27 52 L28 79 M28 79 H31.5" ${ln(c)}/>
    <path d="M16.5 29 Q9.5 37 10.5 50" ${ln(c)}/><path d="M31.5 29 Q38.5 37 37.5 50" ${ln(c)}/>
    <rect x="16" y="26" width="16" height="26" rx="1.8" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="24" cy="15.5" r="10.5" fill="none" stroke="${c}" stroke-width="2"/>
    <ellipse cx="20.6" cy="15" rx="1.3" ry="1.8" fill="${c}"/><ellipse cx="27.4" cy="15" rx="1.3" ry="1.8" fill="${c}"/>
    <path d="M21.4 20.6 Q24 22.6 26.6 20.6" ${ln(c)} stroke-width="1.7"/>`,
  back: (c) => `
    <path d="M21 52 L20 79 M20 79 H16.5" ${ln(c)}/><path d="M27 52 L28 79 M28 79 H31.5" ${ln(c)}/>
    <path d="M16.5 29 Q9.5 37 10.5 50" ${ln(c)}/><path d="M31.5 29 Q38.5 37 37.5 50" ${ln(c)}/>
    <rect x="16" y="26" width="16" height="26" rx="1.8" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="24" cy="15.5" r="10.5" fill="none" stroke="${c}" stroke-width="2"/>`,
  side: (c) => `
    <path d="M24 52 V66 M24 66 V79 H29" ${ln(c)}/>
    <path d="M24 29 V39 M24 39 V49" ${ln(c)}/>
    <rect x="18" y="26" width="12" height="26" rx="1.8" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="25" cy="15.5" r="10.5" fill="none" stroke="${c}" stroke-width="2"/>
    <ellipse cx="30.4" cy="15" rx="1.3" ry="1.8" fill="${c}"/>
    <path d="M29.4 20.6 Q31.6 22.4 33.4 20.4" ${ln(c)} stroke-width="1.7"/>`,
};

// ---- the rig standing still, facing front / back / right
function rigPose(yaw, c) {
  const S = createRig();
  S.yaw = yaw;
  S.view = Math.round(yaw / (Math.PI / 2) + 4) % 4; // settle in the matching view
  let o;
  for (let i = 0; i < 90; i++) { S.t = 0; o = stepRig(S, { dt: 1 / 60, speed: 0, vmax: 430, accel: 0, heading: yaw, idle: 0.3 }); } // t held at 0: no idle sway
  const eyes = o.face.vis > 0.02 ? o.face.eyes.map((e) => `<ellipse cx="${e[0]}" cy="${e[1]}" rx="${o.face.eyeRx}" ry="${o.face.eyeRy}" fill="${c}"/>`).join("") +
    `<path transform="translate(${o.face.mouth[0]} ${o.face.mouth[1]}) scale(${o.face.mouthSx} 1)" d="M-2.6 0Q0 2 2.6 0" ${ln(c)} stroke-width="1.7"/>` : "";
  return `<path d="${o.legs[0]}" ${ln(c)}/><path d="${o.legs[1]}" ${ln(c)}/><path d="${o.arms[0]}" ${ln(c)}/><path d="${o.arms[1]}" ${ln(c)}/>
    <path d="${o.torso}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${o.head.cx}" cy="${o.head.cy}" r="10.5" fill="none" stroke="${c}" stroke-width="2"/>${eyes}`;
}

const Z = 10; // pixels per unit
function grid() {
  let g = "";
  for (let x = 0; x <= 48; x += 2) g += `<line x1="${x}" y1="0" x2="${x}" y2="84" stroke="${x % 10 === 0 ? "#bfb68f" : "#e6dfc3"}" stroke-width="${x % 10 === 0 ? 0.12 : 0.07}"/>`;
  for (let y = 0; y <= 84; y += 2) g += `<line x1="0" y1="${y}" x2="48" y2="${y}" stroke="${y % 10 === 0 ? "#bfb68f" : "#e6dfc3"}" stroke-width="${y % 10 === 0 ? 0.12 : 0.07}"/>`;
  for (let x = 0; x <= 48; x += 10) g += `<text x="${x + 0.3}" y="2.6" font-size="2.2" fill="#8a7a55" font-family="monospace">${x}</text>`;
  for (let y = 10; y <= 80; y += 10) g += `<text x="0.3" y="${y - 0.4}" font-size="2.2" fill="#8a7a55" font-family="monospace">${y}</text>`;
  return g;
}
const panel = (title, orig, rig) =>
  `<div style="display:inline-block;margin:6px"><div style="font:600 13px monospace;margin:2px 0">${title}</div>` +
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 84" width="${48 * Z}" height="${84 * Z}" style="background:#fbf8ec">${grid()}<g opacity=".85">${orig}</g><g opacity=".85">${rig}</g></svg></div>`;

const html = `<body style="margin:6px;background:#efe8d2"><div style="font:13px monospace;margin:4px">ORIGINAL (red) with the rig's standing pose (blue) on top. Grid every 2 units, bold every 10. viewBox 48 x 84, 10 px per unit.</div>` +
  panel("FRONT", ORIGINAL.front("#d33"), rigPose(0, "#27c")) +
  panel("SIDE (facing right)", ORIGINAL.side("#d33"), rigPose(Math.PI / 2, "#27c")) +
  panel("BACK", ORIGINAL.back("#d33"), rigPose(Math.PI, "#27c")) + `</body>`;

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1560, height: 900 } });
await page.setContent(html);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log("wrote", out);
