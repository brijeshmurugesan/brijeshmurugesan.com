"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { about, hero } from "@/lib/content";
import { dict, langs, type Dict, type LangCode } from "@/lib/i18n";

type SpotId = "p1" | "p2" | "p3" | "p4" | "p5" | "p6" | "p7";

const WORLD_W = 3800;
const WORLD_H = 2400;
const SPEED = 430; // world px per second
const SLEEP_MS = 10000; // idle time before the character goes to bed
const WAKE_MS = 900; // the jump out of bed
const START = { x: 700, y: 760 }; // spawn right by place 1, the professional section
const MINI_W = 196;
const MINI_H = Math.round((MINI_W * WORLD_H) / WORLD_W);
const PIN_H = 56;

// The terrain is drawn rotated; the minimap and big map reuse the exact same geometry so they line up.
const TILT = "rotate(-18 1900 1200)";
const RIVER_D = "M-900 1750 C 400 1100, 1300 2350, 2200 1700 S 3700 1100, 5000 1550";
const MAIN_ROADS: [number, number, number, number][] = [
  [-400, 2900, 4200, -200],
  [600, 3400, 2900, -600],
];
const POND = { cx: 1500, cy: 520, rx: 120, ry: 80 };

// scattered on purpose: different distances, different directions
const spots: { id: SpotId; n: number; x: number; y: number; color: string }[] = [
  { id: "p1", n: 1, x: 480, y: 420, color: "#ef4444" },
  { id: "p3", n: 2, x: 2050, y: 380, color: "#7c3aed" }, // About me
  { id: "p2", n: 3, x: 1300, y: 1100, color: "#f59e0b" }, // India
  { id: "p4", n: 4, x: 2350, y: 1010, color: "#3b82f6" },
  { id: "p5", n: 5, x: 3450, y: 650, color: "#22a06b" },
  { id: "p6", n: 6, x: 880, y: 1980, color: "#0f6b4f" },
  { id: "p7", n: 7, x: 3100, y: 2000, color: "#64748b" },
];

const rand = (seed: number) => {
  let t = seed;
  return () => {
    t = (t * 1664525 + 1013904223) % 4294967296;
    return t / 4294967296;
  };
};
const r1 = (n: number) => Math.round(n * 10) / 10;

const parks = [
  { x: 260, y: 520, w: 460, h: 320 },
  { x: 1600, y: 150, w: 520, h: 340 },
  { x: 2750, y: 1400, w: 560, h: 360 },
  { x: 1250, y: 1650, w: 460, h: 300 },
  { x: 1500, y: 760, w: 320, h: 230 },
  { x: 3050, y: 300, w: 340, h: 280 },
  { x: 380, y: 1250, w: 380, h: 260 },
  { x: 2200, y: 1850, w: 420, h: 280 },
];

/** Buildings stay neutral (fill, outline) so the vivid roads, parks and water carry the colour. */
const BUILDING_FILL: [string, string][] = [
  ["#e4dcbd", "#cfc6a2"],
  ["#e8e1c6", "#cfc6a2"],
  ["#ddd4b3", "#cfc6a2"],
];

function Terrain() {
  const data = useMemo(() => {
    const rnd = rand(11);
    const buildings: { x: number; y: number; w: number; h: number; k: number; a: number }[] = [];
    for (let i = 0; i < 2200; i++) {
      buildings.push({
        x: r1(-1200 + rnd() * 5600),
        y: r1(-1000 + rnd() * 4400),
        w: r1(30 + rnd() * 70),
        h: r1(26 + rnd() * 56),
        k: Math.floor(rnd() * BUILDING_FILL.length),
        a: r1((rnd() - 0.5) * 7),
      });
    }
    const hy: { v: number; big: boolean }[] = [];
    for (let y = -1000, i = 0; y < 3600; y += 150 + rnd() * 110, i++) hy.push({ v: r1(y), big: i % 4 === 0 });
    const vx: { v: number; big: boolean }[] = [];
    for (let x = -1200, i = 0; x < 5000; x += 170 + rnd() * 130, i++) vx.push({ v: r1(x), big: i % 5 === 0 });
    const trees = parks.flatMap((pk, pi) =>
      Array.from({ length: 46 }, (_, i) => ({
        key: `${pi}-${i}`,
        cx: r1(pk.x + 16 + rnd() * (pk.w - 32)),
        cy: r1(pk.y + 16 + rnd() * (pk.h - 32)),
        r: r1(7 + rnd() * 9),
      }))
    );
    // Collapse thousands of tiny elements into a few paths: far less to style, lay out and paint every frame.
    const bp = BUILDING_FILL.map(() => "");
    for (const b of buildings) {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const ang = (b.a * Math.PI) / 180;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const pts = (
        [[-b.w / 2, -b.h / 2], [b.w / 2, -b.h / 2], [b.w / 2, b.h / 2], [-b.w / 2, b.h / 2]] as const
      ).map(([px, py]) => `${r1(cx + px * c - py * sn)} ${r1(cy + px * sn + py * c)}`);
      bp[b.k] += `M${pts[0]}L${pts[1]}L${pts[2]}L${pts[3]}Z`;
    }
    const hLine = (v: number) => `M-1500 ${v}H5300`;
    const vLine = (v: number) => `M${v} -1200V3600`;
    const roadBig = hy.filter((r) => r.big).map((r) => hLine(r.v)).join("") + vx.filter((r) => r.big).map((r) => vLine(r.v)).join("");
    const hSmall = hy.filter((r) => !r.big).map((r) => hLine(r.v)).join("");
    const vSmall = vx.filter((r) => !r.big).map((r) => vLine(r.v)).join("");
    const treePath = trees.map((t) => `M${r1(t.cx - t.r)} ${t.cy}a${t.r} ${t.r} 0 1 0 ${r1(2 * t.r)} 0a${t.r} ${t.r} 0 1 0 ${r1(-2 * t.r)} 0Z`).join("");
    return { bp, roadBig, hSmall, vSmall, treePath };
  }, []);

  
  const roads = (
    <>
      <path d={data.roadBig} strokeWidth={22} />
      <path d={data.hSmall} strokeWidth={12} />
      <path d={data.vSmall} strokeWidth={11} />
    </>
  );

  const label = (x: number, y: number, t: string) => (
    <text key={t + x + y} x={x} y={y} fontSize="15" letterSpacing="3" fill="#8a7a55" style={{ fontFamily: "var(--font-hand), sans-serif" }}>
      {t}
    </text>
  );

  return (
    <svg width={WORLD_W} height={WORLD_H} viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} className="absolute left-0 top-0" aria-hidden="true">
      <rect width={WORLD_W} height={WORLD_H} fill="#efe8d2" />
      <g>
        <g transform={TILT}>
          {data.bp.map((d, k) => (
            <path key={k} d={d} fill={BUILDING_FILL[k][0]} stroke={BUILDING_FILL[k][1]} strokeWidth="1.2" strokeLinejoin="round" />
          ))}

          <g stroke="#d8c9a0" fill="none">{roads}</g>
          <g stroke="#faf6e8" fill="none">{roads}</g>

          {/* main road */}
          {MAIN_ROADS.map(([x1, y1, x2, y2], i) => (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f2a900" strokeWidth={i === 0 ? 40 : 24} />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={i === 0 ? "#ffd43b" : "#ffe27a"} strokeWidth={i === 0 ? 31 : 16} />
            </g>
          ))}

          {/* parks + trees */}
          {parks.map((pk) => (
            <rect key={pk.x + "-" + pk.y} x={pk.x} y={pk.y} width={pk.w} height={pk.h} rx="40" fill="#a8e07f" stroke="#6fbf48" strokeWidth="2.5" />
          ))}
          <path d={data.treePath} fill="#4fbf3a" stroke="#2f9a28" strokeWidth="1.5" />

          {/* river */}
          <path d={RIVER_D} fill="none" stroke="#2f8be0" strokeWidth="66" strokeLinecap="round" />
          <path d={RIVER_D} fill="none" stroke="#4aa8f5" strokeWidth="54" strokeLinecap="round" />
          <path d={RIVER_D} fill="none" stroke="#bfe4ff" strokeWidth="46" strokeLinecap="round" strokeDasharray="3 11" />
          <ellipse cx={POND.cx} cy={POND.cy} rx={POND.rx} ry={POND.ry} fill="#4aa8f5" stroke="#2f8be0" strokeWidth="3" />

          {label(200, 305, "MAIN ST")}
          {label(2100, 780, "CAMPUS DR")}
          {label(800, 1260, "PIEDMONT AVE")}
          {label(3000, 2160, "CONCORD PKWY")}
          {label(1400, 1815, "OAK ST")}
        </g>
      </g>
    </svg>
  );
}

/** Simplified overview of the whole world, used by the minimap and the big map. */
function MapSvg({
  dotRef,
  viewRef,
  player,
  big,
  touch,
  labelFor,
  onPick,
}: {
  dotRef?: React.Ref<SVGCircleElement>;
  viewRef?: React.Ref<SVGRectElement>;
  player?: { x: number; y: number };
  big?: boolean;
  touch?: boolean;
  labelFor?: (n: number) => string;
  onPick?: (id: SpotId) => void;
}) {
  return (
    <svg viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} className="block h-full w-full" preserveAspectRatio={big ? "xMidYMid meet" : "none"} aria-hidden={big ? undefined : true}>
      <rect width={WORLD_W} height={WORLD_H} fill="#efe8d2" />
      <g transform={TILT}>
        {parks.map((pk) => (
          <rect key={pk.x + "-" + pk.y} x={pk.x} y={pk.y} width={pk.w} height={pk.h} rx="40" fill="#a8e07f" />
        ))}
        {MAIN_ROADS.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffd43b" strokeWidth={i === 0 ? 62 : 44} />
        ))}
        <path d={RIVER_D} fill="none" stroke="#4aa8f5" strokeWidth="96" strokeLinecap="round" />
        <ellipse cx={POND.cx} cy={POND.cy} rx={POND.rx} ry={POND.ry} fill="#4aa8f5" />
      </g>
      {viewRef && <rect ref={viewRef} fill="rgba(255,255,255,.35)" stroke="#1d1b16" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      {spots.map((s) => {
        const k = big && touch ? 1.55 : 1; // pins and labels grow on touch screens so they are easy to hit
        const r = (big ? 130 : 110) * k;
        return (
          <g
            key={s.id}
            onClick={onPick ? () => onPick(s.id) : undefined}
            className={onPick ? "cursor-pointer" : undefined}
            role={onPick ? "button" : undefined}
            aria-label={onPick && labelFor ? labelFor(s.n) : undefined}
          >
            {onPick && <circle cx={s.x} cy={s.y} r={Math.max(r, 300)} fill="transparent" />}
            <circle cx={s.x} cy={s.y} r={r} fill={s.color} stroke="#fff" strokeWidth={(big ? 28 : 30) * k} />
            <text x={s.x} y={s.y} dy="0.36em" textAnchor="middle" fontSize={150 * k} fontWeight="800" fill="#fff" style={{ fontFamily: "var(--font-bricolage), sans-serif" }}>{s.n}</text>
            {big && labelFor && (
              <text x={s.x} y={s.y + (s.y > WORLD_H - 450 ? -180 * k : 240 * k)} textAnchor="middle" fontSize={110 * k} fill="#1d1b16" style={{ fontFamily: "var(--font-hand), sans-serif" }}>{labelFor(s.n)}</text>
            )}
          </g>
        );
      })}
      {player && <circle cx={player.x} cy={player.y} r="80" fill="#e5484d" stroke="#1d1b16" strokeWidth="30" />}
      {dotRef && <circle ref={dotRef} r="80" fill="#e5484d" stroke="#1d1b16" strokeWidth="30" />}
    </svg>
  );
}

const INK = "#1d1b16";

