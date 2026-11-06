"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { about, hero } from "@/lib/content";
import { dict, langs, type Dict, type LangCode } from "@/lib/i18n";

type SpotId = "p1" | "p2" | "p3" | "p4" | "p5" | "p6" | "p7";

const WORLD_W = 3800;
const WORLD_H = 2400;
const SPEED = 430; // world px per second
const START = { x: 1800, y: 1450 };
const MINI_W = 196;
const MINI_H = Math.round((MINI_W * WORLD_H) / WORLD_W);
const PIN_H = 56;

// scattered on purpose: different distances, different directions
const spots: { id: SpotId; n: number; x: number; y: number; color: string }[] = [
  { id: "p1", n: 1, x: 480, y: 420, color: "#ef4444" },
  { id: "p2", n: 2, x: 1300, y: 1100, color: "#7c4dff" },
  { id: "p3", n: 3, x: 2050, y: 380, color: "#f59e0b" },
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
        k: Math.floor(rnd() * 3),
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
    return { buildings, hy, vx, trees };
  }, []);

  const fill = ["#e4dcbd", "#e8e1c6", "#ddd4b3"];

  const roads = (
    <>
      {data.hy.map((r) => (
        <line key={`h${r.v}`} x1={-1500} y1={r.v} x2={5300} y2={r.v} strokeWidth={r.big ? 22 : 12} />
      ))}
      {data.vx.map((r) => (
        <line key={`v${r.v}`} x1={r.v} y1={-1200} x2={r.v} y2={3600} strokeWidth={r.big ? 22 : 11} />
      ))}
    </>
  );

  const label = (x: number, y: number, t: string) => (
    <text key={t + x + y} x={x} y={y} fontSize="15" letterSpacing="3" fill="#a79f80" fontFamily="var(--font-hand), sans-serif">
      {t}
    </text>
  );

  return (
    <svg width={WORLD_W} height={WORLD_H} viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} className="absolute left-0 top-0" aria-hidden="true">
      <rect width={WORLD_W} height={WORLD_H} fill="#efe8d2" />
      <g>
        <g transform="rotate(-18 1900 1200)">
          {data.buildings.map((b, i) => (
            <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx="3" fill={fill[b.k]} stroke="#cfc6a2" strokeWidth="1" transform={`rotate(${b.a} ${b.x + b.w / 2} ${b.y + b.h / 2})`} />
          ))}

          <g stroke="#d6cdac">{roads}</g>
          <g stroke="#faf6e8">{roads}</g>

          {/* main road */}
          <line x1={-400} y1={2900} x2={4200} y2={-200} stroke="#e2b83f" strokeWidth={40} />
          <line x1={-400} y1={2900} x2={4200} y2={-200} stroke="#f5d56b" strokeWidth={31} />
          <line x1={600} y1={3400} x2={2900} y2={-600} stroke="#e2b83f" strokeWidth={24} />
          <line x1={600} y1={3400} x2={2900} y2={-600} stroke="#f8e29a" strokeWidth={16} />

          {/* parks + trees */}
          {parks.map((pk) => (
            <rect key={pk.x + "-" + pk.y} x={pk.x} y={pk.y} width={pk.w} height={pk.h} rx="40" fill="#cfe2b8" stroke="#a9c78f" strokeWidth="2.5" />
          ))}
          {data.trees.map((t) => (
            <circle key={t.key} cx={t.cx} cy={t.cy} r={t.r} fill="#b4d19b" stroke="#95b97c" strokeWidth="1.5" />
          ))}

          {/* river */}
          <path d="M-900 1750 C 400 1100, 1300 2350, 2200 1700 S 3700 1100, 5000 1550" fill="none" stroke="#6fa6dc" strokeWidth="66" strokeLinecap="round" />
          <path d="M-900 1750 C 400 1100, 1300 2350, 2200 1700 S 3700 1100, 5000 1550" fill="none" stroke="#8dbdea" strokeWidth="54" strokeLinecap="round" />
          <path d="M-900 1750 C 400 1100, 1300 2350, 2200 1700 S 3700 1100, 5000 1550" fill="none" stroke="#c9e1f6" strokeWidth="46" strokeLinecap="round" strokeDasharray="3 11" />
          <ellipse cx="1500" cy="520" rx="120" ry="80" fill="#8dbdea" stroke="#6fa6dc" strokeWidth="3" />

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
  labelFor,
  onPick,
}: {
  dotRef?: React.Ref<SVGCircleElement>;
  viewRef?: React.Ref<SVGRectElement>;
  player?: { x: number; y: number };
  big?: boolean;
  labelFor?: (n: number) => string;
  onPick?: (id: SpotId) => void;
}) {
  return (
    <svg viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} className="block h-full w-full" preserveAspectRatio={big ? "xMidYMid meet" : "none"} aria-hidden={big ? undefined : true}>
      <rect width={WORLD_W} height={WORLD_H} fill="#efe8d2" />
      {parks.map((pk) => (
        <rect key={pk.x + "-" + pk.y} x={pk.x} y={pk.y} width={pk.w} height={pk.h} rx="50" fill="#cfe2b8" />
      ))}
      <path d="M-100 1500 C 700 1100, 1500 1900, 2200 1500 S 3200 1200, 3900 1400" fill="none" stroke="#8dbdea" strokeWidth="130" />
      <path d="M0 2400 L3800 200" stroke="#f5d56b" strokeWidth="90" />
      {viewRef && <rect ref={viewRef} fill="rgba(255,255,255,.35)" stroke="#1d1b16" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      {spots.map((s) => (
        <g
          key={s.id}
          onClick={onPick ? () => onPick(s.id) : undefined}
          className={onPick ? "cursor-pointer" : undefined}
          role={onPick ? "button" : undefined}
          aria-label={onPick && labelFor ? labelFor(s.n) : undefined}
        >
          <circle cx={s.x} cy={s.y} r={big ? 130 : 110} fill={s.color} stroke="#fff" strokeWidth={big ? 28 : 30} />
          <text x={s.x} y={s.y} dy="0.36em" textAnchor="middle" fontSize="150" fontWeight="800" fill="#fff" fontFamily="var(--font-bricolage), sans-serif">{s.n}</text>
          {big && labelFor && (
            <text x={s.x} y={s.y + (s.y > WORLD_H - 450 ? -180 : 240)} textAnchor="middle" fontSize="110" fill="#1d1b16" fontFamily="var(--font-hand), sans-serif">{labelFor(s.n)}</text>
          )}
        </g>
      ))}
      {player && <circle cx={player.x} cy={player.y} r="80" fill="#e5484d" stroke="#1d1b16" strokeWidth="30" />}
      {dotRef && <circle ref={dotRef} r="80" fill="#e5484d" stroke="#1d1b16" strokeWidth="30" />}
    </svg>
  );
}

