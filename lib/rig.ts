/**
 * Procedural stick-man rig. Pure maths, no DOM: feed it speed, heading and time, get back the paths to draw.
 *
 * The figure is a tiny 3D skeleton (hips, knees, ankles, shoulders, elbows, head) projected onto the screen, so it can
 * face any direction and turn smoothly instead of switching between a few drawn views. Legs use two-bone IK against
 * ground-fixed foot targets, so a planted foot stays planted while the body moves over it. The gait itself (cadence,
 * stance time, flight phase, pelvis bob, lean, arm swing, elbow bend) is a function of how fast the figure is moving, so
 * a start is a few small quick steps, a sprint is long leaping strides, and everything in between blends continuously.
 *
 * Units are the character's SVG units (viewBox 0 0 48 84). Screen x runs right, "toward the camera" is down the screen.
 * Keep this file to erasable TypeScript so it can also be run directly by Node for tests.
 */

export const PX_PER_UNIT = 100 / 84; // sprite pixels per SVG unit

export const BODY = {
  floor: 79, // y of the foot line while planted
  cx: 24, // x of the body centre
  hip: 27, // standing hip height above the floor line
  thigh: 13.55,
  shin: 13.55,
  foot: 5,
  hipLat: 3,
  shoulderLat: 7.5,
  torso: 26,
  shoulderDrop: 3,
  halfW: 8, // torso half width seen from the front
  halfD: 6, // torso half thickness seen from the side
  head: 10.5,
  upper: 10.5,
  fore: 10.5,
};

export const KZ = 0.44; // how much "toward the camera" lowers a point on screen (a camera looking down about 25 degrees)
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const fract = (x: number) => x - Math.floor(x);
const wrapPi = (a: number) => a - TAU * Math.floor((a + Math.PI) / TAU);
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const r2 = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------------------------------------------------------------
// gait table: values at normalised speed 0.10 / 0.30 / 0.60 / 1.00 (0 = still, 1 = full run)
// ---------------------------------------------------------------------------------------------------------------------
const KEYS = [0.1, 0.3, 0.6, 1.0];
const G = {
  fs: [2.5, 3.2, 3.7, 4.1], // steps per second
  hTd: [26.4, 25.0, 23.4, 22.2], // hip height at touchdown
  dip: [0.4, 1.4, 2.0, 2.4], // hip drops this much in mid-stance when running
  lift: [0.0, 0.7, 1.4, 2.0], // hip rises this much in the flight phase
  rise: [0.8, 0.4, 0.0, 0.0], // walking: hip rises in mid-step
  lean: [2, 7, 14, 21], // forward lean, degrees
  arm: [20, 36, 48, 56], // arm swing amplitude
  armBias: [3, 9, 17, 22], // arms ride a little forward of vertical
  elbow: [18, 52, 80, 94], // mean elbow bend
  elbowAmp: [8, 16, 24, 28],
  clear: [3.0, 6.5, 10.5, 12.5], // how high the swing foot lifts
  sway: [1.0, 1.1, 1.0, 0.7], // pelvis shifts over the planted foot
  toeOut: [30, 18, 9, 5], // feet point outward at rest, forward when running
  pTwist: [3, 4, 5, 6], // pelvis yaw swing
  sTwist: [5, 8, 11, 13], // shoulders counter-rotate
};
function table(n: number, vals: number[]): number {
  if (n <= KEYS[0]) return vals[0];
  for (let i = 1; i < KEYS.length; i++) {
    if (n <= KEYS[i]) {
      const t = (n - KEYS[i - 1]) / (KEYS[i] - KEYS[i - 1]);
      return lerp(vals[i - 1], vals[i], t * t * (3 - 2 * t));
    }
  }
  return vals[vals.length - 1];
}

