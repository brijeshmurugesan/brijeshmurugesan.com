/**
 * Numerical checks for the stick-man rig (lib/rig.ts). Run with: node scripts/test-rig.mjs
 * Simulates steady runs at several speeds, seen from the side, and measures the things that make a gait look wrong:
 * skating feet, feet below the floor, knees bending backwards, limbs jumping between frames, NaNs.
 */
import { BODY, PX_PER_UNIT, createRig, stepRig } from "../lib/rig.ts";

const VMAX = 430;
const DT = 1 / 60;
let pass = 0;
const fails = [];
const ok = (c, name, detail = "") => { if (c) { pass++; console.log(`  ✓ ${name}`); } else { fails.push(name); console.log(`  ✗ ${name} ${detail}`); } };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const wrapPi = (a) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));

function run(speedPx, heading, seconds = 4, warm = 1.5) {
  const S = createRig();
  const frames = [];
  let bodyX = 0; // world position (px), moving along +x for a right-facing profile run
  const steps = Math.round((seconds + warm) / DT);
  let prevSpeed = 0;
  for (let i = 0; i < steps; i++) {
    const t = i * DT;
    const speed = Math.min(speedPx, speedPx * (t / 0.2)); // ramp up like the game does
    const out = stepRig(S, { dt: DT, speed, vmax: VMAX, accel: (speed - prevSpeed) / DT, heading: heading });
    prevSpeed = speed;
    bodyX += (speed * DT) / PX_PER_UNIT; // in units
    if (t >= warm) frames.push({ out, bodyX, t });
  }
  return frames;
}

console.log("Rig numerical checks\n");
for (const speed of [40, 100, 200, 300, 430]) {
  console.log(`speed ${speed} px/s (${(speed / VMAX).toFixed(2)} of max)`);
  const frames = run(speed, Math.PI / 2); // facing screen-right: a clean profile
  // NaN / finite
  const text = JSON.stringify(frames.map((f) => [f.out.legs, f.out.arms, f.out.torso, f.out.head]));
  ok(!/NaN|Infinity/.test(text), "no NaN or Infinity in any frame");

  // skating: world position of a planted ankle must not drift during its stance
  let worstSkate = 0;
  for (const leg of [0, 1]) {
    let run0 = null;
    for (const f of frames) {
      const stance = f.out.joints.stance[leg];
      const ank = f.out.joints.legs[leg][2];
      const wx = f.bodyX + (ank[0] - BODY.cx); // world x of the ankle in units
      if (stance) {
        if (!run0) run0 = { min: wx, max: wx };
        run0.min = Math.min(run0.min, wx);
        run0.max = Math.max(run0.max, wx);
      } else if (run0) { worstSkate = Math.max(worstSkate, run0.max - run0.min); run0 = null; }
    }
  }
  const s = frames[Math.floor(frames.length / 2)].out.joints;
  // at speed a planted foot is allowed to creep forward up to 30% of ground speed during its short stance (by design)
  const tol = speed >= 300 ? 12 : 3;
  ok(worstSkate < tol, `planted feet barely skate (worst drift ${worstSkate.toFixed(1)} u, step ${s.delta.toFixed(1)} u)`, `limit ${tol}`);

  // floor
  let lowest = -1e9;
  let kneeBack = 0;
  let maxJump = 0;
  let prev = null;
  let minHip = 1e9, maxHip = -1e9;
  let air = 0;
  for (const f of frames) {
    for (const leg of [0, 1]) {
      const [hip, knee, ank] = f.out.joints.legs[leg];
      const [, , ank3] = f.out.joints.legs3[leg];
      const toe3 = f.out.joints.legs3[leg][3];
      lowest = Math.max(lowest, -ank3[1] + BODY.floor - BODY.floor, -toe3[1]); // how far below the floor the lowest foot point is (negative = above)
      if (knee[0] - (hip[0] + ank[0]) / 2 < -0.15) kneeBack++;
    }
    minHip = Math.min(minHip, f.out.joints.hipUp);
    maxHip = Math.max(maxHip, f.out.joints.hipUp);
    if (!f.out.joints.stance[0] && !f.out.joints.stance[1]) air++;
    const flat = [...f.out.joints.legs[0], ...f.out.joints.legs[1], ...f.out.joints.arms[0], ...f.out.joints.arms[1]];
    if (prev) for (let k = 0; k < flat.length; k++) maxJump = Math.max(maxJump, dist(flat[k], prev[k]));
    prev = flat;
  }
  ok(lowest <= 0.12, `feet never sink below the floor (deepest ${lowest.toFixed(2)} u)`);
  ok(kneeBack === 0, "knees always bend forward", `${kneeBack} frames`);
  const jumpLimit = 3 + 7 * (speed / VMAX);
  ok(maxJump < jumpLimit, `no limb jumps between frames (largest ${maxJump.toFixed(2)} u, limit ${jumpLimit.toFixed(1)})`);
  console.log(`      hip height ${minHip.toFixed(1)}..${maxHip.toFixed(1)}, airborne ${(100 * air / frames.length).toFixed(0)}% of the time, stance ${(s.sigma / 2 * 100).toFixed(0)}% of the cycle`);

  // bone lengths hold in the plane of the view
  const f0 = frames[10].out.joints;
  const d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const lens = [d3(f0.legs3[0][0], f0.legs3[0][1]), d3(f0.legs3[0][1], f0.legs3[0][2]), d3(f0.arms3[0][0], f0.arms3[0][1]), d3(f0.arms3[0][1], f0.arms3[0][2])];
  ok(lens.every((l, i) => Math.abs(l - [BODY.thigh, BODY.shin, BODY.upper, BODY.fore][i]) < 0.3), "bones keep their exact length in 3D", lens.map((l) => l.toFixed(2)).join(" "));
}

