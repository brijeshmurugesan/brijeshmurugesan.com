/**
 * Procedural stick-man rig. Pure maths, no DOM: feed it speed, heading and time, get back the paths to draw.
 *
 * Built on the exact anatomy of the original hand-drawn character (lib/anatomy.ts). The figure is a small 3D skeleton
 * projected onto the screen, drawn in one of four clean views (front, back, left, right) with a short natural pivot
 * between them. Legs use 3D two-bone IK against ground-fixed foot targets so planted feet stay planted; the gait
 * (cadence, stance, flight, pelvis bob, lean, arm swing, elbow bend) is a function of speed.
 *
 * Units are the character's SVG units (viewBox 0 0 48 84). Keep this file to erasable TypeScript so Node can run it.
 */
import { A } from "./anatomy.ts";

export const PX_PER_UNIT = 100 / 84; // sprite pixels per SVG unit
export const BODY = A;
export const KZ = 0.44; // how far a step toward the camera lowers a point on screen (a camera looking down ~25 degrees)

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
  hTd: [26.4, 25.0, 23.4, 22.4], // hip height at touchdown
  dip: [0.4, 1.2, 1.8, 2.2], // hip drops this much in mid-stance when running
  lift: [0, 0.6, 1.2, 1.8], // hip rises this much in the flight phase
  rise: [0.8, 0.4, 0, 0], // walking: hip rises in mid-step
  lean: [2, 6, 11, 17], // forward lean, degrees
  clear: [3.0, 6.0, 9.5, 11.5], // how high the swing foot lifts
  sway: [0.8, 0.9, 0.8, 0.6], // pelvis shifts over the planted foot
  // arms: swing is the half range around a mean, in degrees from hanging straight down (positive = forward)
  armSwing: [12, 24, 40, 54],
  armMean: [1, 0, 0, -2],
  elbow: [14, 38, 62, 76], // mean elbow bend
  elbowAmp: [6, 9, 11, 12], // it closes as the hand comes forward and opens as the arm goes back
  armOut: [8, 9, 12, 14], // how far the arms stand out from the body in the front or back view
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
  yawV: number; // angular velocity of the pivot
  faceT: number; // the yaw the body is turning toward (magnetic to the four clean views)
  snap: boolean; // currently snapped to one of the four clean views
  turnDir: number;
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
  stretchT: number; // seconds into the yawn-and-stretch, -1 when not stretching
  stretched: boolean; // already stretched during this idle spell
  hipAvg: number; // slow average of the hip height (the head bobs less than the hips)
  mw: number; // open-mouth weight (open smile / yawn), smoothed
  moOn: boolean; // the open smile is on (with hysteresis, so it never flickers around the threshold)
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
type V3 = [number, number, number];

export interface RigOut {
  legs: [string, string]; // character's left, right
  arms: [string, string];
  torso: string;
  head: { cx: number; cy: number };
  face: { vis: number; eyes: [V2, V2]; eyeRx: number; eyeRy: number; mouth: V2; mouthSx: number };
  /** how much of each mouth shape shows; they add up to 1 and change smoothly */
  mouth: { smile: number; wide: number; open: number };
  /** draw order, far to near. 'body' is the torso with the head on it. */
  order: ("legL" | "legR" | "armL" | "armR" | "body")[];
  shadow: { rx: number; opacity: number; dx: number };
  step: { side: 0 | 1; x: number; y: number; n: number; bx: number; by: number } | null; // a foot touched down this frame
  /** joints for tests: screen space with depth, and true body-local positions (lat, up, fwd) */
  joints: {
    legs: [number[][], number[][]];
    arms: [number[][], number[][]];
    legs3: [number[][], number[][]];
    arms3: [number[][], number[][]];
    stance: [boolean, boolean];
    hipUp: number;
    sigma: number;
    delta: number;
    headClear: number;
  };
}