const P = "#1d1b16";
const PAPER = "#fffdf6";
const SKIN = "#f4c9a0";
const SHIRT = "#e5484d"; // matches the "you are here" dot on the minimap
const PANTS = "#2f4a8f";
const HAIR = "#3a261b";
const SHOE = "#fffdf6";
const SOLE = "#2b2b33";
const ln = { stroke: P, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
const limb = { ...ln, stroke: PANTS, strokeWidth: 3 };
const arm = { ...ln, stroke: "#d9a577", strokeWidth: 2.6 };

/** Hand-drawn stick figure: outlined head with a face that changes expression. */
function Front() {
  return (
    <g className="bob">
      <g className="leg-a"><path d="M21 52 L20 78.5" {...limb} /><ellipse cx="19" cy="79.6" rx="3.6" ry="1.9" fill={SHOE} stroke={P} strokeWidth="1.5" /></g>
      <g className="leg-b"><path d="M27 52 L28 78.5" {...limb} /><ellipse cx="29" cy="79.6" rx="3.6" ry="1.9" fill={SHOE} stroke={P} strokeWidth="1.5" /></g>
      <g className="torso">
        <g className="arm-b"><path d="M16.5 29 Q9.5 37 10.5 50" {...arm} /></g>
        <g className="arm-a"><path d="M31.5 29 Q38.5 37 37.5 50" {...arm} /></g>
        <rect x="16" y="26" width="16" height="26" rx="1.8" fill={SHIRT} stroke={P} strokeWidth="2" strokeLinejoin="round" />
        <g className="head">
          <circle cx="24" cy="15.5" r="10.5" fill={SKIN} stroke={P} strokeWidth="2" />
          <path className="hair" d="M13.8 14 Q13.4 4.8 24 4.8 Q34.6 4.8 34.2 14 Q30.5 9 24 9.6 Q17.5 9 13.8 14 Z" fill={HAIR} stroke={P} strokeWidth="1.6" strokeLinejoin="round" />
          <g className="face">
            <ellipse className="eye" cx="20.6" cy="15" rx="1.3" ry="1.8" fill={P} />
            <ellipse className="eye" cx="27.4" cy="15" rx="1.3" ry="1.8" fill={P} />
            <path className="m-smile" d="M21.4 20.6 Q24 22.6 26.6 20.6" {...ln} strokeWidth="1.7" />
            <ellipse className="m-o" cx="24" cy="21.2" rx="1.5" ry="2" fill={P} />
            <path className="m-wide" d="M21 19.8 Q24 19.4 27 19.8 Q26.4 24.8 24 24.8 Q21.6 24.8 21 19.8 Z" fill={P} stroke={P} strokeWidth="1.2" strokeLinejoin="round" />
          </g>
        </g>
      </g>
    </g>
  );
}

function Back() {
  return (
    <g className="bob">
      <g className="leg-a"><path d="M21 52 L20 78.5" {...limb} /><ellipse cx="19" cy="79.6" rx="3.6" ry="1.9" fill={SHOE} stroke={P} strokeWidth="1.5" /></g>
      <g className="leg-b"><path d="M27 52 L28 78.5" {...limb} /><ellipse cx="29" cy="79.6" rx="3.6" ry="1.9" fill={SHOE} stroke={P} strokeWidth="1.5" /></g>
      <g className="torso">
        <g className="arm-b"><path d="M16.5 29 Q9.5 37 10.5 50" {...arm} /></g>
        <g className="arm-a"><path d="M31.5 29 Q38.5 37 37.5 50" {...arm} /></g>
        <rect x="16" y="26" width="16" height="26" rx="1.8" fill={SHIRT} stroke={P} strokeWidth="2" strokeLinejoin="round" />
        <g className="head">
          <circle cx="24" cy="15.5" r="10.5" fill={HAIR} stroke={P} strokeWidth="2" />
          <path d="M17 21.4 Q24 25.4 31 21.4" fill="none" stroke="#5a3d2d" strokeWidth="1.4" strokeLinecap="round" />
          <path className="hair" d="M13.6 17.5 Q12.8 4.6 24 4.6 Q35.2 4.6 34.4 17.5 Q33 11.5 24 11.2 Q15 11.5 13.6 17.5 Z" fill={HAIR} stroke={P} strokeWidth="1.6" strokeLinejoin="round" />
        </g>
      </g>
    </g>
  );
}

/** Side view: a real skeleton (hip, knee, ankle, shoulder, elbow) so the run cycle can use proper contact / down / passing / up poses. */
function Shoe() {
  return (
    <g className="foot">
      <path d="M22 76.8 H25.6 Q30.8 77.2 31 79.6 Q31 81 29.6 81 H22.6 Q21.6 81 21.6 79.8 Z" fill={SHOE} stroke={P} strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M21.9 80.2 H30.7" stroke={SOLE} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M26.2 77.6 V79" stroke={P} strokeWidth="1" strokeLinecap="round" opacity=".5" />
    </g>
  );
}

function Side({ closed = false }: { closed?: boolean }) {
  const farLeg = { ...limb, stroke: "#22356b" };
  const farArm = { ...arm, stroke: "#c08a62" };
  return (
    <g className="bob">
      <g className="leg-b">
        <path d="M24 52 V66" {...farLeg} />
        <g className="shin"><path d="M24 66 V77.6" {...farLeg} /><Shoe /></g>
      </g>
      <g className="arm-b">
        <path d="M24 29 V39" {...farArm} />
        <g className="fore"><path d="M24 39 V48.6" {...farArm} /><circle cx="24" cy="50.2" r="2.1" fill="#c08a62" stroke={P} strokeWidth="1.2" /></g>
      </g>
      <g className="torso">
        <rect x="18" y="26" width="12" height="26" rx="1.8" fill={SHIRT} stroke={P} strokeWidth="2" strokeLinejoin="round" />
        <path d="M18.6 50 H29.4" stroke="#b92f35" strokeWidth="2.2" strokeLinecap="round" />
        <g className="head">
          <path className="tuft" d="M17 11.4 Q9.6 9.4 8.4 15.8 Q12.8 14.6 16.4 17.6 Z" fill={HAIR} stroke={P} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="25" cy="15.5" r="10.5" fill={SKIN} stroke={P} strokeWidth="2" />
          <path className="hair" d="M14.6 17 Q13.6 4.8 25 4.8 Q33 4.8 35 11 Q28.5 8.6 23 11.4 Q18.5 13 18 18.4 Q15.6 18.6 14.6 17 Z" fill={HAIR} stroke={P} strokeWidth="1.6" strokeLinejoin="round" />
          <g className="face">
            {closed ? (
              <path d="M29 15 q1.5 1.5 3 0" {...ln} strokeWidth="1.5" />
            ) : (
              <ellipse className="eye" cx="30.4" cy="15" rx="1.3" ry="1.8" fill={P} />
            )}
            <path className="m-smile" d="M29.4 20.6 Q31.6 22.4 33.4 20.4" {...ln} strokeWidth="1.7" />
            <ellipse className="m-o" cx="32" cy="21.2" rx="1.4" ry="1.9" fill={P} />
            <path className="m-wide" d="M29.6 19.8 Q31.6 19.4 33.4 19.8 Q33 24.6 31.4 24.6 Q30 24.4 29.6 19.8 Z" fill={P} stroke={P} strokeWidth="1.2" strokeLinejoin="round" />
          </g>
        </g>
      </g>
      <g className="leg-a">
        <path d="M24 52 V66" {...limb} />
        <g className="shin"><path d="M24 66 V77.6" {...limb} /><Shoe /></g>
      </g>
      <g className="arm-a">
        <path d="M24 29 V39" {...arm} />
        <g className="fore"><path d="M24 39 V48.6" {...arm} /><circle cx="24" cy="50.2" r="2.1" fill={SKIN} stroke={P} strokeWidth="1.2" /></g>
      </g>
    </g>
  );
}

/** Puffs of dust at the heels and speed streaks behind the runner (only visible while running, side view). */
function RunFx() {
  return (
    <g className="runfx">
      <circle className="dust dust-a" cx="19" cy="79" r="3.2" fill="#e9dfbf" stroke="#c9b98d" strokeWidth="1" />
      <circle className="dust dust-b" cx="19" cy="79" r="3.2" fill="#e9dfbf" stroke="#c9b98d" strokeWidth="1" />
      <g stroke="#1d1b16" strokeWidth="1.6" strokeLinecap="round" opacity=".28">
        <path className="streak s1" d="M6 36 H-6" />
        <path className="streak s2" d="M8 48 H-10" />
        <path className="streak s3" d="M6 60 H-4" />
      </g>
    </g>
  );
}

const WOOD = "#c8a67f";

/** A cosy wooden bed: carved headboard and footboard, turned feet, quilted mattress, two pillows, a nightstand with a glowing lamp, and a rug. */
function Bed({ cls }: { cls: string }) {
  const sw = { stroke: P, strokeWidth: 2, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <g className={cls}>
      {/* rug and soft shadow */}
      <ellipse cx="30" cy="82.5" rx="62" ry="5" fill="#d98a7a" stroke={P} strokeWidth="1.6" />
      <ellipse cx="30" cy="82.5" rx="55" ry="3.4" fill="none" stroke="#fbe3d4" strokeWidth="1.2" strokeDasharray="3 3" opacity=".8" />
      <ellipse cx="27" cy="81" rx="48" ry="3" fill={INK} opacity=".18" />
      {/* nightstand + lamp */}
      <rect x="78" y="62" width="19" height="19" rx="2.5" fill={WOOD} {...sw} />
      <path d="M79 70 H96" stroke={P} strokeWidth="1.4" opacity=".55" />
      <circle cx="87.5" cy="66" r="1.3" fill="#e2b83f" stroke={P} strokeWidth="1" />
      <circle cx="87.5" cy="75.5" r="1.3" fill="#e2b83f" stroke={P} strokeWidth="1" />
      <path d="M81 81 V84 M94 81 V84" stroke={P} strokeWidth="2" strokeLinecap="round" />
      <circle className="lamp-glow" cx="87.5" cy="48" r="17" fill="#ffd978" opacity=".3" />
      <path d="M87.5 61.5 V55" stroke={P} strokeWidth="2" strokeLinecap="round" />
      <path d="M80.5 55 H94.5" stroke={P} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M81.5 54 L84.5 42 H90.5 L93.5 54 Z" fill="#fde7a1" {...sw} />
      <path d="M84.2 46 H90.8" stroke={P} strokeWidth="1" opacity=".35" />
      {/* footboard with turned finial */}
      <path d="M-19 80.5 V64 Q-19 58.5 -15 58.5 Q-11 58.5 -11 64 V80.5 Z" fill={WOOD} {...sw} />
      <path d="M-18 66 H-12 M-18 73 H-12" stroke={P} strokeWidth="1.1" opacity=".45" strokeLinecap="round" />
      <circle cx="-15" cy="56.6" r="2.3" fill="#e2b83f" {...sw} strokeWidth="1.5" />
      {/* tall arched headboard with inset panels */}
      <path d="M62 80.5 V47 Q62 36 70 36 Q78 36 78 47 V80.5 Z" fill={WOOD} {...sw} />
      <path d="M65 78 V48 Q65 41 70 41 Q75 41 75 48 V78 Z" fill="#d8b98f" stroke={P} strokeWidth="1.2" opacity=".9" />
      <path d="M65.5 56 H74.5 M65.5 64 H74.5 M65.5 72 H74.5" stroke={P} strokeWidth="1" opacity=".4" strokeLinecap="round" />
      <circle cx="70" cy="34.2" r="2.6" fill="#e2b83f" {...sw} strokeWidth="1.5" />
      {/* side rail, turned feet */}
      <rect x="-11" y="75.5" width="74" height="5.5" rx="1.8" fill="#b78d5f" {...sw} />
      <path d="M-4 81 V84 M56 81 V84" stroke={P} strokeWidth="2.4" strokeLinecap="round" />
      {/* quilted mattress with piped edge */}
      <rect x="-10" y="68" width="73" height="9" rx="4" fill="#fbf6e6" {...sw} />
      <path d="M-5 72.8 H58" stroke="#e7a99a" strokeWidth="1.3" strokeDasharray="2.4 2.4" opacity=".9" strokeLinecap="round" />
      {/* two pillows */}
      <rect x="36" y="63" width="21" height="9" rx="4.5" fill="#f3e9ff" {...sw} />
      <path d="M40 67.6 Q46.5 65.6 53 67.6" fill="none" stroke={P} strokeWidth="1.1" opacity=".4" strokeLinecap="round" />
      <rect x="43" y="59" width="21" height="12.5" rx="6" fill="#ffffff" {...sw} />
      <path d="M48 65.5 Q53.5 63 59 65.5" fill="none" stroke={P} strokeWidth="1.2" opacity=".4" strokeLinecap="round" />
      <circle cx="53.5" cy="68.3" r="1" fill="#e7a99a" />
    </g>
  );
}

function Walker() {
  return (
    <svg viewBox="0 0 48 84" className="h-full w-full overflow-visible" aria-hidden="true">
      <ellipse className="sh" cx="24" cy="79.5" rx="15" ry="3.4" fill={INK} opacity=".2" />
      <g data-v="front"><Front /></g>
      <g data-v="back"><Back /></g>
      <g data-v="side"><RunFx /><Side /></g>
      <g data-v="sleep">
        <g transform="translate(30 82) scale(1.28) translate(-30 -82)">
        <Bed cls="bed bed-in" />
        <g transform="translate(0 -8)">
          <g className="lie">
            <g className="sl-leg"><path d="M16 73.6 L1 72 L-6 75.6 M-6 75.6 H-2" {...limb} /></g>
            <g className="sl-leg2"><path d="M16 76.2 H-8 M-8 76.2 V72.4" {...limb} /></g>
            <g className="breath">
              <rect x="15" y="66.5" width="27" height="12.5" rx="2" fill={PAPER} stroke={P} strokeWidth="2" strokeLinejoin="round" />
              <rect x="2" y="62.5" width="43" height="17" rx="6" fill="#bcd3f5" stroke={P} strokeWidth="2" strokeLinejoin="round" />
              <rect x="2" y="62.5" width="9" height="17" rx="4" fill="#ffffff" stroke={P} strokeWidth="2" strokeLinejoin="round" />
              <path d="M16 63.5 V78.5 M23 63.5 V78.5 M30 63.5 V78.5 M37 63.5 V78.5" {...ln} strokeWidth="1.1" opacity=".35" />
              <path d="M20 69 l1 2.2 2.2 .6 -2.2 .8 -1 2.2 -1 -2.2 -2.2 -.8 2.2 -.6 Z M32 72.5 l.8 1.8 1.8 .5 -1.8 .6 -.8 1.8 -.8 -1.8 -1.8 -.6 1.8 -.5 Z" fill="#f6c94a" stroke={P} strokeWidth=".9" strokeLinejoin="round" />
            </g>
            <g className="sl-head">
              <circle cx="53" cy="68.5" r="10.5" fill={SKIN} stroke={P} strokeWidth="2" />
              <path d="M42.6 66.4 Q41.6 56.6 53 56.6 Q64.4 56.6 63.4 66.4 Q58.4 62.6 53 62.8 Q47.6 62.6 42.6 66.4 Z" fill={HAIR} stroke={P} strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M49 66.6 q1.6 1.6 3.2 0 M54 66.6 q1.6 1.6 3.2 0" {...ln} strokeWidth="1.5" />
              <ellipse className="snore" cx="53.2" cy="73" rx="1.8" ry="1.5" fill={P} />
              <circle className="bubble" cx="59" cy="72.4" r="4.2" fill="#bcd3f5" fillOpacity=".55" stroke={P} strokeWidth="1.3" />
            </g>
          </g>
        </g>
        </g>
        <g className="night" aria-hidden="true">
          <path d="M-8 14 a7.5 7.5 0 1 0 9.4 10.4 a6 6 0 1 1 -9.4 -10.4 Z" fill="#fde7a1" stroke={P} strokeWidth="1.4" strokeLinejoin="round" />
          <path className="star st1" d="M12 6 l1.1 2.6 2.6 1.1 -2.6 1.1 -1.1 2.6 -1.1 -2.6 -2.6 -1.1 2.6 -1.1 Z" fill="#f6c94a" stroke={P} strokeWidth=".9" strokeLinejoin="round" />
          <path className="star st2" d="M38 -2 l.9 2.1 2.1 .9 -2.1 .9 -.9 2.1 -.9 -2.1 -2.1 -.9 2.1 -.9 Z" fill="#bcd3f5" stroke={P} strokeWidth=".8" strokeLinejoin="round" />
          <path className="star st3" d="M-14 36 l.8 1.8 1.8 .8 -1.8 .8 -.8 1.8 -.8 -1.8 -1.8 -.8 1.8 -.8 Z" fill="#f6c94a" stroke={P} strokeWidth=".8" strokeLinejoin="round" />
        </g>
        <g fill={INK} style={{ fontFamily: "var(--font-bricolage), sans-serif" }} fontWeight="800">
          <text className="zz" x="62" y="40" fontSize="13">z</text>
          <text className="zz zz2" x="68" y="32" fontSize="16">z</text>
          <text className="zz zz3" x="75" y="23" fontSize="19">Z</text>
        </g>
      </g>
      <g data-v="wake">
        <g transform="translate(30 82) scale(1.28) translate(-30 -82)"><Bed cls="bed bed-out" /></g>
        <g className="wake-fig"><Front /></g>
      </g>
    </svg>
  );
}

function HoleArt({ dest }: { dest: boolean }) {
  const specks = [
    [14, 30, 2.2], [24, 52, 1.8], [38, 60, 2.4], [60, 64, 1.6], [86, 63, 2.2], [104, 58, 1.8],
    [120, 46, 2.4], [128, 30, 1.8], [118, 12, 2], [96, 6, 1.6], [48, 6, 2], [22, 14, 1.8],
  ];
  return (
    <span className="hole-art">
      <svg viewBox="0 0 140 70" width="140" height="70" className="overflow-visible">
        <defs>
          <radialGradient id="holePit" cx="50%" cy="38%" r="65%">
            <stop offset="0" stopColor="#050403" />
            <stop offset=".6" stopColor="#14100b" />
            <stop offset="1" stopColor="#2b2316" />
          </radialGradient>
          <linearGradient id="holeWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8e7e59" />
            <stop offset=".55" stopColor="#4a3f2b" />
            <stop offset="1" stopColor="#1c160e" />
          </linearGradient>
          <radialGradient id="holeGlow">
            <stop offset="0" stopColor="#9fd8ff" stopOpacity=".6" />
            <stop offset="1" stopColor="#9fd8ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="70" cy="40" rx="68" ry="27" fill="#1d1b16" opacity=".16" />
        <path
          d="M7 36 C4 20 30 7 70 8 C110 7 136 20 133 36 C136 55 108 64 70 62 C32 64 4 54 7 36 Z"
          fill="#c2b58a"
          stroke="#1d1b16"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <ellipse cx="70" cy="34" rx="56" ry="22.5" fill="#a89a6f" stroke="#1d1b16" strokeWidth="2.5" />
        <ellipse cx="70" cy="31.5" rx="53" ry="19.5" fill="#cfc397" />
        <ellipse cx="70" cy="34" rx="46" ry="17" fill="url(#holeWall)" stroke="#1d1b16" strokeWidth="2" />
        <ellipse cx="70" cy="38" rx="39" ry="12" fill="url(#holePit)" />
        <g className="hole-rings" fill="none" stroke="#a9ddff" strokeLinecap="round">
          <ellipse cx="70" cy="38" rx="30" ry="8.6" strokeWidth="1.6" />
          <ellipse cx="70" cy="38" rx="20" ry="5.6" strokeWidth="1.4" />
          <ellipse cx="70" cy="38" rx="10" ry="3" strokeWidth="1.2" />
        </g>
        <ellipse cx="70" cy="38" rx="34" ry="10" fill="url(#holeGlow)" opacity=".35" />
        <path d="M31 30 Q70 14 109 30" fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="2" strokeLinecap="round" />
        <path d="M17 40 Q70 63 123 40" fill="none" stroke="#8f8260" strokeWidth="5" strokeLinecap="round" />
        <path d="M17 40 Q70 63 123 40" fill="none" stroke="#1d1b16" strokeWidth="1.5" strokeLinecap="round" transform="translate(0 3)" opacity=".5" />
        {specks.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#8f8260" stroke="#1d1b16" strokeWidth="1" />
        ))}
      </svg>
      {dest && (
        <span className="hole-dust" aria-hidden="true">
          {[-62, -38, -14, 14, 38, 62].map((dx, i) => (
            <i key={dx} style={{ ["--dx" as string]: `${dx}px`, ["--dy" as string]: `${i % 2 ? -14 : -26}px` }} />
          ))}
        </span>
      )}
    </span>
  );
}