// idle: standing still should look like the original stick man
console.log("\nstanding still");
{
  const S = createRig();
  let out;
  for (let i = 0; i < 120; i++) out = stepRig(S, { dt: DT, speed: 0, vmax: VMAX, accel: 0, heading: 0 });
  const [hipL, , ankL] = out.joints.legs[0];
  ok(Math.abs(ankL[1] - BODY.floor) < 0.25, "feet are on the floor line", `ankle y ${ankL[1].toFixed(2)}`);
  ok(Math.abs(hipL[1] - 52) < 0.3, "hips at the original height (52)", `hip y ${hipL[1].toFixed(2)}`);
  ok(out.face.vis > 0.95, "face is showing when facing the camera");
}

// facing away hides the face; profile shows one eye position
console.log("\nturning");
{
  const S = createRig();
  let back, side;
  for (let i = 0; i < 240; i++) back = stepRig(S, { dt: DT, speed: 300, vmax: VMAX, accel: 0, heading: Math.PI });
  ok(back.face.vis < 0.05, "face is hidden when running away from the camera");
  const S2 = createRig();
  for (let i = 0; i < 240; i++) side = stepRig(S2, { dt: DT, speed: 300, vmax: VMAX, accel: 0, heading: Math.PI / 2 });
  ok(Math.abs(side.face.eyes[0][0] - side.face.eyes[1][0]) < 0.7, "in profile both eyes sit at (almost) the same x");
  // a half turn is smooth: yaw never jumps more than ~0.35 rad in a frame
  const S3 = createRig();
  let prevYaw = 0, worst = 0;
  for (let i = 0; i < 120; i++) { stepRig(S3, { dt: DT, speed: 300, vmax: VMAX, accel: 0, heading: Math.PI * 0.9 }); worst = Math.max(worst, Math.abs(S3.yaw - prevYaw)); prevYaw = S3.yaw; }
  ok(worst < 0.3, `turning is smooth (largest step ${worst.toFixed(2)} rad)`);
}