// ---------------------------------------------------------------------------------------------------------------------
// types
// ---------------------------------------------------------------------------------------------------------------------
export interface RigState {
  phase: number; // gait cycle 0..1 (left leg touches down at 0, right at 0.5)
  yaw: number; // body yaw: 0 faces the camera, +PI/2 faces screen-right, PI faces away
  yawHold: number;
  headRel: number; // head yaw relative to the body
  glanceT: number;
  glanceTarget: number;
  lean: number;
  leanV: number;
  roll: number;
  gait: number; // 0 idle .. 1 gait, smoothed
  n: number; // smoothed normalised speed
  t: number;
  idleFor: number;
  breath: number;
  tired: number;
  prevPhase: number;
  prevPelvis: number;
  stretchT: number; // seconds into the yawn-and-stretch, -1 when not stretching
  stretched: boolean; // already stretched during this idle spell
}

export interface RigIn {
  dt: number;
  speed: number; // world px/s
  vmax: number; // px/s at full run
  accel: number; // px/s^2 along the direction of travel (negative when braking)
  heading: number; // yaw of travel direction
  idle?: number; // seconds since the player last did anything (the game's own clock); defaults to "since last movement"
}

export type V2 = [number, number];

export interface RigOut {
  legs: [string, string]; // character's left, right
  arms: [string, string];
  torso: string;
  head: { cx: number; cy: number };
  face: { vis: number; eyes: [V2, V2]; eyeRx: number; eyeRy: number; mouth: V2; mouthSx: number };
  /** draw order, far to near. 'body' is the torso with the head on it. */
  order: ("legL" | "legR" | "armL" | "armR" | "body")[];
  shadow: { rx: number; opacity: number; dx: number };
  expr: "smile" | "o" | "wide";
  step: { side: 0 | 1; x: number; y: number; n: number; bx: number; by: number } | null; // a foot touched down this frame (bx, by: which way dust drifts)
  /** joints for tests: hip, knee, ankle, toe / shoulder, elbow, wrist, in screen space with depth */
  joints: { legs: [number[][], number[][]]; arms: [number[][], number[][]]; stance: [boolean, boolean]; hipUp: number; sigma: number; delta: number };
}

export function createRig(): RigState {
  return {
    phase: 0,
    yaw: 0,
    yawHold: 0,
    headRel: 0,
    glanceT: 2.2,
    glanceTarget: 0,
    lean: 0,
    leanV: 0,
    roll: 0,
    gait: 0,
    n: 0,
    t: 0,
    idleFor: 0,
    breath: 0,
    tired: 0,
    prevPhase: 0,
    prevPelvis: BODY.hip,
    stretchT: -1,
    stretched: false,
  };
}

/** Put the rig back to a calm, camera-facing, standing pose (used when a scripted animation takes over). */
export function resetRig(S: RigState) {
  Object.assign(S, createRig(), { t: Number.isFinite(S.t) ? S.t : 0 });
}

// ---------------------------------------------------------------------------------------------------------------------
// geometry helpers
// ---------------------------------------------------------------------------------------------------------------------
interface P3 {
  x: number;
  y: number;
  z: number;
}
/** local (lat = character's right, up from the floor, fwd) -> screen. yaw 0 faces the camera. */
function proj(lat: number, up: number, fwd: number, yaw: number): P3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const wz = s * lat + c * fwd;
  return { x: BODY.cx - c * lat + s * fwd, y: BODY.floor - up + KZ * wz, z: wz };
}

/** two-bone IK in the sagittal plane; the knee always bends forward. Target relative to the hip: (fwd, up). */
function ik2(ax: number, ay: number, l1: number, l2: number): { kx: number; ky: number; ax: number; ay: number } {
  let d = Math.hypot(ax, ay);
  const dmax = l1 + l2 - 1e-3;
  if (d > dmax) {
    const k = dmax / d;
    ax *= k;
    ay *= k;
    d = dmax;
  }
  if (d < 1e-3) d = 1e-3;
  const a = Math.atan2(ay, ax);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return { kx: l1 * Math.cos(a + A), ky: l1 * Math.sin(a + A), ax, ay };
}