const INK = "#1d1b16";
const SKIN = "#f3cfae";
const HAIR = "#1b1a22";
const HOOD = "#44527a";
const HOOD_D = "#2c3650";
const TEE = "#d9453a";
const PANTS = "#2e3347";
const line = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: "round" as const };

function Shoe({ x, w = 11 }: { x: number; w?: number }) {
  return <rect x={x} y="72" width={w} height="7.5" rx="3" fill="#f4f1ea" {...line} />;
}

function Arm({ x, side, flip = false }: { x: number; side: "a" | "b"; flip?: boolean }) {
  return (
    <g className={`arm-${side}`}>
      <rect x={x} y="36" width="8" height="20" rx="4" fill={flip ? "#38446a" : HOOD} {...line} />
      <path d={`M${x + 1.6} 52 H${x + 6.4}`} stroke={HOOD_D} strokeWidth="1.2" strokeLinecap="round" />
      <circle cx={x + 4} cy="57.5" r="3.6" fill={SKIN} {...line} />
    </g>
  );
}

/** Front-facing hair: swept, layered fringe that stays above the eyebrows. */
function FrontHair() {
  return (
    <g className="hair">
      <path d="M10.2 18.5 C8.6 8 15 2.8 24.2 2.6 C33.5 2.8 39.4 8.2 37.8 18.5 C37.3 15.2 35.8 12.8 33.4 11.6 C30.2 13.2 25.6 12.6 22 11.8 C18.4 13 15 13.6 12.6 15.4 C11.4 16.2 10.6 17.2 10.2 18.5 Z" fill={HAIR} />
      <path d="M12.6 11.8 C15 13.6 18 13.8 20.6 12.4 L16.6 15.6 C14.6 14.8 13.2 13.6 12.6 11.8 Z" fill={HAIR} />
      <path d="M19.2 12 C21.8 14 25 13.8 27.2 12.2 L23.2 15.8 C21.2 15 19.8 13.6 19.2 12 Z" fill={HAIR} />
      <path d="M25.6 12.2 C28.4 13.8 31.4 13.2 33.6 11.2 L30.4 15.4 C28.4 15 26.6 13.8 25.6 12.2 Z" fill={HAIR} />
      <path d="M10.4 17 L9.8 25.4 L13.4 19.6 Z M37.6 17 L38.2 25.4 L34.6 19.6 Z" fill={HAIR} />
      <path d="M17.2 4.6 C18.6 1.2 22.8 .6 24.2 3.2 C26.4 .6 30.8 1.6 31.4 5.2 Z" fill={HAIR} />
      <path d="M15 7.6 Q20.4 3.8 27 4.8 M19.6 9.6 Q25 6.6 31 8.4 M12.4 11.4 Q15.6 8.4 19 8.6" fill="none" stroke="#3d3c4a" strokeWidth="1.1" strokeLinecap="round" />
    </g>
  );
}