const aboutCopy: Record<LangCode, { alt: string; interests: string; interestsBody: string; hobbies: string; hobbiesBody: string; treat: string; treatBody: string }> = {
  en: { alt: "Brijesh holding an ice cream cone", interests: "A bit about me", interestsBody: "I love creating technical projects, especially ones related to geospatial tech. Outside of that obsession, I do research, simply because I like doing research.", hobbies: "Hobbies", hobbiesBody: "Basketball and volleyball, whenever I have free time.", treat: "Favorite dessert", treatBody: "A Boot Daddy from Andy's." },
  es: { alt: "Brijesh con un cono de helado", interests: "Un poco sobre mí", interestsBody: "Me encanta crear proyectos técnicos, sobre todo relacionados con la tecnología geoespacial. Fuera de esa obsesión, hago investigación simplemente porque me gusta investigar.", hobbies: "Pasatiempos", hobbiesBody: "Baloncesto y voleibol en mi tiempo libre.", treat: "Postre favorito", treatBody: "Un Boot Daddy de Andy's." },
  fr: { alt: "Brijesh tenant un cornet de glace", interests: "Un peu sur moi", interestsBody: "J'adore créer des projets techniques, surtout autour de la technologie géospatiale. En dehors de cette obsession, je fais de la recherche, tout simplement parce que j'aime ça.", hobbies: "Loisirs", hobbiesBody: "Basket et volley pendant mon temps libre.", treat: "Dessert préféré", treatBody: "Un Boot Daddy d'Andy's." },
  de: { alt: "Brijesh mit einer Eiswaffel", interests: "Ein bisschen über mich", interestsBody: "Ich liebe es, technische Projekte zu bauen, vor allem rund um Geodaten-Technologie. Abseits dieser Leidenschaft forsche ich, einfach weil ich Forschung mag.", hobbies: "Hobbys", hobbiesBody: "Basketball und Volleyball in meiner Freizeit.", treat: "Lieblingsdessert", treatBody: "Ein Boot Daddy von Andy's." },
  pt: { alt: "Brijesh segurando uma casquinha de sorvete", interests: "Um pouco sobre mim", interestsBody: "Adoro criar projetos técnicos, principalmente relacionados à tecnologia geoespacial. Fora dessa obsessão, faço pesquisa simplesmente porque gosto de pesquisar.", hobbies: "Hobbies", hobbiesBody: "Basquete e vôlei no meu tempo livre.", treat: "Sobremesa favorita", treatBody: "Um Boot Daddy da Andy's." },
  hi: { alt: "आइसक्रीम कोन पकड़े हुए ब्रिजेश", interests: "मेरे बारे में थोड़ा", interestsBody: "मुझे तकनीकी प्रोजेक्ट बनाना बहुत पसंद है, खासकर जियोस्पेशियल टेक्नोलॉजी से जुड़े प्रोजेक्ट। इस जुनून के अलावा रिसर्च भी मेरा शौक है, क्योंकि मुझे रिसर्च करना पसंद है।", hobbies: "शौक", hobbiesBody: "खाली समय में बास्केटबॉल और वॉलीबॉल खेलना।", treat: "पसंदीदा मिठाई", treatBody: "Andy's का Boot Daddy।" },
  ta: { alt: "ஐஸ்கிரீம் கோன் பிடித்திருக்கும் பிரிஜேஷ்", interests: "என்னைப் பற்றி சிறிது", interestsBody: "தொழில்நுட்பத் திட்டங்களை உருவாக்குவது எனக்கு மிகவும் பிடிக்கும், குறிப்பாக புவிசார் தொழில்நுட்பம் தொடர்பானவை. இந்த ஆர்வத்தைத் தாண்டி, ஆராய்ச்சி செய்வதும் எனக்குப் பிடிக்கும், அதனால் ஆராய்ச்சி செய்கிறேன்.", hobbies: "பொழுதுபோக்குகள்", hobbiesBody: "ஓய்வு நேரத்தில் கூடைப்பந்தும் கைப்பந்தும் விளையாடுவேன்.", treat: "பிடித்த இனிப்பு", treatBody: "Andy's இன் Boot Daddy." },
  zh: { alt: "手拿冰淇淋的 Brijesh", interests: "关于我", interestsBody: "我热爱做技术项目，尤其是和地理空间技术相关的。除了这份痴迷，我也做研究，因为我喜欢研究。", hobbies: "爱好", hobbiesBody: "空闲时打篮球和排球。", treat: "最爱的甜点", treatBody: "Andy's 的 Boot Daddy。" },
  ja: { alt: "アイスクリームを持つBrijesh", interests: "ちょっと自己紹介", interestsBody: "技術的なプロジェクトを作るのが大好きで、特に地理空間技術に関するものが好きです。それ以外にも、研究が好きなので研究をしています。", hobbies: "趣味", hobbiesBody: "空き時間にバスケットボールとバレーボールをします。", treat: "好きなデザート", treatBody: "Andy's の Boot Daddy。" },
  ko: { alt: "아이스크림을 든 Brijesh", interests: "나에 대해", interestsBody: "기술 프로젝트를 만드는 걸 정말 좋아하고, 특히 지리공간 기술과 관련된 것을 좋아해요. 이 열정 외에도 연구 자체가 좋아서 연구를 합니다.", hobbies: "취미", hobbiesBody: "여가 시간에 농구와 배구를 합니다.", treat: "좋아하는 디저트", treatBody: "Andy's의 Boot Daddy." },
};

const socialIcons = {
  LinkedIn: <path fill="#fff" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452z" />,
  GitHub: <path fill="#1d1b16" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />,
  "Google Scholar": (
    <>
      <path d="M12 2 1 10l11 8 11-8z" fill="#4285F4" />
      <path d="M5 14.6a7 7 0 0 0 14 0V12l-7 5-7-5z" fill="#356AC3" />
      <circle cx="12" cy="16" r="3.4" fill="#fff" fillOpacity=".9" />
    </>
  ),
};