/** rounded polygon path (corner radius r) */
function roundPoly(pts: V2[], r: number): string {
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const v1: V2 = [p0[0] - p1[0], p0[1] - p1[1]];
    const v2: V2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(v1[0], v1[1]) || 1;
    const l2 = Math.hypot(v2[0], v2[1]) || 1;
    const k1 = Math.min(r, l1 / 2) / l1;
    const k2 = Math.min(r, l2 / 2) / l2;
    const a: V2 = [p1[0] + v1[0] * k1, p1[1] + v1[1] * k1];
    const b: V2 = [p1[0] + v2[0] * k2, p1[1] + v2[1] * k2];
    d += `${i === 0 ? "M" : "L"}${r2(a[0])} ${r2(a[1])}Q${r2(p1[0])} ${r2(p1[1])} ${r2(b[0])} ${r2(b[1])}`;
  }
  return d + "Z";
}

// ---------------------------------------------------------------------------------------------------------------------
// the step
// ---------------------------------------------------------------------------------------------------------------------
export function stepRig(S: RigState, inp: RigIn): RigOut {
  // never let one bad frame (a negative or missing time step, a NaN speed) poison the state for good
  const fin = (v: number) => (Number.isFinite(v) ? v : 0);
  inp = { dt: fin(inp.dt), speed: Math.max(0, fin(inp.speed)), vmax: inp.vmax > 0 ? inp.vmax : 1, accel: fin(inp.accel), heading: fin(inp.heading), idle: inp.idle === undefined ? undefined : Math.max(0, fin(inp.idle)) };
  if (![S.phase, S.yaw, S.yawHold, S.headRel, S.lean, S.leanV, S.roll, S.gait, S.n, S.t, S.breath, S.tired].every(Number.isFinite)) resetRig(S);
  const dt = clamp(inp.dt, 0, 0.05);
  const B = BODY;
  S.t += dt;

  const nRaw = clamp(inp.speed / inp.vmax, 0, 1);
  if (inp.idle !== undefined) S.idleFor = inp.idle;
  else if (inp.speed > 8) S.idleFor = 0;
  else S.idleFor += dt;
  if (S.idleFor < 1) {
    S.stretchT = -1;
    S.stretched = false;
  }
  // a few seconds before dozing off: a big yawn and stretch
  if (!S.stretched && S.idleFor > 5.8 && S.gait < 0.05) {
    S.stretchT = 0;
    S.stretched = true;
  }
  if (S.stretchT >= 0) {
    S.stretchT += dt;
    if (S.stretchT > 2.4) S.stretchT = -1;
  }
  // 0 -> 1 over 0.7 s, held (with a tremble), then back down by 2.4 s
  const st = S.stretchT;
  const stretch = st < 0 ? 0 : st < 0.7 ? sstep(0, 0.7, st) : st < 1.5 ? 1 - 0.03 * Math.sin((st - 0.7) * 24) : 1 - sstep(1.5, 2.4, st);

  // how much of the gait is showing (0 = standing)
  // The gait follows a "visual speed" that catches up fast but lets go slowly, so a hard stop settles over about a
  // third of a second (small braking steps) instead of snapping from a stride to standing.
  S.n += (nRaw - S.n) * (1 - Math.exp(-dt * (nRaw > S.n ? 26 : 7.5)));
  S.gait += (sstep(0.03, 0.12, S.n) - S.gait) * (1 - Math.exp(-dt * 14));
  const w = S.gait;
  const n = Math.max(S.n, 0.1);
  const vu = (S.n * inp.vmax) / PX_PER_UNIT; // visual speed in units per second

  const fs = table(n, G.fs);
  if (w > 0.001) S.phase = fract(S.phase + (dt * fs) / 2);
  const phase = S.phase;

  // ---- facing: follow the direction of travel; settle to face the camera after a pause
  let yawT: number;
  if (inp.speed > 14) {
    yawT = inp.heading;
    S.yawHold = inp.heading;
  } else yawT = S.idleFor > 1.1 ? 0 : S.yawHold;
  const kTurn = inp.speed > 14 ? 15 : 5.5;
  const dYaw = wrapPi(yawT - S.yaw);
  const maxTurn = 16 * dt; // never faster than ~900 degrees a second
  S.yaw = wrapPi(S.yaw + clamp(dYaw * (1 - Math.exp(-dt * kTurn)), -maxTurn, maxTurn));
  const turnRate = inp.speed > 14 ? dYaw * kTurn : 0;
  S.roll += (clamp(-turnRate * 0.01 * nRaw, -0.12, 0.12) - S.roll) * (1 - Math.exp(-dt * 8));

  // ---- lean (a spring): into the run, into acceleration, back when braking
  const leanBase = table(n, G.lean) * DEG * w;
  const leanT = leanBase + clamp(inp.accel / 2600, -1.4, 1.4) * 9 * DEG * (0.35 + 0.65 * w) - 7 * DEG * stretch;
  const om = 18;
  S.leanV += (om * om * (leanT - S.lean) - 2 * om * S.leanV) * dt;
  S.lean += S.leanV * dt;

  // ---- breathing: faster and deeper after a hard run
  S.tired = clamp(S.tired + dt * (nRaw > 0.45 ? 0.3 * nRaw : -0.16), 0, 1);
  S.breath += dt * TAU * lerp(0.28, 0.85, S.tired);
  const breathe = Math.sin(S.breath) * lerp(0.03, 0.07, S.tired) * (1 - 0.7 * w);

  // ---- stride: how far a planted foot travels, and for how long
  const Lmax = (B.thigh + B.shin) * 0.985;
  const hTdIdeal = table(n, G.hTd);
  const dReach = Math.sqrt(Math.max(1, Lmax * Lmax - hTdIdeal * hTdIdeal)) / 0.55;
  const slip = 0.3 * sstep(0.25, 0.9, n); // at speed a planted foot may creep forward a little; nobody can see it
  const sigma = clamp((dReach * fs) / (Math.max(vu, 1) * (1 - slip)), 0.3, 1.3); // stance as a fraction of one step
  const delta = (vu * sigma * (1 - slip)) / fs; // ground the stance foot covers
  const s = sigma / 2; // stance as a fraction of the whole cycle
  const xTd = 0.55 * delta;
  const hTd = Math.min(hTdIdeal, Math.sqrt(Math.max(1, Lmax * Lmax - xTd * xTd)));

  // ---- pelvis height over the step
  const psi = fract(2 * phase);
  const dipA = table(n, G.dip) * clamp((1 - sigma) / 0.35, 0, 1);
  const liftA = table(n, G.lift) * clamp((1 - sigma) / 0.35, 0, 1);
  const riseA = table(n, G.rise) * clamp((sigma - 0.9) / 0.3, 0, 1);
  let hGait: number;
  if (sigma < 1) {
    if (psi < sigma) hGait = hTd - dipA * Math.sin((Math.PI * psi) / sigma);
    else {
      const q = (psi - sigma) / (1 - sigma);
      hGait = hTd + liftA * 4 * q * (1 - q);
    }
  } else hGait = hTd + riseA * Math.sin(Math.PI * psi);

  // ---- idle life: weight shift, glances
  const idleW = 1 - w;
  const shift = Math.sin((TAU * S.t) / 6.6) * 0.9 * idleW;
  const hipUp = lerp(B.hip - 0.15 * Math.sin(S.breath), hGait, w);
  S.glanceT -= dt;
  if (S.glanceT <= 0) {
    const r = Math.sin(S.t * 12.9898) * 43758.5453;
    const pick = fract(r);
    S.glanceTarget = S.glanceTarget !== 0 ? 0 : (pick < 0.5 ? -1 : 1) * (0.35 + 0.45 * fract(r * 7.3));
    S.glanceT = S.glanceTarget !== 0 ? 0.9 + 0.9 * fract(r * 3.1) : 2.6 + 3 * fract(r * 5.7);
  }
  const lookAhead = clamp(0.3 * dYaw, -0.5, 0.5); // the head leads a turn
  const headTarget = (S.idleFor > 0.8 ? S.glanceTarget : 0) + lookAhead;
  S.headRel += (headTarget - S.headRel) * (1 - Math.exp(-dt * 8));

  // ---- twist: pelvis and shoulders counter-rotate with the stride
  const uL = fract(phase);
  const twist = Math.cos(TAU * uL);
  const yawP = S.yaw - table(n, G.pTwist) * DEG * twist * w;
  const yawS = S.yaw + table(n, G.sTwist) * DEG * twist * w;
  const sway = (-table(n, G.sway) * Math.sin(TAU * phase)) * w + shift;
  const toeOut = lerp(40, table(n, G.toeOut), w) * DEG;

  // ---- legs
  const stance: [boolean, boolean] = [false, false];
  const legPaths: string[] = [];
  const legJoints: number[][][] = [];
  const legZ: number[] = [];
  let stepEvt: RigOut["step"] = null;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const u = fract(phase + 0.5 * i);
    // gait target (ankle, relative to the floor / pelvis)
    let gx: number;
    let gy: number;
    let pitch: number;
    if (u < s) {
      const k = u / s;
      gx = xTd - delta * k;
      pitch = k < 0.25 ? lerp(-14, 0, sstep(0, 1, k / 0.25)) : k < 0.6 ? 0 : lerp(0, 34, sstep(0, 1, (k - 0.6) / 0.4));
      gy = pitch > 0 ? B.foot * Math.sin(pitch * DEG) : 0;
      stance[i] = true;
    } else {
      const q = (u - s) / (1 - s);
      const xTo = xTd - delta;
      // cubic Hermite: the foot leaves the ground still moving backward at ground speed (so it flicks back and up),
      // swings through, and lands moving backward at ground speed again (so it does not skid on touchdown)
      const swingT = (1 - s) / (fs / 2); // seconds the swing lasts
      const groundV = vu * (1 - slip); // how fast a planted foot slides back relative to the body
      const m0 = -0.65 * groundV * swingT; // leaves a little slower than it was moving: the heel goes up, not back
      const m1 = -groundV * swingT; // lands exactly at ground speed
      const q2 = q * q;
      const q3 = q2 * q;
      gx = (2 * q3 - 3 * q2 + 1) * xTo + (q3 - 2 * q2 + q) * m0 + (-2 * q3 + 3 * q2) * xTd + (q3 - q2) * m1;
      const gTo = B.foot * Math.sin(34 * DEG);
      gy = gTo * (1 - q) * (1 - q) + table(n, G.clear) * Math.pow(Math.sin(Math.PI * Math.pow(q, 0.62)), 1.3);
      pitch = lerp(34, -14, sstep(0, 1, Math.pow(q, 0.9)));
    }
    // idle target (weight shifts onto one leg, the other relaxes)
    const unload = Math.max(0, -side * Math.sin((TAU * S.t) / 6.6)) * 0.6 * idleW;
    const ix = unload * 2;
    const iy = 0;
    const ax0 = lerp(ix, gx, w);
    const ay0 = lerp(iy, gy, w);
    const rel = ik2(ax0, ay0 - hipUp, B.thigh, B.shin);
    const lat0 = side * B.hipLat + sway;
    const splay = lerp(2.5, 0, w) * DEG; // the rest stance is a touch wider than the hips
    const sp = Math.sin(splay);
    const cp = Math.cos(splay);
    const pt = (fx: number, uy: number): P3 => {
      // rotate about the hip in the frontal plane (splay), then lift to the floor frame
      const lat = lat0 + side * -uy * sp;
      const up = hipUp + uy * cp;
      return proj(lat, up, fx, yawP);
    };
    const hip = proj(lat0, hipUp, 0, yawP);
    const knee = pt(rel.kx, rel.ky);
    const ank = pt(rel.ax, rel.ay);
    const pitchB = lerp(0, pitch, w) * DEG;
    const fLen = B.foot;
    const toe = proj(
      lat0 + side * -rel.ay * sp + side * fLen * Math.cos(pitchB) * Math.sin(toeOut),
      hipUp + rel.ay * cp - fLen * Math.sin(pitchB),
      rel.ax + fLen * Math.cos(pitchB) * Math.cos(toeOut),
      yawP,
    );
    legPaths.push(`M${r2(hip.x)} ${r2(hip.y)}L${r2(knee.x)} ${r2(knee.y)}L${r2(ank.x)} ${r2(ank.y)}L${r2(toe.x)} ${r2(toe.y)}`);
    legJoints.push([[hip.x, hip.y, hip.z], [knee.x, knee.y, knee.z], [ank.x, ank.y, ank.z], [toe.x, toe.y, toe.z]]);
    legZ.push((knee.z + ank.z + toe.z) / 3);
  }
  // touchdown events (for dust)
  if (w > 0.5 && nRaw > 0.35) {
    const crossed = Math.floor(2 * phase) !== Math.floor(2 * S.prevPhase) || (S.prevPhase > phase);
    if (crossed) {
      const sideT = phase < 0.5 ? 0 : 1;
      const j = legJoints[sideT][2];
      stepEvt = { side: sideT as 0 | 1, x: j[0], y: j[1], n: nRaw, bx: -Math.sin(S.yaw), by: -Math.cos(S.yaw) * KZ };
    }
  }
  S.prevPhase = phase;

  // ---- torso, head, arms
  const lean = S.lean;
  const roll = S.roll + 0.04 * Math.sin(TAU * phase) * w * (1 - nRaw * 0.5);
  const axisUp = Math.cos(lean) * Math.cos(roll);
  const axisFwd = Math.sin(lean);
  const axisLat = Math.sin(roll);
  const bob = breathe * 0.6;
  const Hc = { lat: sway, up: hipUp, fwd: 0 };
  const Tc = { lat: Hc.lat + B.torso * axisLat, up: Hc.up + B.torso * axisUp + bob, fwd: B.torso * axisFwd };
  const Sc = { lat: Hc.lat + (B.torso - B.shoulderDrop) * axisLat, up: Hc.up + (B.torso - B.shoulderDrop) * axisUp + bob, fwd: (B.torso - B.shoulderDrop) * axisFwd };
  const Hp = proj(Hc.lat, Hc.up, Hc.fwd, yawP);
  const Tp = proj(Tc.lat, Tc.up, Tc.fwd, yawS);
  const halfAt = (yaw: number) => Math.hypot(B.halfW * Math.cos(yaw), B.halfD * Math.sin(yaw)) * (1 + breathe);
  const wt = halfAt(yawS);
  const wh = halfAt(yawP);
  const torsoPath = roundPoly(
    [
      [Tp.x - wt, Tp.y],
      [Tp.x + wt, Tp.y],
      [Hp.x + wh, Hp.y],
      [Hp.x - wh, Hp.y],
    ],
    1.8,
  );

  // head
  const eta = lean * 0.45 + 0.05 * Math.sin(S.t * 1.3) * (1 - w) - 0.18 * stretch;
  const headC = proj(Tc.lat, Tc.up + B.head * Math.cos(eta), Tc.fwd + B.head * Math.sin(eta) + 1, yawS);
  const yawH = S.yaw + S.headRel;
  const ch = Math.cos(yawH);
  const sh = Math.sin(yawH);
  const faceVis = sstep(-0.5, -0.12, ch);
  // the face sits where the original drew it (eyes just above the middle of the head, mouth below); it only slides sideways as the head turns
  const eyeAt = (lat: number): V2 => [headC.x - ch * lat + sh * 5.5, headC.y - 0.5];
  const eyes: [V2, V2] = [eyeAt(-3.4), eyeAt(3.4)];
  const mouth: V2 = [headC.x + sh * 6.4, headC.y + 5.6];

  // arms
  const armPaths: string[] = [];
  const armJoints: number[][][] = [];
  const armZ: number[] = [];
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const u = fract(phase + 0.5 * i);
    const swing = -Math.cos(TAU * u); // -1 when the same-side leg is forward (arm back)
    const swingLag = -Math.cos(TAU * (u - 0.05));
    const amp = table(n, G.arm) * DEG;
    const bias = table(n, G.armBias) * DEG;
    const idleFlex = lerp(3 * DEG + 0.02 * Math.sin(S.t * 1.1 + i * 2) + breathe * 0.6, -6 * DEG, stretch);
    const flex = lerp(idleFlex, bias + amp * swing, w);
    const abd = lerp(lerp(16 * DEG + 0.02 * Math.sin(S.t * 0.9 + i), 156 * DEG, stretch), 13 * DEG, w);
    const elb = lerp(lerp(8 * DEG, 14 * DEG, stretch), (table(n, G.elbow) + table(n, G.elbowAmp) * 0.7 * swingLag) * DEG, w);
    const sh3 = { lat: Sc.lat + side * B.shoulderLat * Math.cos(roll), up: Sc.up - side * B.shoulderLat * Math.sin(roll), fwd: Sc.fwd };
    const dir = (th: number) => [side * Math.sin(abd), -Math.cos(abd) * Math.cos(th), Math.cos(abd) * Math.sin(th)];
    const d1 = dir(flex);
    const d2 = dir(flex + elb);
    const el3 = { lat: sh3.lat + d1[0] * B.upper, up: sh3.up + d1[1] * B.upper, fwd: sh3.fwd + d1[2] * B.upper };
    const wr3 = { lat: el3.lat + d2[0] * B.fore, up: el3.up + d2[1] * B.fore, fwd: el3.fwd + d2[2] * B.fore };
    const a = proj(sh3.lat, sh3.up, sh3.fwd, yawS);
    const b = proj(el3.lat, el3.up, el3.fwd, yawS);
    const c = proj(wr3.lat, wr3.up, wr3.fwd, yawS);
    armPaths.push(`M${r2(a.x)} ${r2(a.y)}L${r2(b.x)} ${r2(b.y)}L${r2(c.x)} ${r2(c.y)}`);
    armJoints.push([[a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z]]);
    armZ.push((a.z + b.z + c.z) / 3 - 1.5);
  }

  // ---- draw order: legs (far first), arms behind the torso, torso+head, arms in front
  const order: RigOut["order"] = [];
  const legs: ("legL" | "legR")[] = legZ[0] <= legZ[1] ? ["legL", "legR"] : ["legR", "legL"];
  order.push(...legs);
  const arms = [
    { id: "armL" as const, z: armZ[0] },
    { id: "armR" as const, z: armZ[1] },
  ].sort((p, q) => p.z - q.z);
  for (const a of arms) if (a.z < 0) order.push(a.id);
  order.push("body");
  for (const a of arms) if (a.z >= 0) order.push(a.id);

  // shadow: shrinks and fades while the body is in the air
  const air = clamp((hipUp - (hTd + 0.2)) / 2.8, 0, 1) * w;
  const shadow = { rx: 15 - 2.4 * air, opacity: 0.22 - 0.07 * air, dx: lean * 6 };

  return {
    legs: [legPaths[0], legPaths[1]],
    arms: [armPaths[0], armPaths[1]],
    torso: torsoPath,
    head: { cx: r2(headC.x), cy: r2(headC.y) },
    face: { vis: faceVis, eyes, eyeRx: 1.3 * (0.8 + 0.2 * Math.abs(ch)), eyeRy: 1.8 * (1 - 0.85 * stretch), mouth, mouthSx: 0.75 + 0.25 * Math.abs(ch) },
    order,
    shadow,
    expr: stretch > 0.25 ? "wide" : S.tired > 0.3 && w < 0.4 ? "o" : "smile",
    step: stepEvt,
    joints: { legs: [legJoints[0], legJoints[1]], arms: [armJoints[0], armJoints[1]], stance, hipUp, sigma, delta },
  };
}
