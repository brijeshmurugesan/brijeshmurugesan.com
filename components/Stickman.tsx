"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import type { RigOut } from "@/lib/rig";

const P = "#1d1b16";
const PAPER = "#fffdf6";
const ln = { fill: "none", stroke: P, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export interface StickmanHandle {
  /** draw one frame of the procedural rig (lib/rig.ts) */
  apply: (o: RigOut) => void;
}

type Part = "legL" | "legR" | "armL" | "armR" | "body";
const PUFFS = 4;

/**
 * The original hand-drawn stick man (white body, black outline, round head with a simple face), driven frame by frame by
 * the procedural rig: any heading, speed-driven gait, a face that turns with the head, depth-sorted limbs, a shadow that
 * shrinks in flight and little dust puffs where the feet land.
 */
export const Stickman = forwardRef<StickmanHandle, { shadow: React.RefObject<SVGEllipseElement | null> }>(function Stickman({ shadow }, ref) {
  const group = useRef<SVGGElement>(null);
  const parts = {
    legL: useRef<SVGPathElement>(null),
    legR: useRef<SVGPathElement>(null),
    armL: useRef<SVGPathElement>(null),
    armR: useRef<SVGPathElement>(null),
    body: useRef<SVGGElement>(null),
  };
  const torso = useRef<SVGPathElement>(null);
  const head = useRef<SVGCircleElement>(null);
  const face = useRef<SVGGElement>(null);
  const eyeL = useRef<SVGEllipseElement>(null);
  const eyeR = useRef<SVGEllipseElement>(null);
  const mouth = useRef<SVGGElement>(null);
  const mSmile = useRef<SVGPathElement>(null);
  const mWide = useRef<SVGPathElement>(null);
  const puffs = useRef<(SVGCircleElement | null)[]>([]);
  const lastOrder = useRef("");
  const puffAt = useRef(0);

  useImperativeHandle(
    ref,
    () => ({
      apply(o) {
        parts.legL.current?.setAttribute("d", o.legs[0]);
        parts.legR.current?.setAttribute("d", o.legs[1]);
        parts.armL.current?.setAttribute("d", o.arms[0]);
        parts.armR.current?.setAttribute("d", o.arms[1]);
        torso.current?.setAttribute("d", o.torso);
        const h = head.current;
        if (h) {
          h.setAttribute("cx", String(o.head.cx));
          h.setAttribute("cy", String(o.head.cy));
        }
        // face: it turns with the head and slips out of sight when the head faces away
        const f = face.current;
        if (f) {
          f.setAttribute("opacity", o.face.vis.toFixed(2));
          const set = (el: SVGEllipseElement | null, p: [number, number]) => {
            if (!el) return;
            el.setAttribute("cx", p[0].toFixed(2));
            el.setAttribute("cy", p[1].toFixed(2));
            el.setAttribute("rx", o.face.eyeRx.toFixed(2));
            el.setAttribute("ry", o.face.eyeRy.toFixed(2));
          };
          set(eyeL.current, o.face.eyes[0]);
          set(eyeR.current, o.face.eyes[1]);
          mouth.current?.setAttribute("transform", `translate(${o.face.mouth[0].toFixed(2)} ${o.face.mouth[1].toFixed(2)}) scale(${o.face.mouthSx.toFixed(2)} 1)`);
          // the mouth shapes change into one another by crossfading, never by popping
          mSmile.current?.setAttribute("opacity", o.mouth.smile.toFixed(2));
          mWide.current?.setAttribute("opacity", o.mouth.wide.toFixed(2));
          const k = 0.25 + 0.75 * o.mouth.open; // an open smile for a hard run, wider for a yawn
          mWide.current?.setAttribute("transform", `translate(0 ${(-0.8 * (1 - k)).toFixed(2)}) scale(1 ${k.toFixed(2)})`);
        }
        // depth order: only touch the DOM when the order actually changes
        const key = o.order.join();
        if (key !== lastOrder.current) {
          lastOrder.current = key;
          const g = group.current;
          if (g) for (const id of o.order as Part[]) {
            const el = parts[id].current;
            if (el) g.appendChild(el);
          }
        }
        // shadow shrinks and fades while airborne
        const sh = shadow.current;
        if (sh) {
          sh.setAttribute("rx", o.shadow.rx.toFixed(1));
          sh.setAttribute("cx", String(24 + o.shadow.dx));
          sh.setAttribute("opacity", o.shadow.opacity.toFixed(2));
        }
        // a puff of dust where a foot lands at speed
        if (o.step && o.step.n > 0.45) {
          const el = puffs.current[puffAt.current++ % PUFFS];
          if (el && typeof el.animate === "function") {
            const r = 1.6 + 1.8 * o.step.n;
            el.setAttribute("cx", o.step.x.toFixed(1));
            el.setAttribute("cy", (o.step.y + 0.6).toFixed(1));
            el.setAttribute("r", r.toFixed(1));
            const dx = o.step.bx * 9;
            const dy = o.step.by * 9 - 2.5;
            el.animate(
              [
                { transform: "translate(0px, 0px) scale(.45)", opacity: 0.75 },
                { transform: `translate(${dx}px, ${dy}px) scale(1.6)`, opacity: 0 },
              ],
              { duration: 420, easing: "ease-out" },
            );
          }
        }
      },
    }),
    // refs are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shadow],
  );

  return (
    <g ref={group}>
      {Array.from({ length: PUFFS }, (_, i) => (
        <circle
          key={i}
          ref={(el) => { puffs.current[i] = el; }}
          r="2"
          cx="24"
          cy="79"
          fill="#efe8d2"
          stroke="#cdbf94"
          strokeWidth="1"
          opacity="0"
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          aria-hidden="true"
        />
      ))}
      <path ref={parts.legL} {...ln} d="M21 52L21 66L21 79L16.5 79" />
      <path ref={parts.legR} {...ln} d="M27 52L27 66L27 79L31.5 79" />
      <path ref={parts.armL} {...ln} d="M31.5 29L34 39L36 49" />
      <path ref={parts.armR} {...ln} d="M16.5 29L14 39L12 49" />
      <g ref={parts.body}>
        <path ref={torso} d="M16 26H32V52H16Z" fill={PAPER} stroke={P} strokeWidth="2" strokeLinejoin="round" />
        <circle ref={head} cx="24" cy="15.5" r="10.5" fill={PAPER} stroke={P} strokeWidth="2" />
        <g ref={face}>
          <ellipse ref={eyeL} className="eye" cx="20.6" cy="15" rx="1.3" ry="1.8" fill={P} />
          <ellipse ref={eyeR} className="eye" cx="27.4" cy="15" rx="1.3" ry="1.8" fill={P} />
          <g ref={mouth} transform="translate(24 21)">
            <path ref={mSmile} d="M-2.6 0Q0 2 2.6 0" {...ln} strokeWidth="1.7" />
            <path ref={mWide} d="M-3 -0.7Q0 -1.1 3 -0.7Q2.4 4.3 0 4.3Q-2.4 4.3 -3 -0.7Z" fill={P} stroke={P} strokeWidth="1.2" strokeLinejoin="round" opacity="0" />
          </g>
        </g>
      </g>
    </g>
  );
});