function Front() {
  return (
    <g className="bob">
      <g className="leg-a"><rect x="14" y="56" width="8" height="20" rx="3.5" fill={PANTS} {...line} /><Shoe x={12.5} /></g>
      <g className="leg-b"><rect x="26" y="56" width="8" height="20" rx="3.5" fill={PANTS} {...line} /><Shoe x={24.5} /></g>
      <g className="torso">
        <Arm x={5.5} side="b" />
        <Arm x={34.5} side="a" />
        <rect x="12" y="33" width="24" height="27" rx="8" fill={HOOD} {...line} />
        <path d="M19.5 34 L24 46 L28.5 34 Z" fill={TEE} />
        <path d="M24 46 V59" stroke="#c9d0e2" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M15.5 33.5 Q24 43 32.5 33.5" fill="none" stroke={HOOD_D} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M15 52 H20 M28 52 H33" stroke={HOOD_D} strokeWidth="1.3" strokeLinecap="round" />
        <rect x="21" y="29" width="6" height="6" fill={SKIN} />
        <path d="M21 33 Q24 35.4 27 33" fill="#d9ae86" />
        <g className="head">
          <circle cx="10.8" cy="21.4" r="2.4" fill={SKIN} {...line} />
          <circle cx="37.2" cy="21.4" r="2.4" fill={SKIN} {...line} />
          <path d="M11 17 C11 8.5 17.5 5.2 24 5.2 C30.5 5.2 37 8.5 37 17 C37 25 33.5 31.8 24 32 C14.5 31.8 11 25 11 17 Z" fill={SKIN} {...line} />
          <path d="M15 20.6 Q18.3 17.9 21.6 20.6 Q18.3 22.7 15 20.6 Z M26.4 20.6 Q29.7 17.9 33 20.6 Q29.7 22.7 26.4 20.6 Z" fill="#fff" stroke={INK} strokeWidth=".9" strokeLinejoin="round" />
          <circle cx="18.4" cy="20.5" r="1.85" fill="#3a2418" /><circle cx="29.6" cy="20.5" r="1.85" fill="#3a2418" />
          <circle cx="18.4" cy="20.5" r=".8" fill="#0d0907" /><circle cx="29.6" cy="20.5" r=".8" fill="#0d0907" />
          <circle cx="19" cy="19.9" r=".55" fill="#fff" /><circle cx="30.2" cy="19.9" r=".55" fill="#fff" />
          <path d="M14.8 20.4 Q18.3 17.4 21.8 20.4 M26.2 20.4 Q29.7 17.4 33.2 20.4" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M14.6 16.4 Q18.2 14.6 21.8 16 M26.2 16 Q29.8 14.6 33.4 16.4" fill="none" stroke={HAIR} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M24 21.8 Q25.5 24.6 23.6 25.7" fill="none" stroke="#c4896a" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M20.9 28 Q24 29.7 27.1 28" fill="none" stroke="#9a5a48" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="15.2" cy="25.4" r="2.4" fill="#f08a7c" opacity=".22" /><circle cx="32.8" cy="25.4" r="2.4" fill="#f08a7c" opacity=".22" />
          <FrontHair />
        </g>
      </g>
    </g>
  );
}

function Back() {
  return (
    <g className="bob">
      <g className="leg-a"><rect x="14" y="56" width="8" height="20" rx="3.5" fill={PANTS} {...line} /><Shoe x={12.5} /></g>
      <g className="leg-b"><rect x="26" y="56" width="8" height="20" rx="3.5" fill={PANTS} {...line} /><Shoe x={24.5} /></g>
      <g className="torso">
        <Arm x={5.5} side="a" />
        <Arm x={34.5} side="b" />
        <rect x="12" y="33" width="24" height="27" rx="8" fill={HOOD} {...line} />
        <path d="M24 38 V59" stroke={HOOD_D} strokeWidth="1.3" strokeLinecap="round" />
        <ellipse cx="24" cy="36.5" rx="10.5" ry="5.2" fill="#3a466a" {...line} />
        <rect x="21" y="29" width="6" height="6" fill={SKIN} />
        <g className="head">
          <circle cx="10.8" cy="21.6" r="2.4" fill={SKIN} {...line} />
          <circle cx="37.2" cy="21.6" r="2.4" fill={SKIN} {...line} />
          <path d="M11 17 C11 8.5 17.5 5.2 24 5.2 C30.5 5.2 37 8.5 37 17 C37 25 33.5 31.8 24 32 C14.5 31.8 11 25 11 17 Z" fill={SKIN} {...line} />
          <g className="hair">
            <path d="M10 21 C8.2 8 15 2.4 24.2 2.2 C33.6 2.4 39.8 8 38 21 C38 26.4 36.2 29.4 34 30.4 C31 28 17 28 14 30.4 C11.8 29.4 10 26.4 10 21 Z" fill={HAIR} />
            <path d="M17.2 4.6 C18.6 1.2 22.8 .6 24.2 3.2 C26.4 .6 30.8 1.6 31.4 5.2 Z" fill={HAIR} />
            <path d="M14 29.6 L12.4 35 L18 30.6 Z M34 29.6 L35.6 35 L30 30.6 Z M22.2 30 L21 35.6 L26.6 30.4 Z" fill={HAIR} />
            <path d="M16 8 Q24 3.6 32 8 M13.4 13.4 Q24 8.6 34.6 13.4 M12.6 19.4 Q24 14.4 35.4 19.4 M14 25 Q24 20.6 34 25" fill="none" stroke="#3d3c4a" strokeWidth="1.1" strokeLinecap="round" />
          </g>
        </g>
      </g>
    </g>
  );
}