// what actually made the old character look odd: hands in the face, a mouth that pops, a head that bobs more than the
// body, feet that slide while standing, a facing that flickers under a shaky thumb, a pivot through the back of the head
console.log("\nnatural look");
{
  // 1. a hand never wipes across the face, at any speed, from any direction
  let worstClear = 1e9;
  for (const speed of [100, 200, 300, 430])
    for (let k = 0; k < 8; k++) {
      const frames = run(speed, (k * Math.PI) / 4, 2.5, 1.2);
      for (const f of frames) worstClear = Math.min(worstClear, f.out.joints.headClear);
    }
  ok(worstClear > 0.4, `hands stay clear of the face at every speed and heading (closest ${worstClear.toFixed(2)} u)`);

  // 2. running arms really swing: the elbow goes behind the body, and closes as the hand comes forward
  {
    const frames = run(300, Math.PI / 2, 2.5, 1.2);
    let back = 1e9, front = -1e9, flexFront = 0, flexBack = 0;
    for (const f of frames) {
      const [sh, el, ha] = f.out.joints.arms3[1];
      const ua = (Math.atan2(el[2] - sh[2], -(el[1] - sh[1])) * 180) / Math.PI;
      const fa = (Math.atan2(ha[2] - el[2], -(ha[1] - el[1])) * 180) / Math.PI;
      if (ua < back) { back = ua; flexBack = fa - ua; }
      if (ua > front) { front = ua; flexFront = fa - ua; }
    }
    ok(back < -30 && front > 30, `arms swing both ways at a run (${back.toFixed(0)}° back, ${front.toFixed(0)}° forward)`);
    ok(flexFront > flexBack + 8, `the elbow closes as the hand comes forward (${flexFront.toFixed(0)}° forward, ${flexBack.toFixed(0)}° back)`);
  }

  // 3. the mouth is always exactly one clean mix of smile and open smile, never pops, and settles
  {
    const S = createRig();
    let prev = 0, worst = 0, sumOk = true, prevSp = 0;
    const wideAt = {};
    for (let i = 0; i < 60 * 14; i++) {
      const t = i * DT;
      // walk, sprint, stop, jog, stop: the mouth has to change a few times
      const speed = t < 2 ? 100 : t < 5 ? 430 : t < 7 ? 0 : t < 10 ? 200 : t < 11 ? 330 : 0;
      const o = stepRig(S, { dt: DT, speed, vmax: VMAX, accel: (speed - prevSp) / DT, heading: Math.PI / 2, idle: speed ? 0 : (t % 3) });
      prevSp = speed;
      sumOk = sumOk && Math.abs(o.mouth.smile + o.mouth.wide - 1) < 1e-6;
      worst = Math.max(worst, Math.abs(o.mouth.wide - prev));
      prev = o.mouth.wide;
      if (Math.abs(t - 1.9) < DT / 2) wideAt.walk = o.mouth.wide;
      if (Math.abs(t - 4.5) < DT / 2) wideAt.sprint = o.mouth.wide;
    }
    ok(sumOk, "smile and open-smile weights always add up to exactly one (no ghosted half-faces)");
    ok(worst < 0.5, `the mouth never pops (largest change in one frame ${worst.toFixed(2)})`);
    ok(wideAt.walk < 0.02, "walking keeps the drawing's own smile");
    ok(wideAt.sprint > 0.98, "a hard run settles into a fully open smile");
  }

  // 4. standing still: the head is steady, the feet do not move at all, and the body keeps breathing
  {
    const S = createRig();
    let out;
    for (let i = 0; i < 60; i++) out = stepRig(S, { dt: DT, speed: 0, vmax: VMAX, accel: 0, heading: 0, idle: 0.2 });
    const a0 = out.joints.legs.map((l) => [...l[2]]);
    let drift = 0, headMin = 1e9, headMax = -1e9;
    for (let i = 0; i < 60 * 4; i++) {
      out = stepRig(S, { dt: DT, speed: 0, vmax: VMAX, accel: 0, heading: 0, idle: 0.2 + i * DT * 0.5 });
      out.joints.legs.forEach((l, k) => { drift = Math.max(drift, Math.abs(l[2][0] - a0[k][0]), Math.abs(l[2][1] - a0[k][1])); });
      headMin = Math.min(headMin, out.head.cy);
      headMax = Math.max(headMax, out.head.cy);
    }
    ok(drift < 0.1, `standing feet stay planted (drift ${drift.toFixed(3)} u over 4 s)`);
    ok(headMax - headMin > 0.1 && headMax - headMin < 1.5, `idle breathing is visible but gentle (head moves ${(headMax - headMin).toFixed(2)} u)`);
  }

  // 5. the head bobs less than the hips (the neck-less head would look like it is bouncing on a spring otherwise)
  for (const speed of [120, 200, 300, 430]) {
    const frames = run(speed, Math.PI / 2, 3, 1.2);
    const rng = (a) => Math.max(...a) - Math.min(...a);
    const head = rng(frames.map((f) => f.out.head.cy));
    const hip = rng(frames.map((f) => f.out.joints.hipUp));
    ok(head <= hip + 0.01, `head bobs no more than the hips at ${speed} px/s (head ${head.toFixed(2)} u, hips ${hip.toFixed(2)} u)`);
  }

  // 6. a trembling thumb never makes the body shimmy. The stick is lightly smoothed first (30 ms), exactly as the game does,
  // and the facing is magnetic to the four clean views, so a wobble of +-20 degrees leaves it dead steady
  {
    const run = (amp, hz, drift) => {
      const S = createRig();
      const f = { x: 0, y: 0 };
      let worst = 0, retargets = 0, prevT = 0;
      for (let i = 0; i < 60 * 5; i++) {
        const t = i * DT;
        const wob = Math.PI / 2 + amp * Math.sin(t * 2 * Math.PI * hz) + drift * Math.sin(t * 1.3);
        const k = 1 - Math.exp(-DT / 0.03);
        f.x += (Math.sin(wob) - f.x) * k; // the stick vector is smoothed, not the angle
        f.y += (Math.cos(wob) - f.y) * k;
        stepRig(S, { dt: DT, speed: 330, vmax: VMAX, accel: 0, heading: Math.atan2(f.x, f.y) });
        if (t > 1) { worst = Math.max(worst, Math.abs(S.yaw - Math.PI / 2)); if (S.faceT !== prevT) retargets++; }
        prevT = S.faceT;
      }
      return { worst, retargets };
    };
    const tremor = run(0.2, 8, 0.15); // +-11 degrees of tremor on top of a slow +-9 degree drift
    const sloppy = run(0.35, 4, 0.12); // a loose thumb: +-20 degrees
    ok(tremor.worst < 0.02 && tremor.retargets === 0, `a trembling thumb leaves the facing dead steady (off by ${(tremor.worst * 57.3).toFixed(1)}°)`);
    ok(sloppy.worst < 0.02 && sloppy.retargets === 0, `and so does a loose one (off by ${(sloppy.worst * 57.3).toFixed(1)}°)`);
  }

  // 6b. it turns the instant you steer, and a diagonal is seen at three quarters
  {
    const timeTo = (from, to, frac) => {
      const S = createRig();
      for (let i = 0; i < 120; i++) stepRig(S, { dt: DT, speed: 330, vmax: VMAX, accel: 0, heading: from });
      const y0 = S.yaw;
      const total = Math.abs(wrapPi(to - y0));
      for (let i = 1; i < 120; i++) {
        stepRig(S, { dt: DT, speed: 330, vmax: VMAX, accel: 0, heading: to });
        if (Math.abs(wrapPi(S.yaw - y0)) >= frac * total) return i * DT * 1000;
      }
      return 9999;
    };
    const t90 = timeTo(Math.PI / 2, 0, 0.9);
    const tRev = timeTo(Math.PI / 2, -Math.PI / 2, 0.9);
    ok(t90 <= 170, `a 90° turn is 90% done in ${t90.toFixed(0)} ms (the old version took 217)`);
    ok(tRev <= 230, `a full reversal is 90% done in ${tRev.toFixed(0)} ms (the old version took 300)`);
    const S = createRig();
    for (let i = 0; i < 90; i++) stepRig(S, { dt: DT, speed: 330, vmax: VMAX, accel: 0, heading: Math.PI / 4 });
    ok(Math.abs(S.yaw - Math.PI / 4) < 0.05, "a diagonal run faces the diagonal (three quarters)", `yaw ${S.yaw.toFixed(2)}`);
    const S2 = createRig();
    for (let i = 0; i < 90; i++) stepRig(S2, { dt: DT, speed: 330, vmax: VMAX, accel: 0, heading: Math.PI / 2 + 0.3 });
    ok(Math.abs(S2.yaw - Math.PI / 2) < 0.01, "within about 20° of a clean view it settles exactly into it");
  }

  // 7. reversing direction pivots through the front, so the face turns to the camera
  {
    const S = createRig();
    let minAbs = 9;
    for (let i = 0; i < 60 * 3; i++) {
      const t = i * DT;
      const heading = t < 1.5 ? Math.PI / 2 : -Math.PI / 2;
      stepRig(S, { dt: DT, speed: 300, vmax: VMAX, accel: 0, heading });
      if (t > 1.5) minAbs = Math.min(minAbs, Math.abs(wrapPi(S.yaw)));
    }
    ok(minAbs < 0.35, `a reversal pivots through the front (closest to the camera ${((minAbs * 180) / Math.PI).toFixed(0)}°)`);
  }
}