export function createRig(): RigState {
  return {
    phase: 0,
    yaw: 0,
    yawV: 0,
    faceT: 0,
    snap: true,
    turnDir: 1,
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
    stretchT: -1,
    stretched: false,
    hipAvg: A.hip,
    mw: 0,
    moOn: false,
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
/**
 * body-local (lat = the character's right, up from the floor, fwd) -> screen.
 * Only the FORWARD part of a point's depth lowers it on screen (a step toward the camera). Sideways offsets add no height,
 * so in profile both legs stand on the same line, exactly like the original drawing.
 */
function proj(lat: number, up: number, fwd: number, yaw: number): P3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: A.cx - c * lat + s * fwd, y: A.floor - up + KZ * c * fwd, z: s * lat + c * fwd };
}

/** analytic two-bone IK in 3D; the knee bends toward `pole`. */
function ik3(H: V3, T: V3, l1: number, l2: number, pole: V3): { K: V3; E: V3 } {
  let vx = T[0] - H[0];
  let vy = T[1] - H[1];
  let vz = T[2] - H[2];
  const d0 = Math.hypot(vx, vy, vz);
  if (d0 < 1e-6) {
    vx = 0;
    vy = -1;
    vz = 0;
  }
  const dc = clamp(d0, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const dn = Math.hypot(vx, vy, vz) || 1;
  const u: V3 = [vx / dn, vy / dn, vz / dn];
  const E: V3 = [H[0] + u[0] * dc, H[1] + u[1] * dc, H[2] + u[2] * dc];
  const a = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const dot = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2];
  let px = pole[0] - dot * u[0];
  let py = pole[1] - dot * u[1];
  let pz = pole[2] - dot * u[2];
  const pl = Math.hypot(px, py, pz);
  if (pl < 1e-4) {
    px = 0;
    py = 0;
    pz = 1;
  } else {
    px /= pl;
    py /= pl;
    pz /= pl;
  }
  return { K: [H[0] + u[0] * a + px * h, H[1] + u[1] * a + py * h, H[2] + u[2] * a + pz * h], E };
}