function Side({ closed = false }: { closed?: boolean }) {
  return (
    <g className="bob">
      <g className="leg-b"><rect x="22" y="56" width="8" height="20" rx="3.5" fill="#262b3b" {...line} /><Shoe x={21} w={13} /></g>
      <g className="arm-b"><rect x="19" y="37" width="7.5" height="19" rx="3.7" fill="#38446a" {...line} /><circle cx="22.7" cy="57.5" r="3.4" fill={SKIN} {...line} /></g>
      <g className="leg-a"><rect x="17" y="56" width="8" height="20" rx="3.5" fill={PANTS} {...line} /><Shoe x={16} w={13} /></g>
      <g className="torso">
        <rect x="15" y="33" width="19" height="27" rx="8" fill={HOOD} {...line} />
        <path d="M29 34 L31.5 44 L33 36 Z" fill={TEE} />
        <path d="M17 34 Q18 43 16 50" fill="none" stroke={HOOD_D} strokeWidth="3" strokeLinecap="round" />
        <g className="arm-a"><rect x="21" y="37" width="7.5" height="19" rx="3.7" fill={HOOD} {...line} /><circle cx="24.7" cy="57.5" r="3.4" fill={SKIN} {...line} /></g>
        <rect x="21.5" y="29" width="6" height="6" fill={SKIN} />
        <g className="head">
          <circle cx="20.6" cy="22.6" r="2.4" fill={SKIN} {...line} />
          <path d="M13 17.5 C13 9 18.6 5.2 25 5.2 C31.5 5.2 36.6 9 36.8 15.6 C36.9 17.4 37.4 19.2 38.4 21.6 C37.4 22.4 36.8 23.2 36.8 24.4 C37 26.2 36.4 27.6 35 28.8 C33 31.8 29 32 25.5 31.4 C18.5 30.5 13 25.5 13 17.5 Z" fill={SKIN} {...line} />
          {closed ? (
            <path d="M28.6 20.6 Q31.2 22.6 34 20.6" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
          ) : (
            <>
              <path d="M28.4 20.2 Q31.2 17.8 34 20.2 Q31.2 22.2 28.4 20.2 Z" fill="#fff" stroke={INK} strokeWidth=".9" strokeLinejoin="round" />
              <circle cx="32.2" cy="20.1" r="1.75" fill="#3a2418" /><circle cx="32.4" cy="20.1" r=".75" fill="#0d0907" /><circle cx="32.8" cy="19.5" r=".5" fill="#fff" />
              <path d="M28.2 20 Q31.2 17.2 34.2 20" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
            </>
          )}
          <path d="M28.2 16.2 Q31.4 14.4 34.4 15.8" fill="none" stroke={HAIR} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M32.9 27.6 Q34.4 28.2 35.4 27.4" fill="none" stroke="#9a5a48" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="29.4" cy="25.4" r="2.2" fill="#f08a7c" opacity=".22" />
          <g className="hair">
            <path d="M12.2 22 C9.5 9 17 3 26 3.6 C34.4 3.8 39 9.4 37.2 16 C35.2 13.2 32 12.6 29.4 13.6 C26 12 21 13 18.6 17.4 C16.4 19.8 15.6 21 15.4 22.8 Z" fill={HAIR} />
            <path d="M26 12.4 C29 14 32.6 14 35.6 12.8 L32 15.8 C29.6 15.6 27.2 14.4 26 12.4 Z" fill={HAIR} />
            <path d="M31.4 11.2 C34.4 11.6 36.8 12.8 38.2 15 L34.6 14.8 Z" fill={HAIR} />
            <path d="M15.6 17.8 L14.8 25.6 L19.4 19.8 Z" fill={HAIR} />
            <path d="M18 5 C19.6 1.4 24 .8 25.4 3.6 C27.6 1.2 32.4 2.2 33 5.8 Z" fill={HAIR} />
            <path d="M16 9 Q22 4.4 30 5.6 M15 14 Q19 9.6 25 9.6 M13 19 Q14.4 14.6 17 12.6" fill="none" stroke="#3d3c4a" strokeWidth="1.1" strokeLinecap="round" />
          </g>
        </g>
      </g>
    </g>
  );
}