// robustness: bad input must never leave NaN behind
console.log("\nbad input");
{
  const S = createRig();
  const finite = (o) => !/NaN|Infinity/.test(JSON.stringify([o.legs, o.arms, o.torso, o.head, o.face, o.shadow]));
  let allFinite = true;
  const odd = [
    { dt: -0.005, speed: 0, vmax: VMAX, accel: 0, heading: 0 },
    { dt: 0, speed: 300, vmax: VMAX, accel: 0, heading: 0 },
    { dt: 5, speed: 300, vmax: VMAX, accel: 1e9, heading: 1e9 },
    { dt: NaN, speed: NaN, vmax: VMAX, accel: NaN, heading: NaN },
    { dt: 1 / 60, speed: -50, vmax: 0, accel: Infinity, heading: -Infinity },
  ];
  for (const inp of odd) allFinite = allFinite && finite(stepRig(S, inp));
  ok(allFinite, "negative, zero, huge and NaN inputs all give finite output");
  S.lean = NaN; // simulate a poisoned state
  ok(finite(stepRig(S, { dt: 1 / 60, speed: 200, vmax: VMAX, accel: 0, heading: 1 })), "a poisoned state recovers by itself");
}

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) { console.log(" - " + fails.join("\n - ")); process.exit(1); }