function distSeg(p: V2, a: V2, b: V2): number {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const t = clamp(((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / (abx * abx + aby * aby || 1), 0, 1);
  return Math.hypot(p[0] - (a[0] + abx * t), p[1] - (a[1] + aby * t));
}

/** a line through p0 > p1 > p2 (> p3) with a softly rounded bend at p1: soft limbs, not stiff sticks */
function soft(pts: V2[], r: number, roundAt: number[]): string {
  let d = `M${r2(pts[0][0])} ${r2(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (!roundAt.includes(i) || i === pts.length - 1) {
      d += `L${r2(p[0])} ${r2(p[1])}`;
      continue;
    }
    const q = pts[i - 1];
    const n = pts[i + 1];
    const a: V2 = [q[0] - p[0], q[1] - p[1]];
    const b: V2 = [n[0] - p[0], n[1] - p[1]];
    const la = Math.hypot(a[0], a[1]) || 1;
    const lb = Math.hypot(b[0], b[1]) || 1;
    const ra = Math.min(r, la * 0.45);
    const rb = Math.min(r, lb * 0.45);
    d += `L${r2(p[0] + (a[0] / la) * ra)} ${r2(p[1] + (a[1] / la) * ra)}Q${r2(p[0])} ${r2(p[1])} ${r2(p[0] + (b[0] / lb) * rb)} ${r2(p[1] + (b[1] / lb) * rb)}`;
  }
  return d;
}

// ---------------------------------------------------------------------------------------------------------------------
// the step
// ---------------------------------------------------------------------------------------------------------------------
export function stepRig(S: RigState, inp: RigIn): RigOut {
  // never let one bad frame (a negative or missing time step, a NaN speed) poison the state for good
  const fin = (v: number) => (Number.isFinite(v) ? v : 0);
  inp = { dt: fin(inp.dt), speed: Math.max(0, fin(inp.speed)), vmax: inp.vmax > 0 ? inp.vmax : 1, accel: fin(inp.accel), heading: fin(inp.heading), idle: inp.idle === undefined ? undefined : Math.max(0, fin(inp.idle)) };
  if (![S.phase, S.yaw, S.yawV, S.faceT, S.headRel, S.lean, S.leanV, S.roll, S.gait, S.n, S.t, S.breath, S.tired, S.hipAvg, S.mw].every(Number.isFinite)) resetRig(S);
  const dt = clamp(inp.dt, 0, 0.05);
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

  // ---- facing: it turns to where you steer, right away. It is magnetic to the four clean views of the drawing (front,
  // side, back, side): within about 20 degrees of one it settles exactly into it, so a trembling thumb never makes it
  // shimmy, and in between it turns freely, so a diagonal run is seen at three quarters. A dead band stops small wobbles
  // from retargeting it, and a real change of direction does so on the very next frame.
  const moving = inp.speed > 30;
  if (moving) {
    const cand = Math.round(wrapPi(inp.heading) / (Math.PI / 2)) * (Math.PI / 2);
    const off = Math.abs(wrapPi(inp.heading - cand));
    if (S.snap) {
      if (off > 28 * DEG) S.snap = false;
    } else if (off < 20 * DEG) S.snap = true;
    const raw = S.snap ? cand : inp.heading;
    if (Math.abs(wrapPi(raw - S.faceT)) > (S.snap ? 0.01 : 9 * DEG)) S.faceT = raw;
  } else if (S.idleFor > 1.1 && S.gait < 0.05) {
    S.faceT = 0;
    S.snap = true;
  }
  const yawT = S.faceT;
  let dYaw = wrapPi(yawT - S.yaw);
  if (Math.abs(dYaw) > Math.PI - 0.5) {
    // reversing (right <-> left) pivots through the front, face to the camera, not through the back of the head
    const viaFront = yawT - S.yaw;
    const front = Math.PI / 2 + 0.2; // both ends are on the camera's side of the body, opposite sides of it
    if (S.yaw * yawT < 0 && Math.abs(S.yaw) < front && Math.abs(yawT) < front) dYaw = viaFront;
    else if (Math.abs(dYaw) > Math.PI - 0.06) dYaw = Math.PI * S.turnDir; // any other half turn picks one direction and sticks to it
  } else if (Math.abs(dYaw) > 0.3) S.turnDir = Math.sign(dYaw) || 1;
  const om = 28; // critically damped: half way in 55 ms, 90% in 130 ms
  S.yawV = clamp(S.yawV + (om * om * dYaw - 2 * om * S.yawV) * dt, -17, 17); // never faster than ~1000 degrees a second
  S.yaw = wrapPi(S.yaw + S.yawV * dt);
  S.roll += (clamp(-S.yawV * 0.012 * nRaw, -0.1, 0.1) - S.roll) * (1 - Math.exp(-dt * 8));

  // ---- lean (a spring): into the run, into acceleration, back when braking
  const leanBase = table(n, G.lean) * DEG * w;
  const leanT = leanBase + clamp(inp.accel / 2600, -1.4, 1.4) * 8 * DEG * (0.35 + 0.65 * w) - 7 * DEG * stretch;
  const omL = 18;
  S.leanV += (omL * omL * (leanT - S.lean) - 2 * omL * S.leanV) * dt;
  S.lean += S.leanV * dt;

  // ---- breathing and the mouth: faster and deeper after a hard run; the shapes crossfade
  S.tired = clamp(S.tired + dt * (nRaw > 0.45 ? 0.3 * nRaw : -0.16), 0, 1);
  S.breath += dt * TAU * lerp(0.28, 0.85, S.tired);
  const breathe = Math.sin(S.breath) * lerp(0.03, 0.07, S.tired) * (1 - 0.7 * w);
  // The mouth rests in one clean shape and changes to the next with a quick crossfade (never a half-faded ghost):
  // the drawing's own smile, an open smile (a happy pant) in a hard run or when out of breath (with hysteresis so it
  // cannot flicker at the threshold), and the same mouth opened wide for a yawn.
  const running = S.n > (S.moOn ? 0.5 : 0.72);
  const panting = S.tired > (S.moOn ? 0.15 : 0.35) && w < 0.4;
  S.moOn = running || panting;
  const mwT = stretch > 0.25 || S.moOn ? 1 : 0;
  S.mw += (mwT - S.mw) * (1 - Math.exp(-dt * 16));

  // ---- stride: how far a planted foot travels, and for how long
  const Lmax = (A.thigh + A.shin) * 0.985;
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
  const idleW = 1 - w;
  const hipUp = lerp(A.hip - 0.1 * (0.5 + 0.5 * Math.sin(S.breath)), hGait, w); // never above the leg's length
  S.hipAvg += (hipUp - S.hipAvg) * (1 - Math.exp(-dt * 3));

  // ---- idle life: weight shift, glances
  const shift = Math.sin((TAU * S.t) / 6.6) * 0.9 * idleW;
  S.glanceT -= dt;
  if (S.glanceT <= 0) {
    const r = Math.sin(S.t * 12.9898) * 43758.5453;
    const pick = fract(r);
    S.glanceTarget = S.glanceTarget !== 0 ? 0 : (pick < 0.5 ? -1 : 1) * (0.3 + 0.35 * fract(r * 7.3));
    S.glanceT = S.glanceTarget !== 0 ? 1.0 + 0.9 * fract(r * 3.1) : 2.8 + 3 * fract(r * 5.7);
  }
  const lookAhead = clamp(0.3 * dYaw, -0.45, 0.45); // the head leads a turn
  const headTarget = (S.idleFor > 0.8 && w < 0.05 ? S.glanceTarget : 0) + lookAhead;
  S.headRel += (headTarget - S.headRel) * (1 - Math.exp(-dt * 6));

  const yaw = S.yaw;
  const cy = Math.cos(yaw);
  const fb = cy * cy; // 1 seen from the front or back, 0 from the side
  const sway = -table(n, G.sway) * Math.sin(TAU * phase) * w + shift;

  // ---- legs
  const stance: [boolean, boolean] = [false, false];
  const legPaths: string[] = [];
  const legJ: number[][][] = [];
  const legJ3: number[][][] = [];
  const legZ: number[] = [];
  let stepEvt: RigOut["step"] = null;
  const footLatRun = A.hipLat * 0.85;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const u = fract(phase + 0.5 * i);
    let gx: number;
    let gy: number;
    let pitch: number;
    if (u < s) {
      const k = u / s;
      gx = xTd - delta * k;
      pitch = k < 0.25 ? lerp(-14, 0, sstep(0, 1, k / 0.25)) : k < 0.6 ? 0 : lerp(0, 34, sstep(0, 1, (k - 0.6) / 0.4));
      gy = pitch > 0 ? A.footSide * Math.sin(pitch * DEG) : 0;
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
      const gTo = A.footSide * Math.sin(34 * DEG);
      gy = gTo * (1 - q) * (1 - q) + table(n, G.clear) * Math.pow(Math.sin(Math.PI * Math.pow(q, 0.62)), 1.3);
      pitch = lerp(34, -14, sstep(0, 1, Math.pow(q, 0.9)));
    }
    // where the ankle is wanted, in body-local coordinates (lat, up, fwd)
    // hips and feet share one frame (the sprite's centre line), so a foot that stays put simply keeps its number while the
    // pelvis sways over it: standing, both feet stay exactly where they are
    const T: V3 = [lerp(side * A.standFootLat, side * footLatRun, w), lerp(0, gy, w), lerp(0, gx, w)];
    const Hh: V3 = [side * A.hipLat + sway, hipUp, 0];
    const { K, E } = ik3(Hh, T, A.thigh, A.shin, [side * 0.12, 0, 1]);
    // the foot tick: it points forward seen from the side and outward seen from the front or back, like the drawing
    const pitchB = lerp(0, pitch, w) * DEG;
    const nu = (Math.PI / 2) * fb;
    const fLen = lerp(A.footSide, A.footFront, fb);
    const toe: V3 = [E[0] + side * fLen * Math.cos(pitchB) * Math.sin(nu), E[1] - fLen * Math.sin(pitchB), E[2] + fLen * Math.cos(pitchB) * Math.cos(nu)];
    const ph = proj(Hh[0], Hh[1], Hh[2], yaw);
    const pk = proj(K[0], K[1], K[2], yaw);
    const pe = proj(E[0], E[1], E[2], yaw);
    const pt = proj(toe[0], toe[1], toe[2], yaw);
    legPaths.push(soft([[ph.x, ph.y], [pk.x, pk.y], [pe.x, pe.y], [pt.x, pt.y]], 2.2, [1]));
    legJ.push([[ph.x, ph.y, ph.z], [pk.x, pk.y, pk.z], [pe.x, pe.y, pe.z], [pt.x, pt.y, pt.z]]);
    legJ3.push([Hh, K, E, toe]);
    legZ.push((pk.z + pe.z + pt.z) / 3);
  }
  // touchdown events (for dust)
  if (w > 0.5 && nRaw > 0.35) {
    const crossed = Math.floor(2 * phase) !== Math.floor(2 * S.prevPhase) || S.prevPhase > phase;
    if (crossed) {
      const sideT = phase < 0.5 ? 0 : 1;
      const j = legJ[sideT][2];
      stepEvt = { side: sideT as 0 | 1, x: j[0], y: j[1], n: nRaw, bx: -Math.sin(yaw), by: -Math.cos(yaw) * KZ };
    }
  }
  S.prevPhase = phase;

  // ---- torso: one rigid rounded rectangle that leans and rolls about the hips (not a sheared parallelogram)
  const lean = S.lean;
  const roll = S.roll + 0.03 * Math.sin(TAU * phase) * w * (1 - nRaw * 0.5) + 0.012 * Math.sin((TAU * S.t) / 6.6) * idleW;
  const axUp = Math.cos(lean) * Math.cos(roll);
  const axFwd = Math.sin(lean);
  const axLat = Math.sin(roll);
  const bob = breathe * 14 * (1 - w); // the chest rises and falls with each breath: about a pixel when calm, more when out of breath
  const Hc: V3 = [sway, hipUp, 0];
  const Tc: V3 = [Hc[0] + A.torso * axLat, Hc[1] + A.torso * axUp + bob, A.torso * axFwd];
  const Sc: V3 = [Hc[0] + (A.torso - A.shoulderDrop) * axLat, Hc[1] + (A.torso - A.shoulderDrop) * axUp + bob, (A.torso - A.shoulderDrop) * axFwd];
  const Hp = proj(Hc[0], Hc[1], Hc[2], yaw);
  const Tp = proj(Tc[0], Tc[1], Tc[2], yaw);
  const half = Math.hypot(A.halfW * cy, A.halfD * Math.sin(yaw)) * (1 + breathe);
  let ax = Tp.x - Hp.x;
  let ay = Tp.y - Hp.y;
  const al = Math.hypot(ax, ay);
  // the "across" direction of the torso on screen; falls back to horizontal when the torso points at the camera
  let nx = 1;
  let ny = 0;
  if (al > 6) {
    nx = -ay / al;
    ny = ax / al;
    if (nx < 0) {
      nx = -nx;
      ny = -ny;
    }
  }
  const corners: V2[] = [
    [Tp.x - nx * half, Tp.y - ny * half],
    [Tp.x + nx * half, Tp.y + ny * half],
    [Hp.x + nx * half, Hp.y + ny * half],
    [Hp.x - nx * half, Hp.y - ny * half],
  ];
  const torsoPath = roundedRect(corners, A.corner);
  ax = 0;
  ay = 0;

  // ---- head: sits on the shoulders, steadier than the hips, tilts with the lean; the face is carried by the head
  const bobDamp = 0.55 * (hipUp - S.hipAvg); // the head follows the pelvis less than the shoulders do
  const eta = lean * 0.35 + 0.04 * Math.sin(TAU * phase * 2) * w - 0.2 * stretch; // head pitch (forward positive)
  const rollH = roll * 0.6;
  const headUp: V3 = [Math.sin(rollH), Math.cos(eta) * Math.cos(rollH), Math.sin(eta)];
  const headC3: V3 = [Tc[0] + A.head * headUp[0], Tc[1] + A.head * headUp[1] - bobDamp, Tc[2] + A.head * headUp[2]];
  const headC = proj(headC3[0], headC3[1], headC3[2], yaw);
  // the head sits 1 forward of the torso line in profile (a screen shift only: no change of height)
  const hx = headC.x + A.headFwd * Math.sin(yaw);
  const hy = headC.y;
  const yawH = yaw + S.headRel;
  const chH = Math.cos(yawH);
  const shH = Math.sin(yawH);
  const faceVis = sstep(-0.5, -0.12, chH);
  // face features on the head, turned with the head: (lat, up, fwd) from the head centre, then pitched, rolled and yawed
  const feat = (lat: number, up: number, fwd: number): V2 => {
    const f1 = fwd * Math.cos(eta) + up * Math.sin(eta);
    const u1 = up * Math.cos(eta) - fwd * Math.sin(eta);
    const l2 = lat * Math.cos(rollH) + u1 * Math.sin(rollH);
    const u2 = u1 * Math.cos(rollH) - lat * Math.sin(rollH);
    return [hx - chH * l2 + shH * f1, hy - u2 + 0.1 * chH * f1];
  };
  const eyes: [V2, V2] = [feat(-A.eyeLat, A.eyeUp, A.eyeFwd), feat(A.eyeLat, A.eyeUp, A.eyeFwd)];
  const mouthP = feat(0, A.mouthUp, A.mouthFwd);
  const mouthSx = Math.hypot(chH, (A.mouthHalfSide / A.mouthHalf) * shH);

  // ---- arms
  const armPaths: string[] = [];
  const armJ: number[][][] = [];
  const armJ3: number[][][] = [];
  const armZ: number[] = [];
  const armSwing = table(n, G.armSwing) * DEG;
  const armMean = table(n, G.armMean) * DEG;
  const elbowMean = table(n, G.elbow) * DEG;
  const elbowAmp = table(n, G.elbowAmp) * DEG;
  const wr = sstep(0.25, 0.5, n); // walking (0) to running (1)
  const out = table(n, G.armOut) * DEG;
  let headClear = 1e9;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const u = fract(phase + 0.5 * i);
    const swing = -Math.cos(TAU * u); // +1 when this arm is farthest forward (the opposite leg is forward)
    const swingLag = -Math.cos(TAU * (u - 0.05));
    // from hanging calmly to swinging: the elbow closes as the hand comes forward and opens as the arm swings back
    const flexIdle = 0.012 * Math.sin(S.t * 1.1 + i * 2) + breathe * 0.5;
    let flex = lerp(lerp(flexIdle, -6 * DEG, stretch), armMean + armSwing * swing, w);
    const elbIdle = 6 * DEG;
    let elb = lerp(lerp(elbIdle, 14 * DEG, stretch), elbowMean + elbowAmp * lerp(0.9, 1, wr) * swingLag, w);
    // sideways: hanging arms bow out like the drawing; running arms stay in; a stretch goes overhead
    const abdIdle = 24 * DEG + 0.02 * Math.sin(S.t * 0.9 + i);
    const abdRun = out + 8 * DEG * fb;
    const fabdIdle = 10 * DEG;
    const abdBase = lerp(lerp(abdIdle, 156 * DEG, stretch), abdRun, w);
    const fabdBase = lerp(lerp(fabdIdle, 150 * DEG, stretch), abdRun * 0.6, w);
    // arms stand out only where it can be seen: from the front or back, not from the side
    const viewAbd = lerp(0.12, 1, fb);
    const abd = abdBase * viewAbd;
    const fabd = fabdBase * viewAbd;
    const sh3: V3 = [Sc[0] + side * A.shoulderLat * Math.cos(roll), Sc[1] - side * A.shoulderLat * Math.sin(roll), Sc[2]];
    const shP = proj(sh3[0], sh3[1], sh3[2], yaw);
    const solve = (fl: number, el: number) => {
      const d1: V3 = [side * Math.sin(abd), -Math.cos(abd) * Math.cos(fl), Math.cos(abd) * Math.sin(fl)];
      const d2: V3 = [side * Math.sin(fabd), -Math.cos(fabd) * Math.cos(fl + el), Math.cos(fabd) * Math.sin(fl + el)];
      const e3: V3 = [sh3[0] + d1[0] * A.upper, sh3[1] + d1[1] * A.upper, sh3[2] + d1[2] * A.upper];
      const w3: V3 = [e3[0] + d2[0] * A.fore, e3[1] + d2[1] * A.fore, e3[2] + d2[2] * A.fore];
      const eP = proj(e3[0], e3[1], e3[2], yaw);
      const wP = proj(w3[0], w3[1], w3[2], yaw);
      const clear = Math.min(distSeg([hx, hy], [shP.x, shP.y], [eP.x, eP.y]), distSeg([hx, hy], [eP.x, eP.y], [wP.x, wP.y])) - A.head;
      return { e3, w3, eP, wP, clear };
    };
    let sol = solve(flex, elb);
    // a hand must never wipe across the face: if the arm would reach into the head, ease it back until it clears
    if (stretch < 0.05) {
      for (let k = 0; k < 9 && sol.clear < 1.0; k++) {
        elb -= 0.1;
        flex -= 0.035;
        sol = solve(flex, Math.max(0.05, elb));
      }
    }
    headClear = Math.min(headClear, sol.clear);
    armPaths.push(soft([[shP.x, shP.y], [sol.eP.x, sol.eP.y], [sol.wP.x, sol.wP.y]], 2.6, [1]));
    armJ.push([[shP.x, shP.y, shP.z], [sol.eP.x, sol.eP.y, sol.eP.z], [sol.wP.x, sol.wP.y, sol.wP.z]]);
    armJ3.push([sh3, sol.e3, sol.w3]);
    armZ.push((shP.z + sol.eP.z + sol.wP.z) / 3 - 1.5);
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

  const mw = sstep(0.08, 0.92, S.mw);
  // the open smile breathes a little (with the stride while running, with the breath while panting); the yawn opens gradually
  const pant = w > 0.3 ? 0.14 + 0.07 * Math.sin(TAU * 1.6 * S.t) : 0.24 + 0.1 * Math.sin(S.breath * 1.4);
  const open = clamp(Math.max(stretch * 1.5, S.moOn ? pant : 0.2), 0, 1);
  return {
    legs: [legPaths[0], legPaths[1]],
    arms: [armPaths[0], armPaths[1]],
    torso: torsoPath,
    head: { cx: r2(hx), cy: r2(hy) },
    face: { vis: faceVis, eyes, eyeRx: A.eyeRx * (0.9 + 0.1 * Math.abs(chH)), eyeRy: A.eyeRy * (1 - 0.85 * stretch), mouth: [mouthP[0], mouthP[1]], mouthSx },
    mouth: { smile: 1 - mw, wide: mw, open },
    order,
    shadow,
    step: stepEvt,
    joints: { legs: [legJ[0], legJ[1]], arms: [armJ[0], armJ[1]], legs3: [legJ3[0], legJ3[1]], arms3: [armJ3[0], armJ3[1]], stance, hipUp, sigma, delta, headClear },
  };
}

/** rounded polygon path (corner radius r) */
function roundedRect(pts: V2[], r: number): string {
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