function Walker() {
  return (
    <svg viewBox="0 0 48 84" className="h-full w-full overflow-visible" aria-hidden="true">
      <ellipse className="sh" cx="24" cy="79.5" rx="15" ry="3.4" fill={INK} opacity=".2" />
      <g data-v="front"><Front /></g>
      <g data-v="back"><Back /></g>
      <g data-v="side"><Side /></g>
      <g data-v="sleep">
        <g transform="translate(66 46) rotate(90)"><Side closed /></g>
        <g fill={INK} fontFamily="var(--font-bricolage), sans-serif" fontWeight="800">
          <text className="zz" x="44" y="52" fontSize="13">z</text>
          <text className="zz zz2" x="50" y="46" fontSize="16">z</text>
          <text className="zz zz3" x="57" y="38" fontSize="19">Z</text>
        </g>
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

function Blank({ text, tall = false }: { text: string; tall?: boolean }) {
  return (
    <div className={`flex items-center justify-center rounded-xl border-2 border-dashed border-ink/30 font-mono text-xs uppercase tracking-[0.14em] text-ink-soft ${tall ? "aspect-[4/3]" : "h-40"}`}>
      {text}
    </div>
  );
}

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
        <h3 id="deca-awards" className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft">{t.awards}</h3>
        <ul className="mt-3 grid gap-3">
          {awards.map((a) => (
            <li key={a.title} className="flex gap-3 rounded-xl border-2 border-ink bg-white p-3.5 shadow-[3px_3px_0_#1d1b16]">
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
        <h3 id="deca-report" className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft">{t.report}</h3>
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
        <h3 id="deca-photos" className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft">{t.photos}</h3>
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
                  loading="lazy"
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

function Tape({ className = "" }: { className?: string }) {
  return <span className={`absolute bg-[#d9453a]/90 ${className}`} aria-hidden="true" />;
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
  const holeKey = useRef(0);

  const [active, setActive] = useState<SpotId | null>(null);
  const [open, setOpen] = useState<SpotId | null>(null);
  const [route, setRoute] = useState<SpotId | null>(null);
  const [holes, setHoles] = useState<{ key: number; x: number; y: number; closing: boolean; dest: boolean }[]>([]);
  const [follow, setFollow] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [photoIdx, setPhotoIdx] = useState<number | null>(null);
  const [lang, setLang] = useState<LangCode>("en"); // always starts in English
  const [isFull, setIsFull] = useState(false);
  const [youAt, setYouAt] = useState(START);

  const t = dict[lang];
  const placeName = (n: number) => (n === 4 ? "DECA" : `${t.place} ${n}`);

  useEffect(() => {
    photoRef.current = photoIdx;
  }, [photoIdx]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    lockRef.current = !!open || mapOpen || aboutOpen;
    if (lockRef.current) keys.current.clear();
  }, [open, mapOpen, aboutOpen]);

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

  const goTo = useCallback((x: number, y: number) => {
    keys.current.clear();
    target.current = { x, y };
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
    const a = areaRef.current;
    const fit = a ? Math.max(0.2, Math.min(a.clientWidth / WORLD_W, a.clientHeight / WORLD_H)) : 0.4;
    zoomTarget.current = Math.min(1.4, Math.max(fit, zoomTarget.current * f));
  }, []);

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
    setMapOpen(false);
    setAboutOpen(false);
    setLangOpen(false);
    routeRef.current = null;
    setRoute(null);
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
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (photoRef.current !== null) {
        if (k === "escape") { setPhotoIdx(null); return; }
        if (k === "arrowright") { setPhotoIdx((i) => (i === null ? i : (i + 1) % decaPhotos.length)); return; }
        if (k === "arrowleft") { setPhotoIdx((i) => (i === null ? i : (i + decaPhotos.length - 1) % decaPhotos.length)); return; }
        return;
      }
      if (k === "escape") { closeAll(); return; }
      if (lockRef.current) return;
      if (k === "0") {
        toggleFollow();
        return;
      }
      if (k in dirKeys) {
        e.preventDefault();
        keys.current.add(k);
        target.current = null;
      } else if ((k === "e" || k === "enter" || k === " ") && activeRef.current) {
        if (document.activeElement instanceof HTMLButtonElement) return;
        e.preventDefault();
        openSpot(activeRef.current);
      }
    }
    function onKeyUp(e: KeyboardEvent) { keys.current.delete(e.key.toLowerCase()); }
    function onBlur() { keys.current.clear(); }
    function onMove(e: PointerEvent) {
      if (e.pointerType === "mouse") mouse.current = { x: e.clientX, y: e.clientY };
    }
    function onLeave() { mouse.current = null; }

    const wake = () => { lastActive.current = performance.now(); };
    lastActive.current = performance.now();
    const wakeEvents = ["keydown", "pointermove", "pointerdown", "touchstart", "wheel"] as const;
    wakeEvents.forEach((ev) => window.addEventListener(ev, wake, { passive: true }));

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("mouseleave", onLeave);

    let last = performance.now();
    let frame = 0;

    function camAxis(player: number, view: number, size: number) {
      if (view >= size) return (size - view) / 2;
      return Math.min(size - view, Math.max(0, player - view / 2));
    }

    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = area!.clientWidth;
      const h = area!.clientHeight;
      const p = pos.current;
      const z0 = zoom.current;

      let dx = 0;
      let dy = 0;
      if (!lockRef.current && !busyRef.current) {
        keys.current.forEach((k) => {
          const d = dirKeys[k];
          if (d) { dx += d[0]; dy += d[1]; }
        });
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
      cam.current.y += (camAxis(p.y, vh, WORLD_H) - cam.current.y) * ease;

      world!.style.transform = `scale(${z}) translate(${-cam.current.x}px, ${-cam.current.y}px)`;
      walker!.style.transform = `translate(${p.x}px, ${p.y}px)`;
      if (moving || busyRef.current) lastActive.current = now;
      const idle = now - lastActive.current;
      let pose = viewRef.current;
      if (busyRef.current) pose = "front";
      else if (moving) pose = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? "front" : "back") : "side";
      else if (idle > 30000) pose = "sleep";
      else if (pose === "sleep" || idle > 2500) pose = "front";
      if (pose !== viewRef.current) {
        viewRef.current = pose;
        walker!.dataset.view = pose;
      }
      walker!.dataset.walking = moving ? "true" : "false";
      const sx = pose === "side" || pose === "sleep" ? facing.current : 1;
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
      const dot = miniDotRef.current;
      if (dot) { dot.setAttribute("cx", String(p.x)); dot.setAttribute("cy", String(p.y)); }
      const view = miniViewRef.current;
      if (view) {
        view.setAttribute("x", String(cam.current.x));
        view.setAttribute("y", String(cam.current.y));
        view.setAttribute("width", String(Math.min(vw, WORLD_W)));
        view.setAttribute("height", String(Math.min(vh, WORLD_H)));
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
      window.removeEventListener("pointermove", onMove);
      wakeEvents.forEach((ev) => window.removeEventListener(ev, wake));
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [openSpot, closeAll, toggleFollow]);

  // Touch screens have no keyboard or hover, so a tap still walks there.
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // close the language list when pressing the map, but not when pressing inside the UI
    if (!(e.target as HTMLElement).closest("[data-ui]")) setLangOpen(false);
    if (e.pointerType === "mouse" || lockRef.current) return;
    if ((e.target as HTMLElement).closest("button, a, [data-ui]")) return;
    const rect = areaRef.current!.getBoundingClientRect();
    target.current = {
      x: (e.clientX - rect.left) / zoom.current + cam.current.x,
      y: (e.clientY - rect.top) / zoom.current + cam.current.y,
    };
  }

  const current = open ? spots.find((s) => s.id === open) : null;
  const routeSpot = route ? spots.find((s) => s.id === route) : null;

  const barBtn = `flex h-11 items-center justify-center gap-2 rounded-lg px-3.5 text-lg ${box}`;

  return (
    <div
      ref={areaRef}
      onPointerDown={onPointerDown}
      className="fixed inset-0 select-none overflow-hidden bg-paper font-body"
    >
      <div
        ref={worldRef}
        className="absolute left-0 top-0 origin-top-left will-change-transform"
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
                  <text x="22" y="25.5" textAnchor="middle" fontSize="15" fontWeight="800" fill="#1d1b16" fontFamily="var(--font-bricolage), sans-serif">{s.n}</text>
                </svg>
              </span>
              <span
                className="relative mt-1.5 inline-block whitespace-nowrap bg-[#f6c94a] px-3 py-0.5 text-base shadow-[1px_3px_6px_rgba(29,27,22,.28)]"
                style={{ transform: `rotate(${i % 2 ? 1.6 : -1.8}deg)` }}
              >
                <Tape className="-top-1.5 left-1/2 h-2.5 w-7 -translate-x-1/2 rotate-[-4deg]" />
                {placeName(s.n)}
              </span>
              <span className={`mt-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-ink transition-opacity ${isActive ? "opacity-100" : "opacity-0"}`}>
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
        className={`absolute left-3 right-3 top-3 z-10 flex h-12 items-center justify-between gap-3 rounded-xl px-3 sm:left-4 sm:right-4 sm:top-4 sm:px-4 ${box} ${still}`}
      >
        <span className="shrink-0 truncate font-display text-lg font-extrabold tracking-tight">{hero.first} {hero.last}</span>
        <nav aria-label="Places" className="flex min-w-0 items-center gap-1.5 overflow-x-auto py-1 pr-1">
          {spots.map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => showRoute(sp.id)}
              onDoubleClick={() => teleport(sp.id)}
              title={t.topic}
              aria-pressed={route === sp.id}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-base transition-colors hover:bg-paper-deep ${route === sp.id ? "bg-paper-deep" : ""}`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-ink text-xs font-bold text-white" style={{ background: sp.color }}>{sp.n}</span>
              <span className="hidden xl:inline">{placeName(sp.n)}</span>
            </button>
          ))}
          <a
            href={about.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-1 shrink-0 rounded-lg border-2 border-ink bg-brand px-3 py-0.5 text-base font-bold text-white transition-opacity hover:opacity-90"
          >
            {t.linkedin} ↗
          </a>
        </nav>
      </header>

      {/* directions sticky note */}
      {routeSpot && (
        <div
          data-ui
          className="absolute left-1/2 top-[4.5rem] z-10 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 rotate-[-1deg] items-center gap-3 bg-[#f6c94a] py-2.5 pl-3 pr-2 shadow-[2px_6px_14px_rgba(29,27,22,.3)] sm:top-[5.5rem]"
        >
          <Tape className="-top-2 left-1/2 h-3 w-10 -translate-x-1/2 rotate-[3deg]" />
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-ink text-sm font-bold text-white" style={{ background: routeSpot.color }}>{routeSpot.n}</span>
          <span ref={routeArrowRef} className="inline-block text-xl font-bold leading-none" aria-hidden="true">↑</span>
          <div className="leading-tight">
            <div className="text-lg font-bold">{placeName(routeSpot.n)} · <span ref={routeDistRef} /> {t.steps}</div>
            <div className="text-sm text-ink/70">{t.dirHint}</div>
          </div>
          <button type="button" onClick={() => teleport(routeSpot.id)} className="rounded-lg border-2 border-ink bg-white px-3 py-1 text-sm font-bold hover:bg-ink hover:text-white">{t.teleport}</button>
          <button type="button" onClick={() => showRoute(null)} aria-label={t.close} className="flex h-7 w-7 items-center justify-center rounded-lg font-bold hover:bg-black/10">✕</button>
        </div>
      )}

      {/* zoom controls */}
      <div data-ui className="absolute left-3 top-[4.5rem] z-10 flex flex-col gap-2.5 sm:left-4 sm:top-[5.5rem]">
        <button type="button" onClick={() => zoomBy(1.3)} aria-label={t.zoomIn} className={`flex h-11 w-11 items-center justify-center rounded-lg ${box}`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path d="M12 4 V20 M4 12 H20" stroke="#1d1b16" strokeWidth="4" strokeLinecap="round" /></svg>
        </button>
        <button type="button" onClick={() => zoomBy(1 / 1.3)} aria-label={t.zoomOut} className={`flex h-11 w-11 items-center justify-center rounded-lg ${box}`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path d="M4 12 H20" stroke="#1d1b16" strokeWidth="4" strokeLinecap="round" /></svg>
        </button>
        <div className="group relative">
          <button type="button" onClick={home} aria-label={t.home} className={`flex h-11 w-11 items-center justify-center rounded-lg ${box}`}>
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path d="M3.5 11.5 L12 4 L20.5 11.5 M6 10 V20 H10.5 V14 H13.5 V20 H18 V10" fill="none" stroke="#1d1b16" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <span className="pointer-events-none absolute left-14 top-1/2 hidden -translate-y-1/2 rotate-[-2deg] whitespace-nowrap bg-[#f6c94a] px-3 py-1.5 text-base shadow-[1px_4px_8px_rgba(29,27,22,.3)] group-hover:block">
            <Tape className="-top-1.5 left-4 h-2.5 w-7 rotate-[-4deg]" />
            {t.home}
          </span>
        </div>
      </div>

      {/* minimap */}
      <div
        data-ui
        role="button"
        tabIndex={0}
        aria-label={t.minimap}
        onPointerDown={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          goTo(((e.clientX - r.left) / r.width) * WORLD_W, ((e.clientY - r.top) / r.height) * WORLD_H);
        }}
        className={`absolute bottom-[4.5rem] left-3 z-10 cursor-pointer overflow-hidden rounded-xl sm:bottom-16 sm:left-4 ${box} ${still}`}
        style={{ width: MINI_W + 5, height: MINI_H + 5 }}
      >
        <MapSvg dotRef={miniDotRef} viewRef={miniViewRef} />
      </div>

      {/* hint */}
      <p className="pointer-events-none absolute bottom-4 left-4 hidden max-w-[calc(100%-31rem)] font-mono text-[11px] uppercase leading-relaxed tracking-[0.12em] text-ink-soft lg:block">
        {t.hint}
      </p>

      {/* bottom-right buttons */}
      <div data-ui className="absolute bottom-3 right-3 z-10 flex flex-wrap items-end justify-end gap-2.5 sm:bottom-4 sm:right-4">
        <button
          type="button"
          onClick={toggleFollow}
          aria-pressed={follow}
          className={`${barBtn} ${follow ? "!bg-[#f6c94a]" : ""}`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path d="M5 3 L5 18 L9 14 L12 21 L14.5 20 L11.5 13 L17 13 Z" fill="#1d1b16" /></svg>
          <span className="hidden md:inline">{t.follow}</span>
          <span className="md:hidden">0</span>
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFull ? t.exitFull : t.full}
          title={isFull ? t.exitFull : t.full}
          className={`${barBtn} w-11 !px-0`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            {isFull ? (
              <path d="M9 4 V9 H4 M15 4 V9 H20 M9 20 V15 H4 M15 20 V15 H20" fill="none" stroke="#1d1b16" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <path d="M4 9 V4 H9 M20 9 V4 H15 M4 15 V20 H9 M20 15 V20 H15" fill="none" stroke="#1d1b16" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>
        </button>
        <button
          type="button"
          onClick={() => { setYouAt({ ...pos.current }); setMapOpen(true); }}
          className={barBtn}
        >
          {t.map}
        </button>
        <button type="button" onClick={() => setAboutOpen(true)} className={barBtn}>
          {t.about}
        </button>
        <div className="relative">
          <button
            type="button"
            onClick={() => setLangOpen((v) => !v)}
            aria-expanded={langOpen}
            aria-haspopup="listbox"
            aria-label={t.language}
            className={`${barBtn} !bg-[#bcd3f5]`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><g fill="none" stroke="#1d1b16" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12 H20.5 M12 3.5 C8 8 8 16 12 20.5 M12 3.5 C16 8 16 16 12 20.5" /></g></svg>
            <span className="font-mono text-sm font-medium uppercase">{lang}</span>
          </button>
          {langOpen && (
            <ul
              role="listbox"
              aria-label={t.language}
              className={`absolute bottom-full right-0 mb-3 grid w-56 grid-cols-1 gap-0.5 rounded-xl p-1.5 ${box} ${still}`}
            >
              {langs.map((l) => (
                <li key={l.code} role="option" aria-selected={l.code === lang}>
                  <button
                    type="button"
                    onClick={() => { setLang(l.code); setLangOpen(false); }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-lg hover:bg-paper-deep ${l.code === lang ? "bg-[#f6c94a]" : ""}`}
                  >
                    {l.name}
                    <span className="font-mono text-xs uppercase text-ink-soft">{l.code}</span>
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
          className="absolute inset-0 z-20 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) openSpot(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={placeName(current.n)}
            className={`relative max-h-full w-full ${current.id === "p4" ? "max-w-3xl" : "max-w-lg"} overflow-auto rounded-2xl border-[2.5px] border-ink bg-paper p-6 shadow-[6px_6px_0_#1d1b16] sm:p-8`}
          >
            <Tape className="-top-3 left-8 h-5 w-14 rotate-[-3deg]" />
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-ink text-base font-bold text-white" style={{ background: current.color }}>{current.n}</span>
              <h2 className="font-display text-3xl font-extrabold tracking-tight">{placeName(current.n)}</h2>
            </div>
            {current.id === "p4" ? <DecaPanel t={t} onPhoto={setPhotoIdx} /> : <div className="mt-5"><Blank text={t.blank} /></div>}
            <button type="button" autoFocus onClick={() => openSpot(null)} className={`mt-7 rounded-lg px-4 py-1.5 text-lg font-bold ${box}`}>
              {t.back}
            </button>
          </div>
        </div>
      )}

      {/* about me */}
      {aboutOpen && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) setAboutOpen(false); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.about}
            className="relative max-h-full w-full max-w-lg overflow-auto rounded-2xl border-[2.5px] border-ink bg-paper p-6 shadow-[6px_6px_0_#1d1b16] sm:p-8"
          >
            <Tape className="-top-3 left-8 h-5 w-14 rotate-[-3deg]" />
            <h2 className="font-display text-3xl font-extrabold tracking-tight">{t.about}</h2>
            <div className="mt-5 space-y-4">
              <Blank text={t.photo} tall />
              <Blank text={t.blank} />
            </div>
            <button type="button" autoFocus onClick={() => setAboutOpen(false)} className={`mt-7 rounded-lg px-4 py-1.5 text-lg font-bold ${box}`}>
              {t.back}
            </button>
          </div>
        </div>
      )}

      {/* photo viewer */}
      {photoIdx !== null && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-ink/85 p-4"
          onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) setPhotoIdx(null); }}
        >
          <div role="dialog" aria-modal="true" aria-label={decaPhotos[photoIdx].alt} className="relative flex max-h-full max-w-full flex-col items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/deca/photo-${decaPhotos[photoIdx].n}.jpg`}
              alt={decaPhotos[photoIdx].alt}
              className="max-h-[78vh] max-w-full rounded-lg border-[3px] border-white object-contain shadow-[6px_6px_0_rgba(0,0,0,.35)]"
            />
            <p className="max-w-xl text-center text-lg text-white">{decaPhotos[photoIdx].alt}</p>
            <div className="flex gap-2.5">
              <button type="button" aria-label={t.prevPhoto} onClick={() => setPhotoIdx((i) => (i === null ? i : (i + decaPhotos.length - 1) % decaPhotos.length))} className={`flex h-11 w-11 items-center justify-center rounded-lg text-xl font-bold ${box}`}>←</button>
              <button type="button" autoFocus onClick={() => setPhotoIdx(null)} className={`h-11 rounded-lg px-4 text-lg font-bold ${box}`}>{t.closePhoto}</button>
              <button type="button" aria-label={t.nextPhoto} onClick={() => setPhotoIdx((i) => (i === null ? i : (i + 1) % decaPhotos.length))} className={`flex h-11 w-11 items-center justify-center rounded-lg text-xl font-bold ${box}`}>→</button>
            </div>
          </div>
        </div>
      )}

      {/* big map */}
      {mapOpen && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) setMapOpen(false); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.map}
            className="relative flex max-h-full w-full max-w-4xl flex-col gap-3 overflow-auto rounded-2xl border-[2.5px] border-ink bg-paper p-4 shadow-[6px_6px_0_#1d1b16] sm:p-6"
          >
            <Tape className="-top-3 left-8 h-5 w-14 rotate-[-3deg]" />
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-3xl font-extrabold tracking-tight">{t.map}</h2>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-soft">{t.mapHint}</p>
            </div>
            <div className="overflow-hidden rounded-xl border-2 border-ink" style={{ aspectRatio: `${WORLD_W} / ${WORLD_H}` }}>
              <MapSvg big player={youAt} labelFor={placeName} onPick={teleport} />
            </div>
            <button type="button" autoFocus onClick={() => setMapOpen(false)} className={`self-start rounded-lg px-4 py-1.5 text-lg font-bold ${box}`}>
              {t.back}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