function Intro({ onPlay }: { onPlay: () => void }) {
  const [pct, setPct] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const ready = pct >= 100;

  useEffect(() => {
    let raf = 0;
    let t0 = 0;
    let dead = false;
    const DUR = 2800;
    const tick = (now: number) => {
      if (dead) return;
      if (!t0) t0 = now;
      const x = Math.min(1, (now - t0) / DUR);
      // eases, hesitates around 60-70% like a real loader, then rushes to 100
      const e = x < 0.6 ? x * 1.1 : x < 0.78 ? 0.66 + (x - 0.6) * 0.3 : 0.714 + (x - 0.78) * 1.3;
      setPct(Math.min(100, Math.round(Math.min(1, e) * 100)));
      if (x < 1) raf = requestAnimationFrame(tick);
      else setPct(100);
    };
    const go = () => { raf = requestAnimationFrame(tick); };
    const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts;
    if (fonts?.ready) { Promise.race([fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(go); } else go();
    return () => { dead = true; cancelAnimationFrame(raf); };
  }, []);

  const play = () => {
    if (!ready || leaving) return;
    setLeaving(true);
    setTimeout(onPlay, 500);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (ready && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); play(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  return (
    <div
      data-ui
      className={`absolute inset-0 z-[60] flex flex-col items-center justify-center bg-linear-to-br from-[#fff1b8]/80 via-paper/75 to-[#cfe6ff]/80 px-[max(1.5rem,env(safe-area-inset-left))] pt-[env(safe-area-inset-top)] text-center backdrop-blur-md transition-opacity duration-500 ${leaving ? "pointer-events-none opacity-0" : "opacity-100"}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
      <h1 className="font-display text-[clamp(2.2rem,min(11vw,17vh),6.5rem)] font-extrabold uppercase leading-[.88] tracking-tight text-ink [text-shadow:4px_4px_0_#f6c94a]">
        {hero.first}
        <br />
        {hero.last}
      </h1>
      <div className="mt-5 flex items-center gap-3 text-ink-soft">
        <span className="h-0.5 w-12 bg-ink-soft" />
        <span className="font-display text-xl font-bold uppercase tracking-[0.3em]">Portfolio</span>
        <span className="h-0.5 w-12 bg-ink-soft" />
      </div>

      <div className="mt-12 flex h-20 w-full max-w-xs flex-col items-center justify-start max-sm:mt-8 short:mt-4">
        {!ready ? (
          <>
            <div className="h-6 w-full overflow-hidden rounded-full border-[2.5px] border-ink bg-white shadow-[3px_3px_0_#1d1b16]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Loading">
              <div
                className="h-full rounded-full bg-brand [background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.28)_0_8px,transparent_8px_16px)]"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-2 text-xl text-ink">Loading map… {pct}%</p>
          </>
        ) : (
          <button
            type="button"
            ref={(el) => el?.focus({ preventScroll: true })}
            onClick={play}
            className="intro-play rounded-xl border-[3px] border-ink bg-pin px-12 py-2 font-display text-3xl font-extrabold tracking-wider text-white shadow-[5px_5px_0_#1d1b16] transition-transform hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#1d1b16]"
          >
            PLAY
          </button>
        )}
      </div>

      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 px-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
        <span className="text-xl text-ink">No time to explore my portfolio?</span>
        <a
          href={about.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 rounded-lg border-2 border-ink bg-[#0A66C2] px-3 py-0.5 text-lg font-bold text-white shadow-[2px_2px_0_#1d1b16] transition-colors hover:bg-[#004182]"
        >
          LinkedIn ↗
        </a>
      </div>
    </div>
  );
}

function Blank({ text, tall = false }: { text: string; tall?: boolean }) {
  return (
    <div className={`flex items-center justify-center rounded-xl border-2 border-dashed border-ink/30 font-body text-lg text-ink-soft ${tall ? "aspect-[4/3]" : "h-40"}`}>
      {text}
    </div>
  );
}

/** Soft card tints so panel content reads as colour-coded, not a wall of white. */
const tints = ["bg-[#ffc9bf]", "bg-[#bcd9ff]", "bg-[#c3ecab]", "bg-[#dccdff]", "bg-[#ffe28a]", "bg-[#a9ebd5]"];

const box =
  "border-[2.5px] border-ink bg-white shadow-[3px_3px_0_#1d1b16] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#1d1b16]";
const still = "active:translate-x-0 active:translate-y-0 active:shadow-[3px_3px_0_#1d1b16]";

const decaPhotos: { n: string; alt: string; land?: boolean; pos?: string }[] = [
  { n: "01", alt: "On stage with a medal and the North Carolina DECA trophy", pos: "50% 12%" },
  { n: "05", alt: "Close-up of the 2026 2nd place Finance Operations Research trophy" },
  { n: "06", alt: "Seated at the conference with the medal and trophy" },
  { n: "02", alt: "With a teammate holding plaques in front of the DECA backdrop", land: true },
  { n: "09", alt: "The arena before the conference session", land: true },
  { n: "03", alt: "Holding the award plaques in the audience" },
  { n: "04", alt: "The conference screen calling the Finance Operations Research competitors", pos: "50% 4%" },
  { n: "08", alt: "Conference lanyards covered in collectible pins" },
];

const homePhotos: { n: string; alt: string; wide?: boolean; pos?: string }[] = [
  { n: "04", alt: "A temple at the foot of the hills at dusk", wide: true, pos: "50% 40%" },
  { n: "01", alt: "A road bus at the foot of green hills" },
  { n: "02", alt: "A winding road through the hills" },
  { n: "07", alt: "The city skyline from above", pos: "50% 60%" },
  { n: "03", alt: "Looking out over the city from the hilltop" },
  { n: "05", alt: "The Adiyogi statue under a soft sky" },
  { n: "06", alt: "The Adiyogi statue glowing blue against the night sky", pos: "50% 22%" },
];

const homeCopy: Record<LangCode, { title: string; intro: string; bornL: string; bornV: string; grewL: string; grewV: string; visitL: string; visitV: string; actorL: string }> = {
  en: { title: "Where I'm from", intro: "I was born in Coimbatore, a city in Tamil Nadu, India, but I didn't stay long. I grew up in America, bouncing from state to state, so I never really had one hometown. India's still where my roots are though. I've only been back once in the last ten years, about three years ago.", bornL: "Born in", bornV: "Coimbatore, Tamil Nadu, India", grewL: "Grew up", grewV: "Across America, state to state", visitL: "Last visit to India", visitV: "Three years ago", actorL: "Favorite actor" },
  es: { title: "De dónde soy", intro: "Nací en Coimbatore, una ciudad de Tamil Nadu, India, pero no me quedé mucho. Crecí en Estados Unidos, mudándome de estado en estado, así que nunca tuve realmente un solo lugar de origen. Aun así, India es donde están mis raíces. Solo he vuelto una vez en los últimos diez años, hace unos tres años.", bornL: "Nací en", bornV: "Coimbatore, Tamil Nadu, India", grewL: "Crecí", grewV: "Por todo Estados Unidos, de estado en estado", visitL: "Última visita a India", visitV: "Hace tres años", actorL: "Actor favorito" },
  fr: { title: "D'où je viens", intro: "Je suis né à Coimbatore, une ville du Tamil Nadu, en Inde, mais je n'y suis pas resté longtemps. J'ai grandi aux États-Unis, en changeant d'État sans cesse, donc je n'ai jamais vraiment eu une seule ville d'origine. L'Inde reste quand même mes racines. Je n'y suis retourné qu'une fois ces dix dernières années, il y a environ trois ans.", bornL: "Né à", bornV: "Coimbatore, Tamil Nadu, Inde", grewL: "J'ai grandi", grewV: "Partout aux États-Unis, d'État en État", visitL: "Dernière visite en Inde", visitV: "Il y a trois ans", actorL: "Acteur préféré" },
  de: { title: "Woher ich komme", intro: "Ich bin in Coimbatore geboren, einer Stadt in Tamil Nadu, Indien, aber lange war ich nicht dort. Ich bin in Amerika aufgewachsen und von Staat zu Staat gezogen, also hatte ich nie so richtig eine Heimatstadt. Indien ist trotzdem der Ort meiner Wurzeln. In den letzten zehn Jahren war ich nur einmal dort, vor ungefähr drei Jahren.", bornL: "Geboren in", bornV: "Coimbatore, Tamil Nadu, Indien", grewL: "Aufgewachsen", grewV: "Quer durch Amerika, von Staat zu Staat", visitL: "Letzter Besuch in Indien", visitV: "Vor drei Jahren", actorL: "Lieblingsschauspieler" },
  pt: { title: "De onde eu venho", intro: "Nasci em Coimbatore, uma cidade de Tâmil Nadu, na Índia, mas não fiquei muito tempo. Cresci nos Estados Unidos, pulando de estado em estado, então nunca tive uma cidade natal de verdade. Mesmo assim, a Índia é de onde vêm as minhas raízes. Só voltei uma vez nos últimos dez anos, uns três anos atrás.", bornL: "Nasci em", bornV: "Coimbatore, Tâmil Nadu, Índia", grewL: "Cresci", grewV: "Pelos Estados Unidos, de estado em estado", visitL: "Última visita à Índia", visitV: "Há três anos", actorL: "Ator favorito" },
  hi: { title: "मैं कहाँ से हूँ", intro: "मेरा जन्म भारत के तमिलनाडु के कोयंबटूर में हुआ, लेकिन मैं वहाँ ज़्यादा नहीं रहा। मैं अमेरिका में पला-बढ़ा, एक राज्य से दूसरे राज्य घूमते हुए, इसलिए मेरा कोई एक हमेशा वाला शहर नहीं रहा। फिर भी मेरी जड़ें भारत में ही हैं। पिछले दस सालों में मैं बस एक बार गया हूँ, करीब तीन साल पहले।", bornL: "जन्म", bornV: "कोयंबटूर, तमिलनाडु, भारत", grewL: "पला-बढ़ा", grewV: "पूरे अमेरिका में, राज्य दर राज्य", visitL: "भारत की आखिरी यात्रा", visitV: "तीन साल पहले", actorL: "पसंदीदा अभिनेता" },
  ta: { title: "நான் எங்கிருந்து வந்தேன்", intro: "நான் இந்தியாவின் தமிழ்நாட்டில் உள்ள கோயம்புத்தூரில் பிறந்தேன், ஆனால் அங்கே நீண்ட நாள் இருக்கவில்லை. அமெரிக்காவில் மாநிலம் மாநிலமாக மாறிக்கொண்டே வளர்ந்தேன், அதனால் எனக்கு ஒரே சொந்த ஊர் என்று இருந்ததில்லை. இருந்தாலும் என் வேர்கள் இந்தியாவில்தான். கடந்த பத்து ஆண்டுகளில் ஒரே ஒரு முறைதான் போயிருக்கேன், சுமார் மூன்று ஆண்டுகளுக்கு முன்பு.", bornL: "பிறந்த இடம்", bornV: "கோயம்புத்தூர், தமிழ்நாடு, இந்தியா", grewL: "வளர்ந்தது", grewV: "அமெரிக்கா முழுவதும், மாநிலம் மாநிலமாக", visitL: "இந்தியாவுக்கு கடைசி பயணம்", visitV: "மூன்று ஆண்டுகளுக்கு முன்", actorL: "பிடித்த நடிகர்" },
  zh: { title: "我来自哪里", intro: "我出生在印度泰米尔纳德邦的哥印拜陀，但没待多久。我在美国长大，一个州接一个州地搬，所以我从来没有真正意义上的一个老家。不过我的根还是在印度。过去十年我只回去过一次，大概三年前。", bornL: "出生地", bornV: "印度泰米尔纳德邦哥印拜陀", grewL: "成长", grewV: "在美国各州之间辗转", visitL: "上次回印度", visitV: "三年前", actorL: "最喜欢的演员" },
  ja: { title: "私の出身地", intro: "インドのタミル・ナードゥ州、コインバトールで生まれましたが、長くはいませんでした。アメリカで州から州へ引っ越しながら育ったので、これといった地元はないんです。それでもルーツはインドにあります。この10年で帰ったのは1回だけ、3年ほど前です。", bornL: "出生地", bornV: "インド、タミル・ナードゥ州コインバトール", grewL: "育った場所", grewV: "アメリカ各地、州から州へ", visitL: "最後のインド訪問", visitV: "3年前", actorL: "好きな俳優" },
  ko: { title: "내가 온 곳", intro: "저는 인도 타밀나두주 코임바토르에서 태어났지만 오래 있지는 않았어요. 미국에서 주를 옮겨 다니며 자라서 딱 한 곳의 고향은 없습니다. 그래도 뿌리는 인도에 있어요. 지난 10년 동안 딱 한 번, 3년 전쯤 다녀왔습니다.", bornL: "출생지", bornV: "인도 타밀나두주 코임바토르", grewL: "자란 곳", grewV: "미국 전역, 주에서 주로", visitL: "마지막 인도 방문", visitV: "3년 전", actorL: "좋아하는 배우" },
};

function Medal({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0" aria-hidden="true">
      <path d="M7 2 L12 10 L17 2" fill="none" stroke="#1d1b16" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="12" cy="15.5" r="6.2" fill={color} stroke="#1d1b16" strokeWidth="2.2" />
      <path d="M12 12.6 L13 14.7 L15.3 15 L13.6 16.6 L14 18.9 L12 17.8 L10 18.9 L10.4 16.6 L8.7 15 L11 14.7 Z" fill="#fff" />
    </svg>
  );
}

function DecaPanel({ t, onPhoto }: { t: Dict; onPhoto: (i: number) => void }) {
  const awards = [
    { title: t.award1Title, body: t.award1Body, color: "#c0c7d1" },
    { title: t.award2Title, body: t.award2Body, color: "#f6c94a" },
    { title: t.award3Title, body: t.award3Body, color: "#3b82f6" },
  ];
  return (
    <div className="mt-5 space-y-7">
      <section aria-labelledby="deca-awards">
        <h3 id="deca-awards" className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-ink">{t.awards}</h3>
        <ul className="mt-3 grid gap-3">
          {awards.map((a, ai) => (
            <li key={a.title} className={`flex gap-3 rounded-xl border-2 border-ink ${tints[ai % tints.length]} p-3.5 shadow-[3px_3px_0_#1d1b16]`}>
              <Medal color={a.color} />
              <div>
                <p className="font-display text-lg font-extrabold leading-snug tracking-tight">{a.title}</p>
                <p className="mt-0.5 text-lg leading-snug text-ink/80">{a.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="deca-report">
        <h3 id="deca-report" className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-ink">{t.report}</h3>
        <a
          href="/deca/finance-operations-research-report.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex items-center gap-4 rounded-xl border-2 border-ink bg-[#f6c94a] p-3.5 shadow-[3px_3px_0_#1d1b16] transition-transform hover:-translate-y-0.5"
        >
          <svg viewBox="0 0 32 40" className="h-12 w-10 shrink-0" aria-hidden="true">
            <path d="M3 2 H21 L29 10 V38 H3 Z" fill="#fff" stroke="#1d1b16" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M21 2 V10 H29" fill="none" stroke="#1d1b16" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M8 18 H24 M8 23 H24 M8 28 H18" stroke="#1d1b16" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="min-w-0">
            <span className="block font-display text-lg font-extrabold leading-snug tracking-tight">{t.reportTitle}</span>
            <span className="block text-lg leading-snug text-ink/80">{t.reportBody}</span>
            <span className="mt-1 inline-block rounded-lg border-2 border-ink bg-white px-2.5 py-0.5 text-base font-bold">{t.openReport} ↗</span>
          </span>
        </a>
      </section>

      <section aria-labelledby="deca-photos">
        <h3 id="deca-photos" className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-ink">{t.photos}</h3>
        <ul className="mt-3 grid grid-flow-dense grid-cols-2 gap-3 sm:grid-cols-6">
          {decaPhotos.map((ph, i) => (
            <li key={ph.n} className={ph.land ? "col-span-2 sm:col-span-3" : "col-span-1 sm:col-span-2"}>
              <button
                type="button"
                onClick={() => onPhoto(i)}
                aria-label={ph.alt}
                className="block w-full overflow-hidden rounded-lg border-2 border-ink bg-white shadow-[2px_2px_0_#1d1b16] transition-transform hover:-translate-y-0.5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/deca/photo-${ph.n}-thumb.jpg`}
                  alt={ph.alt}
                  width={480}
                  height={ph.land ? 320 : 640}
                  loading="lazy"
                  decoding="async"
                  className={`block w-full object-cover ${ph.land ? "aspect-[3/2]" : "aspect-[3/4]"}`}
                  style={{ objectPosition: ph.pos ?? "50% 50%" }}
                />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function HomePanel({ t, lang, onPhoto }: { t: Dict; lang: LangCode; onPhoto: (i: number) => void }) {
  const c = homeCopy[lang];
  return (
    <div className="mt-5 space-y-6">
      <p className="text-xl leading-snug text-ink">{c.intro}</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {([
          [c.bornL, c.bornV, "bg-white"],
          [c.grewL, c.grewV, "bg-white"],
          [c.visitL, c.visitV, "bg-white"],
          [c.actorL, "Thalapathy Vijay", "bg-[#f6c94a]"],
        ] as const).map(([l, v, bg]) => (
          <li key={l} className={`rounded-xl border-2 border-ink p-3.5 shadow-[3px_3px_0_#1d1b16] ${bg}`}>
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-ink">{l}</p>
            <p className="mt-1 font-display text-lg font-extrabold leading-snug tracking-tight">{v}</p>
          </li>
        ))}
      </ul>
      <section aria-labelledby="home-photos">
        <h3 id="home-photos" className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-ink">{t.photos}</h3>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-6">
          {homePhotos.map((ph, i) => (
            <li key={ph.n} className={ph.wide ? "col-span-2 sm:col-span-6" : "col-span-1 sm:col-span-2"}>
              <button
                type="button"
                onClick={() => onPhoto(i)}
                aria-label={ph.alt}
                className="block w-full overflow-hidden rounded-lg border-2 border-ink bg-white shadow-[2px_2px_0_#1d1b16] transition-transform hover:-translate-y-0.5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/home/photo-${ph.n}-thumb.jpg`}
                  alt={ph.alt}
                  width={640}
                  height={ph.wide ? 360 : 480}
                  loading="lazy"
                  decoding="async"
                  className={`block w-full object-cover ${ph.wide ? "aspect-[16/9]" : "aspect-[4/3]"}`}
                  style={{ objectPosition: ph.pos ?? "50% 50%" }}
                />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const proCopy: Record<LangCode, { intro: string; expH: string; researchTag: string; papersH: string; viewPaper: string; allPapers: string }> = {
  en: { intro: "This is the work side of things: what I've been up to professionally over the last few months, plus the research papers I've written.", expH: "Experience", researchTag: "Research", papersH: "Research papers", viewPaper: "View paper", allPapers: "All papers on Google Scholar" },
  es: { intro: "Este es el lado profesional: en lo que he estado trabajando en los últimos meses, y los artículos de investigación que he escrito.", expH: "Experiencia", researchTag: "Investigación", papersH: "Artículos de investigación", viewPaper: "Ver artículo", allPapers: "Todos los artículos en Google Scholar" },
  fr: { intro: "Voici le côté professionnel : ce que j'ai fait ces derniers mois, et les articles de recherche que j'ai écrits.", expH: "Expérience", researchTag: "Recherche", papersH: "Articles de recherche", viewPaper: "Voir l'article", allPapers: "Tous les articles sur Google Scholar" },
  de: { intro: "Das ist die berufliche Seite: woran ich in den letzten Monaten gearbeitet habe, plus die Forschungsarbeiten, die ich geschrieben habe.", expH: "Erfahrung", researchTag: "Forschung", papersH: "Forschungsarbeiten", viewPaper: "Arbeit ansehen", allPapers: "Alle Arbeiten auf Google Scholar" },
  pt: { intro: "Este é o lado profissional: no que tenho trabalhado nos últimos meses, mais os artigos de pesquisa que escrevi.", expH: "Experiência", researchTag: "Pesquisa", papersH: "Artigos de pesquisa", viewPaper: "Ver artigo", allPapers: "Todos os artigos no Google Scholar" },
  hi: { intro: "यह मेरा प्रोफेशनल पक्ष है: पिछले कुछ महीनों में मैं क्या करता रहा, और मेरे लिखे रिसर्च पेपर।", expH: "अनुभव", researchTag: "रिसर्च", papersH: "रिसर्च पेपर", viewPaper: "पेपर देखें", allPapers: "Google Scholar पर सभी पेपर" },
  ta: { intro: "இது என் தொழில்முறை பக்கம்: கடந்த சில மாதங்களில் நான் செய்த வேலைகள், நான் எழுதிய ஆராய்ச்சி கட்டுரைகள்.", expH: "அனுபவம்", researchTag: "ஆராய்ச்சி", papersH: "ஆராய்ச்சி கட்டுரைகள்", viewPaper: "கட்டுரையைப் பார்", allPapers: "Google Scholar இல் அனைத்து கட்டுரைகள்" },
  zh: { intro: "这是我的职业一面：过去几个月我在做的事，以及我写的研究论文。", expH: "经历", researchTag: "研究", papersH: "研究论文", viewPaper: "查看论文", allPapers: "Google Scholar 上的全部论文" },
  ja: { intro: "ここは仕事の側面です。ここ数か月で取り組んできたことと、書いた研究論文をまとめています。", expH: "経験", researchTag: "研究", papersH: "研究論文", viewPaper: "論文を見る", allPapers: "Google Scholar のすべての論文" },
  ko: { intro: "여기는 일과 관련된 이야기입니다. 지난 몇 달 동안 해 온 일과 제가 쓴 연구 논문을 모았어요.", expH: "경력", researchTag: "연구", papersH: "연구 논문", viewPaper: "논문 보기", allPapers: "Google Scholar의 모든 논문" },
};

const proExtra: Record<LangCode, { present: string; remote: string; desc: string[] }> = {
  en: { present: "Present", remote: "Remote", desc: ["Developing AI-powered software, including medical imaging tools and computer vision applications.", "Researching AI applications in medical imaging, with a focus on CT analysis and improving medical image segmentation.", "Sourcing and evaluating private companies for potential acquisitions, conducting industry research, and developing investment theses.", "Working on satellite imagery and synthetic aperture radar (SAR) analysis, with a focus on detecting changes across satellite images.", "Representing students at Central Piedmont Community College as the Central Campus Senator, advocating for student interests and organizing campus events and initiatives.", "Preparing orders, assisting customers, and managing daily restaurant operations in a fast-paced environment."] },
  es: { present: "Actualidad", remote: "Remoto", desc: ["Desarrollo de software con IA, incluidas herramientas de imagen médica y aplicaciones de visión por computadora.", "Investigación de aplicaciones de IA en imagen médica, centrada en el análisis de TC y en mejorar la segmentación de imágenes médicas.", "Búsqueda y evaluación de empresas privadas para posibles adquisiciones, investigación sectorial y desarrollo de tesis de inversión.", "Trabajo con imágenes satelitales y análisis de radar de apertura sintética (SAR), centrado en detectar cambios entre imágenes satelitales.", "Represento a los estudiantes de Central Piedmont Community College como senador del Campus Central, defendiendo sus intereses y organizando eventos e iniciativas.", "Preparar pedidos, atender a los clientes y gestionar las operaciones diarias del restaurante en un entorno acelerado."] },
  fr: { present: "Aujourd'hui", remote: "À distance", desc: ["Développement de logiciels basés sur l'IA, dont des outils d'imagerie médicale et des applications de vision par ordinateur.", "Recherche sur les applications de l'IA en imagerie médicale, axée sur l'analyse de scanners et l'amélioration de la segmentation d'images médicales.", "Recherche et évaluation d'entreprises privées pour des acquisitions potentielles, études sectorielles et élaboration de thèses d'investissement.", "Travail sur l'imagerie satellite et l'analyse radar à synthèse d'ouverture (SAR), axé sur la détection de changements entre images satellites.", "Je représente les étudiants de Central Piedmont Community College en tant que sénateur du campus central, en défendant leurs intérêts et en organisant des événements et des initiatives.", "Préparation des commandes, accueil des clients et gestion des opérations quotidiennes du restaurant dans un environnement rapide."] },
  de: { present: "Heute", remote: "Remote", desc: ["Entwicklung KI-gestützter Software, darunter Tools für die medizinische Bildgebung und Computer-Vision-Anwendungen.", "Forschung zu KI-Anwendungen in der medizinischen Bildgebung, mit Fokus auf CT-Analyse und bessere Segmentierung medizinischer Bilder.", "Suche und Bewertung privater Unternehmen für mögliche Übernahmen, Branchenrecherche und Entwicklung von Investmentthesen.", "Arbeit mit Satellitenbildern und Synthetic-Aperture-Radar-Analyse (SAR), mit Fokus auf das Erkennen von Veränderungen zwischen Satellitenbildern.", "Ich vertrete die Studierenden des Central Piedmont Community College als Senator des Central Campus, setze mich für ihre Interessen ein und organisiere Events und Initiativen.", "Bestellungen zubereiten, Kunden bedienen und den täglichen Restaurantbetrieb in einem schnellen Umfeld organisieren."] },
  pt: { present: "Atual", remote: "Remoto", desc: ["Desenvolvimento de software com IA, incluindo ferramentas de imagens médicas e aplicações de visão computacional.", "Pesquisa sobre aplicações de IA em imagens médicas, com foco em análise de TC e na melhoria da segmentação de imagens médicas.", "Prospecção e avaliação de empresas privadas para possíveis aquisições, pesquisa setorial e desenvolvimento de teses de investimento.", "Trabalho com imagens de satélite e análise de radar de abertura sintética (SAR), com foco em detectar mudanças entre imagens de satélite.", "Represento os alunos do Central Piedmont Community College como senador do Campus Central, defendendo seus interesses e organizando eventos e iniciativas.", "Preparar pedidos, atender clientes e gerenciar as operações diárias do restaurante em um ambiente acelerado."] },
  hi: { present: "वर्तमान", remote: "रिमोट", desc: ["AI-आधारित सॉफ़्टवेयर बनाना, जिसमें मेडिकल इमेजिंग टूल और कंप्यूटर विज़न एप्लिकेशन शामिल हैं।", "मेडिकल इमेजिंग में AI के उपयोग पर रिसर्च, खासकर CT विश्लेषण और मेडिकल इमेज सेगमेंटेशन सुधारने पर।", "संभावित अधिग्रहण के लिए निजी कंपनियों की खोज और मूल्यांकन, इंडस्ट्री रिसर्च और निवेश थीसिस तैयार करना।", "सैटेलाइट इमेजरी और सिंथेटिक एपर्चर रडार (SAR) विश्लेषण पर काम, खासकर सैटेलाइट इमेज में बदलाव पहचानने पर।", "सेंट्रल पीडमोंट कम्युनिटी कॉलेज के छात्रों का सेंट्रल कैंपस सीनेटर के रूप में प्रतिनिधित्व, उनके हितों की पैरवी और कैंपस इवेंट व पहलों का आयोजन।", "ऑर्डर तैयार करना, ग्राहकों की मदद करना और तेज़ रफ़्तार माहौल में रेस्टोरेंट का रोज़ का संचालन संभालना।"] },
  ta: { present: "தற்போது", remote: "தொலைவழி", desc: ["மருத்துவ இமேஜிங் கருவிகள் மற்றும் கணினி பார்வை செயலிகள் உட்பட AI அடிப்படையிலான மென்பொருள் உருவாக்கம்.", "மருத்துவ இமேஜிங்கில் AI பயன்பாடுகள் பற்றிய ஆராய்ச்சி, குறிப்பாக CT பகுப்பாய்வு மற்றும் மருத்துவ படப் பிரிவாக்கத்தை மேம்படுத்துவதில்.", "சாத்தியமான கையகப்படுத்தலுக்கு தனியார் நிறுவனங்களைத் தேடி மதிப்பிடுதல், துறை ஆராய்ச்சி மற்றும் முதலீட்டு கருத்துக்களை உருவாக்குதல்.", "செயற்கைக்கோள் படங்கள் மற்றும் சிந்தெடிக் அபெர்ச்சர் ரேடார் (SAR) பகுப்பாய்வில் பணி, குறிப்பாக படங்களில் ஏற்படும் மாற்றங்களைக் கண்டறிவதில்.", "சென்ட்ரல் பீட்மாண்ட் கம்யூனிட்டி கல்லூரி மாணவர்களை சென்ட்ரல் கேம்பஸ் செனட்டராக பிரதிநிதித்துவப்படுத்தி, அவர்களின் நலன்களுக்காக குரல் கொடுத்து, நிகழ்வுகளையும் முயற்சிகளையும் ஒருங்கிணைத்தல்.", "ஆர்டர்களைத் தயாரித்தல், வாடிக்கையாளர்களுக்கு உதவுதல், வேகமான சூழலில் உணவகத்தின் தினசரி செயல்பாடுகளை நிர்வகித்தல்."] },
  zh: { present: "至今", remote: "远程", desc: ["开发 AI 驱动的软件，包括医学影像工具和计算机视觉应用。", "研究 AI 在医学影像中的应用，重点是 CT 分析和改进医学图像分割。", "为潜在收购寻找并评估私营公司，开展行业研究，形成投资论点。", "从事卫星影像和合成孔径雷达（SAR）分析，重点是检测卫星图像间的变化。", "作为中央校区参议员，代表中央皮埃蒙特社区学院的学生，维护学生利益，并组织校园活动和倡议。", "在快节奏环境中准备订单、接待顾客并管理餐厅日常运营。"] },
  ja: { present: "現在", remote: "リモート", desc: ["医用画像ツールやコンピュータビジョンアプリケーションを含む、AI搭載ソフトウェアの開発。", "医用画像におけるAIの応用を研究し、特にCT解析と医用画像セグメンテーションの改善に取り組んでいます。", "買収候補となる非公開企業の発掘と評価、業界調査、投資仮説の構築。", "衛星画像と合成開口レーダー（SAR）の解析に取り組み、特に衛星画像間の変化検出に注力しています。", "セントラル・ピードモント・コミュニティ・カレッジの学生を、セントラルキャンパスの上院議員として代表し、学生の利益を訴え、キャンパスイベントや取り組みを企画しています。", "忙しい環境で、注文の調理、接客、店舗の日々の運営を担当しています。"] },
  ko: { present: "현재", remote: "원격", desc: ["의료 영상 도구와 컴퓨터 비전 애플리케이션을 포함한 AI 기반 소프트웨어를 개발합니다.", "의료 영상에서의 AI 활용을 연구하며, 특히 CT 분석과 의료 영상 분할 개선에 집중합니다.", "인수 후보가 될 비상장 기업을 발굴·평가하고, 산업 리서치를 수행하며, 투자 논리를 구성합니다.", "위성 영상과 합성개구레이더(SAR) 분석을 하며, 특히 위성 영상 간의 변화 탐지에 집중합니다.", "센트럴 캠퍼스 상원의원으로서 센트럴 피드먼트 커뮤니티 칼리지 학생들을 대표하고, 학생들의 이익을 대변하며, 캠퍼스 행사와 활동을 기획합니다.", "바쁜 환경에서 주문을 준비하고, 고객을 응대하고, 매장의 일일 운영을 관리합니다."] },
};

const logos = {
  greenridge: { src: "/logos/greenridge.png", tile: true },
  sga: { src: "/logos/cpcc.png", tile: false },
  jhu: { src: "/logos/jhu_icon.svg", tile: false },
  seaflux: { src: "/logos/seaflux.png", tile: true },
  ncstate: { src: "/logos/ncstate_icon.svg", tile: false },
  subway: { src: "/logos/subway.png", tile: false },
};
type LogoKey = keyof typeof logos;

const proExperience: { org: string; role: string; year: number; month: number; present?: boolean; remote?: boolean; logo: LogoKey }[] = [
  { org: "SeaFlux Technologies", role: "Software Engineer", year: 2026, month: 7, present: true, remote: true, logo: "seaflux" },
  { org: "The Johns Hopkins University", role: "Undergraduate Researcher", year: 2026, month: 7, present: true, remote: true, logo: "jhu" },
  { org: "Greenridge Capital Partners", role: "Investment Analyst Intern", year: 2026, month: 8, present: true, remote: true, logo: "greenridge" },
  { org: "North Carolina State University", role: "Research Assistant", year: 2026, month: 5, present: true, logo: "ncstate" },
  { org: "Central Piedmont Community College", role: "SGA Central Campus Senator", year: 2026, month: 8, present: true, logo: "sga" },
  { org: "Subway", role: "Sandwich Artist", year: 2025, month: 2, present: true, logo: "subway" },
];

const proPapers = [
  {
    title: "Decision-Focused Observation Scheduling for Satellite Conjunction Assessment",
    authors: "B. Murugesan",
    venue: "SSRN 7297478 · 2026",
    href: "https://scholar.google.com/citations?view_op=view_citation&hl=en&user=VaCoVzYAAAAJ&citation_for_view=VaCoVzYAAAAJ:u-x6o8ySG0sC",
  },
  {
    title: "The Taxpayer Seat: Nonresident Enrollment Caps, Public Access, and the Fiscal Tradeoff at State Flagship Universities",
    authors: "B. Murugesan, S. Samavedam",
    venue: "2026",
    href: "https://scholar.google.com/citations?view_op=view_citation&hl=en&user=VaCoVzYAAAAJ&citation_for_view=VaCoVzYAAAAJ:u5HHmVD_uO8C",
  },
];

const resumeCopy: Record<LangCode, { title: string; body: string; open: string; download: string }> = {
  en: { title: "Resume", body: "My latest resume. Tap to read it right here.", open: "View resume", download: "Download PDF" },
  es: { title: "Currículum", body: "Mi currículum más reciente, en PDF.", open: "Abrir currículum", download: "Descargar PDF" },
  fr: { title: "CV", body: "Mon CV le plus récent, en PDF.", open: "Ouvrir le CV", download: "Télécharger le PDF" },
  de: { title: "Lebenslauf", body: "Mein aktueller Lebenslauf als PDF.", open: "Lebenslauf öffnen", download: "PDF herunterladen" },
  pt: { title: "Currículo", body: "Meu currículo mais recente, em PDF.", open: "Abrir currículo", download: "Baixar PDF" },
  hi: { title: "रिज़्यूमे", body: "मेरा नवीनतम रिज़्यूमे, PDF में।", open: "रिज़्यूमे खोलें", download: "PDF डाउनलोड करें" },
  ta: { title: "சுயவிவரம் (Resume)", body: "என் சமீபத்திய சுயவிவரம், PDF வடிவில்.", open: "சுயவிவரத்தைத் திற", download: "PDF பதிவிறக்கு" },
  zh: { title: "简历", body: "我的最新简历（PDF）。", open: "打开简历", download: "下载 PDF" },
  ja: { title: "履歴書", body: "最新の履歴書（PDF）です。", open: "履歴書を開く", download: "PDFをダウンロード" },
  ko: { title: "이력서", body: "최신 이력서(PDF)입니다.", open: "이력서 열기", download: "PDF 다운로드" },
};

function ProPanel({ lang, onResume }: { lang: LangCode; onResume: () => void }) {
  const c = proCopy[lang];
  const x = proExtra[lang];
  const rc = resumeCopy[lang];
  const h = "font-display text-sm font-extrabold uppercase tracking-[0.14em] text-ink";
  return (
    <div className="mt-5 space-y-7">
      <p className="text-xl leading-snug text-ink">{c.intro}</p>

      <button
        type="button"
        onClick={onResume}
        className="flex w-full items-center gap-4 text-left rounded-xl border-2 border-ink bg-[#f6c94a] p-3.5 shadow-[3px_3px_0_#1d1b16] transition-transform hover:-translate-y-0.5"
      >
        <svg viewBox="0 0 32 40" className="h-12 w-10 shrink-0" aria-hidden="true">
          <path d="M3 2 H21 L29 10 V38 H3 Z" fill="#fff" stroke="#1d1b16" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M21 2 V10 H29" fill="none" stroke="#1d1b16" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M8 18 H24 M8 23 H24 M8 28 H18" stroke="#1d1b16" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span className="min-w-0">
          <span className="block font-display text-lg font-extrabold leading-snug tracking-tight">{rc.title}</span>
          <span className="block text-lg leading-snug text-ink">{rc.body}</span>
          <span className="mt-1 inline-block rounded-lg border-2 border-ink bg-white px-2.5 py-0.5 text-base font-bold">{rc.open} ↗</span>
        </span>
      </button>

      <section aria-labelledby="pro-exp">
        <h3 id="pro-exp" className={h}>{c.expH}</h3>
        <ol className="relative mt-3 ml-1.5">
          {proExperience.map((e, i) => {
            const when = new Date(e.year, e.month, 1).toLocaleDateString(lang, { month: "short", year: "numeric" });
            const first = i === 0;
            const last = i === proExperience.length - 1;
            const lg = logos[e.logo];
            return (
              <li key={e.role} className="relative py-2.5 pl-8">
                <span
                  className="absolute left-0 w-[3px] -translate-x-1/2 bg-ink"
                  style={{ top: first ? "50%" : 0, bottom: last ? "50%" : 0 }}
                  aria-hidden="true"
                />
                <span className="absolute left-0 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-ink bg-[#f6c94a]" aria-hidden="true" />
                <div className={`flex gap-3 rounded-xl border-2 border-ink ${tints[(i + 2) % tints.length]} p-3.5 shadow-[3px_3px_0_#1d1b16]`}>
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-ink bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={lg.src} alt={e.org} width={64} height={64} loading="lazy" decoding="async" className={lg.tile ? "h-full w-full object-cover" : "h-full w-full object-contain p-1.5"} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-lg font-extrabold leading-snug tracking-tight">{e.role}</p>
                    <p className="text-lg leading-snug text-ink">{e.org}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-base text-ink-soft">
                      <span className="rounded bg-ink px-1.5 text-white">{when}{e.present ? ` – ${x.present}` : ""}</span>
                      {e.remote && <span>{x.remote}</span>}
                    </p>
                    <p className="mt-1.5 text-lg leading-snug text-ink">{x.desc[i]}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="pro-papers">
        <h3 id="pro-papers" className={h}>{c.papersH}</h3>
        <ul className="mt-3 grid gap-3">
          {proPapers.map((pp) => (
            <li key={pp.title}>
              <a
                href={pp.href}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-xl border-2 border-ink bg-[#f6c94a] p-3.5 shadow-[3px_3px_0_#1d1b16] transition-transform hover:-translate-y-0.5"
              >
                <span className="block font-display text-lg font-extrabold leading-snug tracking-tight">{pp.title}</span>
                <span className="mt-1 block text-lg leading-snug text-ink">{pp.authors} · {pp.venue}</span>
                <span className="mt-2 inline-block rounded-lg border-2 border-ink bg-white px-2.5 py-0.5 text-base font-bold">{c.viewPaper} ↗</span>
              </a>
            </li>
          ))}
        </ul>
        <a
          href={about.scholar}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block text-lg font-bold text-ink underline underline-offset-4"
        >
          {c.allPapers} ↗
        </a>
      </section>
    </div>
  );
}

function Tape({ className = "" }: { className?: string }) {
  return <span className={`absolute bg-[#d9453a]/90 ${className}`} aria-hidden="true" />;
}

/** On-screen thumbstick for touch screens. Writes a direction (-1..1) into `joy`. */
function Joystick({ joy, onStart, label }: { joy: { current: { x: number; y: number } }; onStart: () => void; label: string }) {
  const knob = useRef<HTMLDivElement>(null);
  const down = useRef<number | null>(null);
  function set(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const R = r.width * 0.36;
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
    joy.current = d / R < 0.22 ? { x: 0, y: 0 } : { x: dx / R, y: dy / R };
  }
  function end() {
    down.current = null;
    joy.current = { x: 0, y: 0 };
    if (knob.current) knob.current.style.transform = "translate(0px, 0px)";
  }
  // a finger that slides off, a gesture the browser takes over, or a lost pointer-up must never leave the stick pushed
  useEffect(() => {
    const stop = () => { if (down.current !== null) end(); };
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
      joy.current = { x: 0, y: 0 };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      role="presentation"
      aria-label={label}
      onPointerDown={(e) => {
        e.stopPropagation();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
        if (down.current !== null) return;
        down.current = e.pointerId;
        onStart();
        set(e);
      }}
      onPointerMove={(e) => { if (down.current === e.pointerId) set(e); }}
      onPointerUp={(e) => { if (down.current === e.pointerId) end(); }}
      onPointerCancel={(e) => { if (down.current === e.pointerId) end(); }}
      onLostPointerCapture={(e) => { if (down.current === e.pointerId) end(); }}
      className="relative h-[116px] w-[116px] touch-none select-none rounded-full border-[3px] border-ink bg-white/80 shadow-[3px_3px_0_#1d1b16] short:h-[96px] short:w-[96px]"
    >
      <svg viewBox="0 0 116 116" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <g fill="none" stroke="#1d1b16" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity=".45">
          <path d="M58 12 L52 20 M58 12 L64 20" />
          <path d="M58 104 L52 96 M58 104 L64 96" />
          <path d="M12 58 L20 52 M12 58 L20 64" />
          <path d="M104 58 L96 52 M104 58 L96 64" />
        </g>
      </svg>
      <div
        ref={knob}
        className="pointer-events-none absolute left-1/2 top-1/2 -ml-[25px] -mt-[25px] h-[50px] w-[50px] short:-ml-[21px] short:-mt-[21px] short:h-[42px] short:w-[42px] rounded-full border-[3px] border-ink bg-[#f6c94a] shadow-[2px_2px_0_#1d1b16]"
      />
    </div>
  );
}

export default function World() {
  const areaRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const keys = useRef(new Set<string>());
  const pos = useRef({ ...START });
  const cam = useRef({ x: 0, y: 0 });
  const zoom = useRef(1);
  const zoomTarget = useRef(1);
  const target = useRef<{ x: number; y: number } | null>(null);
  const mouse = useRef<{ x: number; y: number } | null>(null);
  const followRef = useRef(false);
  const lockRef = useRef(false);
  const facing = useRef(1);
  const openRef = useRef<SpotId | null>(null);
  const activeRef = useRef<SpotId | null>(null);
  const miniDotRef = useRef<SVGCircleElement>(null);
  const miniViewRef = useRef<SVGRectElement>(null);
  const routeRef = useRef<SpotId | null>(null);
  const routeLineRef = useRef<SVGLineElement>(null);
  const routeArrowRef = useRef<HTMLSpanElement>(null);
  const routeDistRef = useRef<HTMLSpanElement>(null);
  const snapCam = useRef(false);
  const lastActive = useRef(0);
  const viewRef = useRef("front");
  const busyRef = useRef(false);
  const photoRef = useRef<number | null>(null);
  const resumeRef = useRef(false);
  const holeKey = useRef(0);
  const wakeUntil = useRef(0);
  const joy = useRef({ x: 0, y: 0 });

  const [active, setActive] = useState<SpotId | null>(null);
  const [open, setOpen] = useState<SpotId | null>(null);
  const [route, setRoute] = useState<SpotId | null>(null);
  const [holes, setHoles] = useState<{ key: number; x: number; y: number; closing: boolean; dest: boolean }[]>([]);
  const [follow, setFollow] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [photoIdx, setPhotoIdx] = useState<number | null>(null);
  const [gal, setGal] = useState<"deca" | "home">("deca");
  const [resumeOpen, setResumeOpen] = useState(false);
  const galRef = useRef<"deca" | "home">("deca");
  const pics = gal === "deca" ? decaPhotos : homePhotos;
  const [lang, setLang] = useState<LangCode>("en"); // always starts in English
  const [isFull, setIsFull] = useState(false);
  const [youAt, setYouAt] = useState(START);
  const [started, setStarted] = useState(false);
  const [touch, setTouch] = useState(false); // phones and tablets: no keyboard, no hover
  const navRef = useRef<HTMLElement>(null);
  const touchRef = useRef(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [navEdge, setNavEdge] = useState({ l: false, r: false });
  const [moved, setMoved] = useState(false);
  const [hintOpen, setHintOpen] = useState(false); // the controls note: shows on start, fades after ~15s, "?" brings it back
  useEffect(() => {
    if (started) setHintOpen(true);
  }, [started]);
  useEffect(() => {
    if (!hintOpen) return;
    const id = window.setTimeout(() => setHintOpen(false), 15000);
    return () => window.clearTimeout(id);
  }, [hintOpen]);

  const t = dict[lang];
  const socials = (
    [
      { name: "LinkedIn", href: about.linkedin },
      { name: "GitHub", href: about.github },
      { name: "Google Scholar", href: about.scholar },
    ] as const
  )
    .filter((l) => l.href)
    .map((l) => ({ ...l, icon: socialIcons[l.name] }));
  const aboutBody = (
    <>
  <div className="mt-5 space-y-4">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/about-brijesh.jpg" alt={aboutCopy[lang].alt} width={900} height={1600} decoding="async" className="mx-auto block aspect-[3/4] w-full max-w-xs rounded-xl border-2 border-ink object-cover object-top shadow-[3px_3px_0_#1d1b16]" />
    {([["interests", "interestsBody"], ["hobbies", "hobbiesBody"], ["treat", "treatBody"]] as const).map(([h, b]) => (
      <section key={h}>
        <h3 className="font-display text-xl font-extrabold">{aboutCopy[lang][h]}</h3>
        <p className="mt-1 text-xl leading-snug text-ink-soft">{aboutCopy[lang][b]}</p>
      </section>
    ))}
  </div>
  <div className="mt-6 flex flex-wrap gap-2.5 sm:hidden">
    {socials.map((l) => (
      <a
        key={l.name}
        href={l.href}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex h-11 items-center gap-2 rounded-lg border-2 border-ink px-3 text-lg font-bold ${l.name === "LinkedIn" ? "bg-[#0A66C2] text-white" : "bg-white text-ink"}`}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">{l.icon}</svg>
        {l.name === "LinkedIn" ? t.linkedin : l.name}
      </a>
    ))}
  </div>
    </>
  );
  const placeName = (n: number) => (n === 4 ? "DECA" : n === 2 ? t.about : n === 3 ? "India" : n === 1 ? "Work" : `${t.place} ${n}`);

  useEffect(() => {
    photoRef.current = photoIdx;
  }, [photoIdx]);

  useEffect(() => {
    galRef.current = gal;
  }, [gal]);

  useEffect(() => {
    resumeRef.current = resumeOpen;
  }, [resumeOpen]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Top-bar chips: fade the edges that have more chips behind them, and keep the chosen place's chip in view.
  const measureNav = useCallback(() => {
    const n = navRef.current;
    if (!n) return;
    const l = n.scrollLeft > 4;
    const r = n.scrollLeft + n.clientWidth < n.scrollWidth - 4;
    setNavEdge((e) => (e.l === l && e.r === r ? e : { l, r }));
  }, []);
  useEffect(() => {
    measureNav();
    window.addEventListener("resize", measureNav);
    return () => window.removeEventListener("resize", measureNav);
  }, [measureNav, touch, lang]);
  useEffect(() => {
    const n = navRef.current;
    const el = n?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!n || !el) return;
    const d = el.getBoundingClientRect().left - n.getBoundingClientRect().left;
    n.scrollTo({ left: n.scrollLeft + d - (n.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [route]);

  // Zoom is limited to "the whole world fits" at the low end and 1.4x at the high end.
  const clampZoom = useCallback((z: number) => {
    const a = areaRef.current;
    const fit = a ? Math.max(0.2, Math.min(a.clientWidth / WORLD_W, a.clientHeight / WORLD_H)) : 0.4;
    return Math.min(1.4, Math.max(fit, z));
  }, []);

  // Mouse wheel and trackpad pinch zoom the map (ctrl+wheel is how browsers report a trackpad pinch).
  useEffect(() => {
    const a = areaRef.current;
    if (!a) return;
    const onWheel = (e: WheelEvent) => {
      if (lockRef.current) return;
      if ((e.target as HTMLElement).closest('[role="dialog"],[role="listbox"]')) return; // panels scroll normally
      e.preventDefault();
      zoomTarget.current = clampZoom(zoomTarget.current * Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)));
    };
    const noPageZoom = (e: Event) => e.preventDefault(); // Safari's own pinch-zoom of the whole page
    a.addEventListener("wheel", onWheel, { passive: false });
    a.addEventListener("gesturestart", noPageZoom);
    a.addEventListener("gesturechange", noPageZoom);
    return () => {
      a.removeEventListener("wheel", onWheel);
      a.removeEventListener("gesturestart", noPageZoom);
      a.removeEventListener("gesturechange", noPageZoom);
    };
  }, [clampZoom]);

  // The page is a fixed stage: if anything (a focus() call, a browser quirk) ever scrolls the document, snap it back.
  useEffect(() => {
    const back = () => { if (window.scrollX || window.scrollY) window.scrollTo(0, 0); };
    window.addEventListener("scroll", back, { passive: true });
    return () => window.removeEventListener("scroll", back);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const f = () => { touchRef.current = mq.matches; setTouch(mq.matches); };
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);

  useEffect(() => {
    lockRef.current = !started || !!open || mapOpen;
    if (lockRef.current) { keys.current.clear(); joy.current = { x: 0, y: 0 }; }
  }, [started, open, mapOpen]);

  useEffect(() => {
    const onFs = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const openSpot = useCallback((id: SpotId | null) => {
    openRef.current = id;
    if (id) keys.current.clear();
    setOpen(id);
  }, []);

  const showRoute = useCallback((id: SpotId | null) => {
    routeRef.current = id;
    setRoute(id);
  }, []);

  const teleport = useCallback((id: SpotId) => {
    const sp = spots.find((q) => q.id === id);
    const walker = walkerRef.current;
    if (!sp || !walker || busyRef.current) return;
    busyRef.current = true;
    keys.current.clear();
    target.current = null;
    routeRef.current = null;
    setRoute(null);
    setMapOpen(false);
    lastActive.current = performance.now();

    const from = { ...pos.current };
    const dest = { x: sp.x, y: sp.y + 74 };
    const a = ++holeKey.current;
    const b = ++holeKey.current;
    const later = (ms: number, fn: () => void) => window.setTimeout(fn, ms);

    // 1. a hole opens under his feet, he crouches, hops and drops in
    setHoles((h) => [...h, { key: a, x: from.x, y: from.y - 2, closing: false, dest: false }]);
    later(240, () => { walker.dataset.tele = "down"; });
    // 2. he is underground: the camera travels to the destination
    later(1100, () => {
      walker.dataset.tele = "hidden";
      setHoles((h) => h.map((x) => (x.key === a ? { ...x, closing: true } : x)));
      pos.current = { ...dest };
    });
    // 3. a second hole opens there and he launches out, lands and brushes off
    later(1550, () => {
      setHoles((h) => [...h, { key: b, x: dest.x, y: dest.y - 2, closing: false, dest: true }]);
    });
    later(1800, () => { walker.dataset.tele = "up"; });
    // 4. the hole closes behind him and he can move again
    later(2900, () => {
      delete walker.dataset.tele;
      setHoles((h) => h.map((x) => (x.key === b ? { ...x, closing: true } : x)));
      busyRef.current = false;
      lastActive.current = performance.now();
    });
    later(3450, () => setHoles((h) => h.filter((x) => x.key !== a && x.key !== b)));
  }, []);

  const zoomBy = useCallback((f: number) => {
    zoomTarget.current = clampZoom(zoomTarget.current * f);
  }, [clampZoom]);

  const home = useCallback(() => {
    zoomTarget.current = 1;
    pos.current = { ...START };
    target.current = null;
    snapCam.current = true;
  }, []);

  const toggleFollow = useCallback(() => {
    followRef.current = !followRef.current;
    if (!followRef.current) target.current = null;
    setFollow(followRef.current);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);

  const closeAll = useCallback(() => {
    openSpot(null);
    setPhotoIdx(null);
    setResumeOpen(false);
    setMapOpen(false);
    setLangOpen(false);
    routeRef.current = null;
    setRoute(null);
  }, [openSpot]);

  // Back button / back swipe: every open layer (panel, map, resume, photo) owns one history entry, so Back on a
  // phone closes the top-most layer instead of leaving the site. Closing by hand pops the entries again.
  const layers = (open ? 1 : 0) + (mapOpen ? 1 : 0) + (resumeOpen ? 1 : 0) + (photoIdx !== null ? 1 : 0);
  const pushed = useRef(0);
  const skipPops = useRef(0);
  const mapRef = useRef(false);
  useEffect(() => {
    mapRef.current = mapOpen;
  }, [mapOpen]);
  useEffect(() => {
    if (layers > pushed.current) {
      for (let i = pushed.current; i < layers; i++) window.history.pushState({ layer: i + 1 }, "");
      pushed.current = layers;
    } else if (layers < pushed.current) {
      const n = pushed.current - layers;
      pushed.current = layers;
      skipPops.current += 1; // the popstate caused by this very call is ours, not the user's
      window.history.go(-n);
    }
  }, [layers]);
  useEffect(() => {
    const onPop = () => {
      if (skipPops.current > 0) { skipPops.current -= 1; return; }
      if (pushed.current === 0) return; // nothing of ours is open: let the browser go back normally
      pushed.current -= 1;
      if (photoRef.current !== null) setPhotoIdx(null);
      else if (resumeRef.current) setResumeOpen(false);
      else if (mapRef.current) setMapOpen(false);
      else openSpot(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [openSpot]);

  useEffect(() => {
    const area = areaRef.current;
    const world = worldRef.current;
    const walker = walkerRef.current;
    if (!area || !world || !walker) return;

    const dirKeys: Record<string, [number, number]> = {
      w: [0, -1], arrowup: [0, -1],
      s: [0, 1], arrowdown: [0, 1],
      a: [-1, 0], arrowleft: [-1, 0],
      d: [1, 0], arrowright: [1, 0],
    };

    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) { keys.current.clear(); return; } // the OS can swallow the key-up behind a shortcut
      const k = e.key.toLowerCase();
      if (resumeRef.current) {
        if (k === "escape") setResumeOpen(false);
        return;
      }
      if (photoRef.current !== null) {
        if (k === "escape") { setPhotoIdx(null); return; }
        if (k === "arrowright") { setPhotoIdx((i) => (i === null ? i : (i + 1) % (galRef.current === "deca" ? decaPhotos : homePhotos).length)); return; }
        if (k === "arrowleft") { setPhotoIdx((i) => (i === null ? i : (i + (galRef.current === "deca" ? decaPhotos : homePhotos).length - 1) % (galRef.current === "deca" ? decaPhotos : homePhotos).length)); return; }
        return;
      }
      if (k === "escape") { keys.current.clear(); closeAll(); return; }
      if (lockRef.current) return;
      if (k === "0") {
        toggleFollow();
        return;
      }
      if (k in dirKeys) {
        e.preventDefault();
        const d = dirKeys[k];
        keys.current.forEach((o) => {
          const od = dirKeys[o];
          if (od && ((d[0] !== 0 && od[0] === -d[0]) || (d[1] !== 0 && od[1] === -d[1]))) keys.current.delete(o);
        });
        keys.current.add(k);
        target.current = null;
      } else if ((k === "e" || k === "enter" || k === " ") && activeRef.current) {
        if (document.activeElement instanceof HTMLButtonElement) return;
        e.preventDefault();
        openSpot(activeRef.current);
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      const k = e.key.toLowerCase();
      // a modifier going up can hide the matching key-up of a held key, so let go of everything
      if (k === "meta" || k === "control" || k === "alt" || k === "shift" || k === "os") keys.current.clear();
      else keys.current.delete(k);
    }
    function onBlur() { keys.current.clear(); }
    function onHide() { if (document.hidden) keys.current.clear(); }
    function onMove(e: PointerEvent) {
      if (e.pointerType === "mouse") mouse.current = { x: e.clientX, y: e.clientY };
    }
    function onLeave() { mouse.current = null; if (followRef.current) target.current = null; }

    const wake = () => { lastActive.current = performance.now(); };
    lastActive.current = performance.now();
    // only real input counts as activity: a key press, or pressing a button / link / field.
    // Merely moving the mouse or scrolling does not keep the character awake.
    const onPress = (e: Event) => {
      const t = e.target as Element | null;
      if (t && t.closest && t.closest("button, a, input, select, textarea, summary, [role='button'], [data-joystick]")) wake();
    };
    window.addEventListener("keydown", wake, { passive: true });
    window.addEventListener("pointerdown", onPress, { passive: true });

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onBlur);
    window.addEventListener("contextmenu", onBlur);
    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("mouseleave", onLeave);

    let last = performance.now();
    let frame = 0;
    let lastWorldT = "";
    let lastWalkerT = "";
    // start/stop "edges" drive a lean-in and a settle squash; debounced so jittery input doesn't retrigger them
    let wasMoving = false;
    let stateSince = 0;
    let edgeUntil = 0;
    let lastMini = "";

    function camAxis(player: number, view: number, size: number, focus = 0.5) {
      if (view >= size) return (size - view) / 2;
      return Math.min(size - view, Math.max(0, player - view * focus));
    }

    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = area!.clientWidth;
      const h = area!.clientHeight;
      const p = pos.current;
      const z0 = zoom.current;
      if (keys.current.size > 0 && !document.hasFocus()) keys.current.clear();

      // activity while asleep: hop out of bed first, then move
      if (viewRef.current === "sleep" && now - lastActive.current < SLEEP_MS) wakeUntil.current = now + WAKE_MS;
      const waking = now < wakeUntil.current;

      let dx = 0;
      let dy = 0;
      if (!lockRef.current && !busyRef.current && !waking) {
        keys.current.forEach((k) => {
          const d = dirKeys[k];
          if (d) { dx += d[0]; dy += d[1]; }
        });
        if (dx === 0 && dy === 0 && (joy.current.x !== 0 || joy.current.y !== 0)) {
          dx = joy.current.x;
          dy = joy.current.y;
          target.current = null;
        }
        if (dx === 0 && dy === 0 && followRef.current && mouse.current) {
          target.current = {
            x: mouse.current.x / z0 + cam.current.x,
            y: mouse.current.y / z0 + cam.current.y,
          };
        }
        if (dx === 0 && dy === 0 && target.current) {
          const tx = target.current.x - p.x;
          const ty = target.current.y - p.y;
          const dist = Math.hypot(tx, ty);
          if (dist < (followRef.current ? 26 : 6)) { if (!followRef.current) target.current = null; }
          else { dx = tx / dist; dy = ty / dist; }
        }
      }
      const len = Math.hypot(dx, dy);
      const moving = len > 0;
      if (moving) {
        p.x += (dx / len) * SPEED * dt;
        p.y += (dy / len) * SPEED * dt;
        if (dx !== 0) facing.current = dx > 0 ? 1 : -1;
      }
      p.x = Math.min(WORLD_W - 30, Math.max(30, p.x));
      p.y = Math.min(WORLD_H - 20, Math.max(70, p.y));

      // zoom + camera
      const ease = snapCam.current ? 1 : Math.min(1, dt * 7);
      snapCam.current = false;
      zoom.current += (zoomTarget.current - zoom.current) * Math.min(1, dt * 9);
      const z = zoom.current;
      const vw = w / z;
      const vh = h / z;
      cam.current.x += (camAxis(p.x, vw, WORLD_W) - cam.current.x) * ease;
      cam.current.y += (camAxis(p.y, vh, WORLD_H, touchRef.current ? 0.56 : 0.5) - cam.current.y) * ease;

      const wt = `scale(${z}) translate3d(${-cam.current.x}px, ${-cam.current.y}px, 0)`;
      if (wt !== lastWorldT) { world!.style.transform = wt; lastWorldT = wt; }
      const pt = `translate3d(${p.x}px, ${p.y}px, 0)`;
      if (pt !== lastWalkerT) { walker!.style.transform = pt; lastWalkerT = pt; }
      if (moving || busyRef.current) lastActive.current = now;
      const idle = now - lastActive.current;
      let pose = viewRef.current;
      if (busyRef.current) pose = "front";
      else if (waking) pose = "wake";
      else if (moving) pose = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? "front" : "back") : "side";
      else if (idle > SLEEP_MS) pose = "sleep";
      else if (pose === "sleep" || pose === "wake" || idle > 2500) pose = "front";
      if (pose !== viewRef.current) {
        viewRef.current = pose;
        walker!.dataset.view = pose;
      }
      walker!.dataset.walking = moving ? "true" : "false";
      if (moving !== wasMoving) {
        const held = now - stateSince;
        wasMoving = moving;
        stateSince = now;
        if (held > 160 && !busyRef.current && pose !== "sleep" && pose !== "wake") {
          walker!.dataset.edge = moving ? "start" : "stop";
          edgeUntil = now + (moving ? 220 : 360);
        }
      }
      if (edgeUntil && (now > edgeUntil || busyRef.current)) { delete walker!.dataset.edge; edgeUntil = 0; }
      const sx = pose === "side" || pose === "sleep" || pose === "wake" ? facing.current : 1;
      (walker!.firstElementChild as HTMLElement).style.transform = `translate(-50%, -100%) scaleX(${sx})`;

      // directions line
      const rid = routeRef.current;
      const line = routeLineRef.current;
      if (rid && line) {
        const sp = spots.find((q) => q.id === rid)!;
        const ddx = sp.x - p.x;
        const ddy = sp.y - p.y;
        const dd = Math.hypot(ddx, ddy);
        if (dd < 120) {
          routeRef.current = null;
          setRoute(null);
        } else {
          line.setAttribute("x1", String(p.x));
          line.setAttribute("y1", String(p.y - 20));
          line.setAttribute("x2", String(sp.x));
          line.setAttribute("y2", String(sp.y));
          if (routeDistRef.current) routeDistRef.current.textContent = String(Math.round(dd / 40));
          if (routeArrowRef.current) {
            routeArrowRef.current.style.transform = `rotate(${(Math.atan2(ddy, ddx) * 180) / Math.PI + 90}deg)`;
          }
        }
      }

      // minimap
      const mk = `${Math.round(p.x)}|${Math.round(p.y)}|${Math.round(cam.current.x)}|${Math.round(cam.current.y)}|${Math.round(vw)}|${Math.round(vh)}`;
      if (mk !== lastMini) {
        lastMini = mk;
        const dot = miniDotRef.current;
        if (dot) { dot.setAttribute("cx", String(Math.round(p.x))); dot.setAttribute("cy", String(Math.round(p.y))); }
        const view = miniViewRef.current;
        if (view) {
          view.setAttribute("x", String(Math.round(cam.current.x)));
          view.setAttribute("y", String(Math.round(cam.current.y)));
          view.setAttribute("width", String(Math.round(Math.min(vw, WORLD_W))));
          view.setAttribute("height", String(Math.round(Math.min(vh, WORLD_H))));
        }
      }

      let near: SpotId | null = null;
      let best = 130;
      for (const s of spots) {
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < best) { best = d; near = s.id; }
      }
      if (near !== activeRef.current) {
        activeRef.current = near;
        setActive(near);
      }

      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onBlur);
      window.removeEventListener("contextmenu", onBlur);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("pointerdown", onPress);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [openSpot, closeAll, toggleFollow]);

  // Two fingers on the map pinch-zoom it. Fingers on buttons, the joystick or a panel never count.
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const spread = () => {
    const [a, b] = [...fingers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const el = e.target as HTMLElement;
    // close the language list when pressing the map, but not when pressing inside the UI
    if (!el.closest("[data-ui]")) setLangOpen(false);
    if (e.pointerType === "touch" && !lockRef.current && !el.closest("[data-ui],[role=dialog]")) {
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.current.size === 2) pinch.current = { d: Math.max(1, spread()), z: zoomTarget.current };
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const f = fingers.current.get(e.pointerId);
    if (!f) return;
    f.x = e.clientX;
    f.y = e.clientY;
    if (pinch.current && fingers.current.size >= 2) zoomTarget.current = clampZoom(pinch.current.z * (spread() / pinch.current.d));
  }

  function onPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    if (!fingers.current.delete(e.pointerId)) return;
    if (fingers.current.size < 2) pinch.current = null;
  }

  const current = open ? spots.find((s) => s.id === open) : null;
  const routeSpot = route ? spots.find((s) => s.id === route) : null;

  const barBtn = `flex h-11 items-center justify-center gap-2 rounded-lg px-3.5 text-lg ${box}`;

  const backLabel = touch ? t.back.replace(/\s*\(Esc\)/, "") : t.back; // "(Esc)" means nothing on a touch screen

  const bannerEl = routeSpot ? (
    <div
      data-ui
      data-part="banner"
      className={
        touch
          ? "pointer-events-auto relative flex w-full max-w-md items-center gap-2 bg-[#f6c94a] py-2 pl-3 pr-2 shadow-[2px_6px_14px_rgba(29,27,22,.3)] sm:w-fit"
          : "absolute inset-x-0 mx-auto top-[calc(var(--pad-t)+var(--hdr-h)+0.75rem)] z-10 flex w-max max-w-[calc(100vw-1.5rem)] items-center gap-3 bg-[#f6c94a] py-2.5 pl-3 pr-2 shadow-[2px_6px_14px_rgba(29,27,22,.3)] max-sm:mx-3 max-sm:w-auto max-sm:max-w-none max-sm:gap-2"
      }
    >
      <Tape className="-top-2 left-1/2 h-3 w-10 -translate-x-1/2 rotate-[3deg]" />
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-ink text-sm font-bold text-white" style={{ background: routeSpot.color }}>{routeSpot.n}</span>
      <span ref={routeArrowRef} className="inline-block text-xl font-bold leading-none" aria-hidden="true">↑</span>
      <div className="min-w-0 leading-tight">
        <div className="text-lg font-bold">{placeName(routeSpot.n)} · <span ref={routeDistRef} /> {t.steps}</div>
        {!touch && <div className="text-base text-ink">{t.dirHint}</div>}
      </div>
      <button
        type="button"
        onClick={() => teleport(routeSpot.id)}
        className={`rounded-lg border-2 border-ink bg-white font-bold hover:bg-ink hover:text-white ${touch ? "ml-auto h-11 px-3 text-base" : "px-3 py-1 text-sm max-sm:ml-auto max-sm:h-11 max-sm:text-base"}`}
      >
        {t.teleport}
      </button>
      <button
        type="button"
        onClick={() => showRoute(null)}
        aria-label={t.close}
        className={`flex shrink-0 items-center justify-center rounded-lg font-bold hover:bg-black/10 ${touch ? "h-11 w-11" : "h-7 w-7 max-sm:h-11 max-sm:w-11"}`}
      >
        ✕
      </button>
    </div>
  ) : null;

  const miniEl = (
    <div
      data-ui
      data-part="minimap"
      role="button"
      tabIndex={0}
      aria-label={t.minimap}
      onPointerDown={(e) => {
        e.stopPropagation();
        setYouAt({ ...pos.current });
        setMapOpen(true);
      }}
      onKeyDown={(e) => { if (e.key === "Enter") { setYouAt({ ...pos.current }); setMapOpen(true); } }}
      className={`cursor-pointer overflow-hidden rounded-xl ${touch ? "pointer-events-auto relative shrink-0" : "absolute bottom-[calc(var(--pad-b)+3rem)] left-(--pad-l) z-10"} ${box} ${still}`}
      style={touch ? { width: "clamp(96px, 34vw, 140px)", aspectRatio: `${MINI_W + 5} / ${MINI_H + 5}` } : { width: MINI_W + 5, height: MINI_H + 5 }}
    >
      <MapSvg dotRef={miniDotRef} viewRef={miniViewRef} />
    </div>
  );


  return (
    <div
      ref={areaRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      className="game-ui stage fixed inset-0 touch-none select-none bg-paper font-body"
    >
      <div
        ref={worldRef}
        className="absolute left-0 top-0 origin-top-left select-none will-change-transform"
        style={{ width: WORLD_W, height: WORLD_H }}
      >
        <Terrain />

        {route && (
          <svg width={WORLD_W} height={WORLD_H} className="pointer-events-none absolute left-0 top-0" aria-hidden="true">
            <line ref={routeLineRef} stroke="#1d1b16" strokeWidth="7" strokeLinecap="round" strokeDasharray="1 16" />
          </svg>
        )}

        {spots.map((s, i) => {
          const isActive = active === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => openSpot(s.id)}
              onDoubleClick={() => teleport(s.id)}
              aria-label={placeName(s.n)}
              className="group absolute -translate-x-1/2 text-center outline-offset-4"
              style={{ left: s.x, top: s.y - PIN_H }}
            >
              <span className="relative mx-auto block" style={{ width: 44, height: PIN_H }}>
                {isActive && (
                  <span className="ping absolute -bottom-1 left-1/2 h-5 w-10 -translate-x-1/2 rounded-[50%] border-2 border-ink/60" />
                )}
                <svg
                  viewBox="0 0 44 56"
                  className="relative h-full w-full origin-bottom drop-shadow-[0_3px_0_rgba(29,27,22,.25)] transition-transform duration-300 group-hover:scale-110"
                  style={{ transform: isActive ? "scale(1.14)" : undefined }}
                  aria-hidden="true"
                >
                  <path d="M22 54 C22 54 4 33 4 20 A18 18 0 0 1 40 20 C40 33 22 54 22 54 Z" fill={s.color} stroke="#1d1b16" strokeWidth="2.5" strokeLinejoin="round" />
                  <circle cx="22" cy="20" r="10.5" fill="#fff" stroke="#1d1b16" strokeWidth="2" />
                  <text x="22" y="25.5" textAnchor="middle" fontSize="15" fontWeight="800" fill="#1d1b16" style={{ fontFamily: "var(--font-bricolage), sans-serif" }}>{s.n}</text>
                </svg>
              </span>
              <span
                className="relative mt-1.5 inline-block whitespace-nowrap bg-[#f6c94a] px-3 py-0.5 text-base shadow-[1px_3px_6px_rgba(29,27,22,.28)]"
                style={{ transform: `rotate(${i % 2 ? 1.6 : -1.8}deg)` }}
              >
                <Tape className="-top-1.5 left-1/2 h-2.5 w-7 -translate-x-1/2 rotate-[-4deg]" />
                {placeName(s.n)}
              </span>
              <span className={`mt-1 block text-base leading-none text-ink transition-opacity ${isActive && !touch ? "opacity-100" : "opacity-0"}`}>
                {t.pressE}
              </span>
            </button>
          );
        })}

        {holes.map((h) => (
          <div
            key={h.key}
            aria-hidden="true"
            className={`hole pointer-events-none absolute ${h.closing ? "hole-close" : "hole-open"}`}
            style={{ left: h.x, top: h.y }}
          >
            <HoleArt dest={h.dest} />
          </div>
        ))}

        <div ref={walkerRef} className="walker pointer-events-none absolute left-0 top-0" data-walking="false" data-view="front">
          <div className="sprite absolute h-[100px] w-[57px]" style={{ transform: "translate(-50%,-100%)" }}>
            <Walker />
          </div>
        </div>
      </div>

      {/* top bar */}
      <header
        data-ui
        data-part="header"
        className={`absolute left-(--pad-l) right-(--pad-r) top-(--pad-t) z-10 flex h-(--hdr-h) items-center justify-between gap-3 rounded-xl px-2 sm:px-4 ${box} ${still} bg-linear-to-r from-[#ffe58a] via-[#fffdf6] to-[#a9d4ff]`}
      >
        <span className="shrink-0 truncate font-display text-lg font-extrabold tracking-tight max-sm:hidden">{hero.first} {hero.last}</span>
        <nav
          ref={navRef}
          aria-label="Places"
          onScroll={measureNav}
          className="no-scrollbar flex min-w-0 snap-x snap-proximity items-center gap-1.5 overflow-x-auto overscroll-x-contain py-1 pr-1 max-sm:w-full"
          style={{
            WebkitMaskImage: `linear-gradient(to right, ${navEdge.l ? "transparent" : "#000"} 0, #000 22px, #000 calc(100% - 22px), ${navEdge.r ? "transparent" : "#000"} 100%)`,
            maskImage: `linear-gradient(to right, ${navEdge.l ? "transparent" : "#000"} 0, #000 22px, #000 calc(100% - 22px), ${navEdge.r ? "transparent" : "#000"} 100%)`,
          }}
        >
          {spots.map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => showRoute(sp.id)}
              onDoubleClick={() => teleport(sp.id)}
              title={t.topic}
              aria-pressed={route === sp.id}
              className={`flex shrink-0 snap-start items-center gap-1.5 rounded-lg text-base transition-colors hover:bg-paper-deep ${touch ? "h-11 px-2.5" : "px-1.5 py-1 max-sm:min-h-11"} ${route === sp.id ? "bg-paper-deep" : ""}`}
            >
              <span className={`flex items-center justify-center rounded-md border-2 border-ink font-bold text-white ${touch ? "h-7 w-7 text-sm" : "h-6 w-6 text-xs"}`} style={{ background: sp.color }}>{sp.n}</span>
              {sp.n === 1 || sp.n === 2 || sp.n === 3 || sp.n === 4 ? <span>{placeName(sp.n)}</span> : null}
            </button>
          ))}
          {socials.map((l) => (
            <a
              key={l.name}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={l.name === "LinkedIn" ? t.linkedin : l.name}
              title={l.name}
              className={`group ml-1 flex shrink-0 items-center gap-1.5 rounded-lg border-2 max-sm:hidden border-ink text-base font-bold transition-colors ${touch ? "h-11 min-w-11 justify-center px-2" : "px-2 py-0.5"} ${l.name === "LinkedIn" ? "bg-[#0A66C2] text-white hover:bg-[#004182]" : "bg-white text-ink hover:bg-paper-deep"}`}
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-125" aria-hidden="true">
                {l.icon}
              </svg>
              <span className="hidden xl:inline">{l.name === "LinkedIn" ? t.linkedin : l.name}</span>
            </a>
          ))}
        </nav>
      </header>

      {/* directions note + minimap: stacked under the top bar on touch so they can never overlap each other */}
      {touch ? (
        <div className="pointer-events-none absolute left-(--pad-l) right-(--pad-r) top-[calc(var(--pad-t)+var(--hdr-h)+0.625rem)] z-10 flex flex-col items-start gap-2.5">
          {bannerEl}
          {miniEl}
        </div>
      ) : (
        <>
          {bannerEl}
          {miniEl}
        </>
      )}

      {/* zoom controls */}
      <div data-ui className={`absolute left-(--pad-l) top-[calc(var(--pad-t)+var(--hdr-h)+0.75rem)] z-10 flex-col gap-2.5 ${touch ? "hidden" : "flex"}`}>
        <button type="button" onClick={() => zoomBy(1.3)} aria-label={t.zoomIn} className={`flex h-11 w-11 items-center justify-center rounded-lg ${box} !bg-[#8fe3ac]`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path d="M12 4 V20 M4 12 H20" stroke="#1d1b16" strokeWidth="4" strokeLinecap="round" /></svg>
        </button>
        <button type="button" onClick={() => zoomBy(1 / 1.3)} aria-label={t.zoomOut} className={`flex h-11 w-11 items-center justify-center rounded-lg ${box} !bg-[#ff9d9a]`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path d="M4 12 H20" stroke="#1d1b16" strokeWidth="4" strokeLinecap="round" /></svg>
        </button>
        <div className="group relative">
          <button type="button" onClick={home} aria-label={t.home} className={`flex h-11 w-11 items-center justify-center rounded-lg ${box} !bg-[#9cc8ff]`}>
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path d="M3.5 11.5 L12 4 L20.5 11.5 M6 10 V20 H10.5 V14 H13.5 V20 H18 V10" fill="none" stroke="#1d1b16" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <span className="pointer-events-none absolute left-14 top-1/2 hidden -translate-y-1/2 rotate-[-2deg] whitespace-nowrap bg-[#f6c94a] px-3 py-1.5 text-base shadow-[1px_4px_8px_rgba(29,27,22,.3)] group-hover:block">
            <Tape className="-top-1.5 left-4 h-2.5 w-7 rotate-[-4deg]" />
            {t.home}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setHintOpen((v) => !v)}
          aria-label={t.hint}
          aria-pressed={hintOpen}
          title={t.hint}
          className={`flex h-11 w-11 items-center justify-center rounded-lg ${box} ${hintOpen ? "!bg-[#f6c94a]" : ""}`}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <path d="M8.5 9 C8.5 6.8 10 5.5 12 5.5 C14 5.5 15.5 6.8 15.5 8.6 C15.5 10.6 13.6 11.1 12.7 12.3 C12.2 12.9 12 13.4 12 14.5" fill="none" stroke="#1d1b16" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="18.8" r="1.7" fill="#1d1b16" />
          </svg>
        </button>
      </div>

      {/* hint */}
      {!touch && hintOpen && (
        <p className={`hint-in pointer-events-none absolute right-(--pad-r) z-[9] hidden transition-[top] duration-300 ${routeSpot ? "top-[9.5rem]" : "top-[5.5rem]"} max-w-[16rem] bg-[#f6c94a] px-3.5 py-2.5 text-lg leading-snug text-ink shadow-[2px_6px_14px_rgba(29,27,22,.3)] sm:block`}>
          <Tape className="-top-2 left-1/2 h-3 w-10 -translate-x-1/2 rotate-[3deg]" />
          {t.hint}
        </p>
      )}

      {/* bottom-right buttons */}
      {/* touch: thumbstick + one big action button */}
      {touch && started && (
        <>
          <div data-ui data-part="stick" className="absolute bottom-[calc(var(--pad-b)+0.5rem)] left-(--pad-l) z-10 flex flex-col items-start gap-3">
            {!moved && !open && (
              <p data-part="hint" className="relative max-w-[clamp(9rem,calc(100vw-12.5rem),13rem)] bg-[#f6c94a] px-3 py-2 text-lg leading-snug text-ink shadow-[1px_4px_8px_rgba(29,27,22,.3)] short:hidden">
                <Tape className="-top-1.5 left-4 h-2.5 w-7 rotate-[-4deg]" />
                {t.touchHint}
              </p>
            )}
            <Joystick joy={joy} onStart={() => setMoved(true)} label="Joystick" />
          </div>
        </>
      )}

      <div data-ui data-part="actions" className={`absolute bottom-(--pad-b) right-(--pad-r) z-10 flex items-end gap-2.5 ${touch ? "flex-col" : "flex-wrap justify-end"}`}>
        {touch && active && !open && !mapOpen && started && (
          <button
            type="button"
            onClick={() => openSpot(active)}
            className="ping-soft flex h-14 items-center gap-2 rounded-xl border-[3px] border-ink bg-[#f6c94a] px-5 font-display text-xl font-extrabold max-[380px]:px-4 max-[380px]:text-lg shadow-[4px_4px_0_#1d1b16] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#1d1b16]"
          >
            {t.open} · {placeName(spots.find((q) => q.id === active)?.n ?? 0)}
          </button>
        )}
        {!touch && (
        <button
          type="button"
          onClick={toggleFollow}
          aria-pressed={follow}
          className={`${barBtn} ${follow ? "!bg-[#f6c94a]" : "!bg-[#8fe3ac]"}`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path d="M5 3 L5 18 L9 14 L12 21 L14.5 20 L11.5 13 L17 13 Z" fill="#1d1b16" /></svg>
          <span className="hidden md:inline">{t.follow}</span>
          <span className="md:hidden">0</span>
        </button>
        )}
        {!touch && (
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFull ? t.exitFull : t.full}
          title={isFull ? t.exitFull : t.full}
          className={`${barBtn} w-11 !px-0 !bg-[#c9b6ff]`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            {isFull ? (
              <path d="M9 4 V9 H4 M15 4 V9 H20 M9 20 V15 H4 M15 20 V15 H20" fill="none" stroke="#1d1b16" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <path d="M4 9 V4 H9 M20 9 V4 H15 M4 15 V20 H9 M20 15 V20 H15" fill="none" stroke="#1d1b16" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>
        </button>
        )}
        <button
          type="button"
          onClick={() => { setYouAt({ ...pos.current }); setMapOpen(true); }}
          className={`${barBtn} !bg-[#ffc487]`}
        >
          {t.map}
        </button>
        <div className="relative">
          <button
            type="button"
            onClick={() => setLangOpen((v) => !v)}
            aria-expanded={langOpen}
            aria-haspopup="listbox"
            aria-label={t.language}
            className={`${barBtn} !bg-[#9cc8ff]`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><g fill="none" stroke="#1d1b16" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12 H20.5 M12 3.5 C8 8 8 16 12 20.5 M12 3.5 C16 8 16 16 12 20.5" /></g></svg>
            <span className="text-base uppercase">{lang}</span>
          </button>
          {langOpen && (
            <ul
              role="listbox"
              aria-label={t.language}
              className={`absolute bottom-full right-0 mb-3 grid lang-list w-56 grid-cols-1 gap-0.5 overflow-y-auto overscroll-contain rounded-xl p-1.5 short:w-[min(22rem,calc(100vw-2rem))] short:grid-cols-2 ${box} ${still}`}
            >
              {langs.map((l) => (
                <li key={l.code} role="option" aria-selected={l.code === lang}>
                  <button
                    type="button"
                    onClick={() => { setLang(l.code); setLangOpen(false); }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 text-left text-lg hover:bg-paper-deep ${touch ? "min-h-11 py-1" : "py-1.5"} ${l.code === lang ? "bg-[#f6c94a]" : ""}`}
                  >
                    {l.name}
                    <span className="text-base uppercase text-ink-soft">{l.code}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* place panel */}
      {current && (
        <div
          className={`absolute inset-0 z-20 flex items-center justify-center bg-ink/30 p-4 max-sm:p-0 short:p-0 ${touch ? "" : "backdrop-blur-[2px]"}`}
          onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) openSpot(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            autoFocus
            aria-label={placeName(current.n)}
            className={`relative max-h-full w-full select-text outline-none ${current.id === "p4" || current.id === "p2" || current.id === "p1" ? "max-w-3xl" : "max-w-lg"} overscroll-contain overflow-auto rounded-2xl border-[2.5px] border-ink bg-paper p-6 shadow-[6px_6px_0_#1d1b16] sm:p-8 panel-safe max-sm:h-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0 max-sm:shadow-none short:h-full short:max-w-none short:rounded-none short:border-0 short:shadow-none`}
          >
            <button type="button" onClick={() => openSpot(null)} className={`sticky top-[env(safe-area-inset-top,0px)] z-10 mb-3 ml-auto flex h-11 w-fit items-center rounded-lg px-4 text-lg font-bold ${touch ? "" : "sm:hidden"} ${box}`}>✕ {t.close}</button>
            <Tape className="-top-3 left-8 h-5 w-14 rotate-[-3deg] max-sm:hidden" />
            <div className="-mx-2 flex items-center gap-3 rounded-xl border-2 border-ink px-3 py-2" style={{ background: `${current.color}26`, boxShadow: `3px 3px 0 ${current.color}` }}>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-ink text-base font-bold text-white" style={{ background: current.color }}>{current.n}</span>
              <h2 className="font-display text-3xl font-extrabold tracking-tight">{placeName(current.n)}</h2>
            </div>
            {current.id === "p4" ? <DecaPanel t={t} onPhoto={(i) => { setGal("deca"); setPhotoIdx(i); }} /> : current.id === "p1" ? <ProPanel lang={lang} onResume={() => setResumeOpen(true)} /> : current.id === "p3" ? aboutBody : current.id === "p2" ? <HomePanel t={t} lang={lang} onPhoto={(i) => { setGal("home"); setPhotoIdx(i); }} /> : <div className="mt-5"><Blank text={t.blank} /></div>}
            <button type="button" onClick={() => openSpot(null)} className={`mt-7 rounded-lg px-4 py-1.5 text-lg font-bold ${box}`}>
              {backLabel}
            </button>
          </div>
        </div>
      )}

      {/* resume viewer */}
      {resumeOpen && (
        <div
          className="overlay-safe absolute inset-0 z-40 flex items-center justify-center bg-ink/85"
          onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) setResumeOpen(false); }}
        >
          <div role="dialog" aria-modal="true" aria-label={resumeCopy[lang].title} className="flex max-h-full w-full max-w-3xl flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" ref={(el) => el?.focus({ preventScroll: true })} onClick={() => setResumeOpen(false)} className={`h-11 rounded-lg px-4 text-lg font-bold ${box}`}>{t.close}</button>
              <a
                href="/Brijesh_Murugesan_Resume.pdf"
                download="Brijesh_Murugesan_Resume.pdf"
                className={`flex h-11 items-center rounded-lg px-4 text-lg font-bold ${box}`}
              >
                {resumeCopy[lang].download} ↓
              </a>
            </div>
            <div className="min-h-0 overflow-auto rounded-lg border-[3px] border-white bg-white shadow-[6px_6px_0_rgba(0,0,0,.35)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/resume-page.webp" alt={resumeCopy[lang].title} width={1700} height={2200} decoding="async" className="block h-auto w-full" />
            </div>
          </div>
        </div>
      )}

      {/* photo viewer */}
      {photoIdx !== null && (
        <div
          className="overlay-safe absolute inset-0 z-40 flex items-center justify-center bg-ink/85"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setPhotoIdx(null);
            swipe.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            const from = swipe.current;
            swipe.current = null;
            if (!from) return;
            const dx = e.clientX - from.x;
            const dy = e.clientY - from.y;
            // a quick horizontal flick moves through the photos
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
              setPhotoIdx((i) => (i === null ? i : (i + (dx < 0 ? 1 : pics.length - 1)) % pics.length));
            }
          }}
          onPointerCancel={() => { swipe.current = null; }}
        >
          <div role="dialog" aria-modal="true" aria-label={pics[photoIdx].alt} className="relative flex max-h-full max-w-full flex-col items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/${gal}/photo-${pics[photoIdx].n}.jpg`}
              alt={pics[photoIdx].alt}
              decoding="async"
              draggable={false}
              className="lb-img max-w-full select-none rounded-lg border-[3px] border-white object-contain shadow-[6px_6px_0_rgba(0,0,0,.35)]"
            />
            <div className="flex gap-2.5">
              <button type="button" aria-label={t.prevPhoto} onClick={() => setPhotoIdx((i) => (i === null ? i : (i + pics.length - 1) % pics.length))} className={`flex h-11 w-11 items-center justify-center rounded-lg text-xl font-bold ${box}`}>←</button>
              <button type="button" autoFocus onClick={() => setPhotoIdx(null)} className={`h-11 rounded-lg px-4 text-lg font-bold ${box}`}>{t.closePhoto}</button>
              <button type="button" aria-label={t.nextPhoto} onClick={() => setPhotoIdx((i) => (i === null ? i : (i + 1) % pics.length))} className={`flex h-11 w-11 items-center justify-center rounded-lg text-xl font-bold ${box}`}>→</button>
            </div>
          </div>
        </div>
      )}

      {/* big map */}
      {mapOpen && (
        <div
          className={`absolute inset-0 z-20 flex items-center justify-center bg-ink/30 p-4 max-sm:p-0 short:p-0 ${touch ? "" : "backdrop-blur-[2px]"}`}
          onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) setMapOpen(false); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.map}
            className="relative flex max-h-full w-full max-w-4xl flex-col gap-3 overscroll-contain overflow-auto rounded-2xl border-[2.5px] border-ink bg-paper p-4 shadow-[6px_6px_0_#1d1b16] sm:p-6 panel-safe max-sm:h-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0 max-sm:shadow-none short:h-full short:max-w-none short:rounded-none short:border-0 short:shadow-none"
          >
            <button type="button" onClick={() => setMapOpen(false)} className={`sticky top-[env(safe-area-inset-top,0px)] z-10 ml-auto flex h-11 w-fit items-center self-end rounded-lg px-4 text-lg font-bold ${touch ? "" : "sm:hidden"} ${box}`}>✕ {t.close}</button>
            <Tape className="-top-3 left-8 h-5 w-14 rotate-[-3deg] max-sm:hidden" />
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="font-display text-3xl font-extrabold tracking-tight">{t.map}</h2>
              <p className="text-lg text-ink">{touch ? t.mapHintTouch : t.mapHint}</p>
            </div>
            <div className="shrink-0 overflow-hidden rounded-xl border-2 border-ink" style={{ aspectRatio: `${WORLD_W} / ${WORLD_H}` }}>
              <MapSvg big touch={touch} player={youAt} labelFor={placeName} onPick={teleport} />
            </div>
            {touch && (
              <ul className="grid grid-cols-2 gap-2.5">
                {spots.map((sp) => (
                  <li key={sp.id}>
                    <button type="button" onClick={() => teleport(sp.id)} className={`flex h-12 w-full items-center gap-2.5 rounded-lg px-3 text-lg font-bold ${box}`}>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-ink text-sm text-white" style={{ background: sp.color }}>{sp.n}</span>
                      <span className="truncate">{placeName(sp.n)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" autoFocus onClick={() => setMapOpen(false)} className={`self-start rounded-lg px-4 py-1.5 text-lg font-bold ${box}`}>
              {backLabel}
            </button>
          </div>
        </div>
      )}
      {!started && <Intro onPlay={() => { setStarted(true); showRoute("p1"); if (areaRef.current) areaRef.current.scrollTop = 0; }} />}
    </div>
  );
}
