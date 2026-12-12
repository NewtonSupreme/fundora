import { type CSSProperties, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { tt } from "../i18n";
import {
  courierOf,
  DEPART,
  etaText,
  progressOf,
  roadOf,
  routeOf,
  type Shipment,
  STAGES,
  stageOf,
  stageTime,
  updateShipment,
  type Vehicle,
  VEHICLES,
} from "../lib/delivery";
import { useFundora } from "../lib/store";
import { ProductPhoto } from "./Art";
import {
  type AppIcon,
  ArrowRight,
  Check,
  Compass,
  Copy,
  FastForward,
  IconCar,
  IconHandshake,
  IconHouse,
  IconMapPin,
  IconMoto,
  IconPackage,
  IconStar,
  IconTruck,
} from "./icons";

const INK = "#0e1311";
const W = 800;
const H = 480;

export const VEHICLE_ICON: Record<Vehicle, AppIcon> = { moto: IconMoto, carro: IconCar, camion: IconTruck };

function useReducedMotion() {
  const [reduced] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  return reduced;
}

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const kg = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 });

// ---------------------------------------------------------------------------
// The vehicles, drawn in the same ink-and-mint line style as the mascots.
// ---------------------------------------------------------------------------

function Wheel({ cx, cy, r, moving }: { cx: number; cy: number; r: number; moving: boolean }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={INK} />
      <g className={moving ? "wheel" : undefined}>
        <circle cx={cx} cy={cy} r={r * 0.62} fill="none" stroke="#fff" strokeWidth={2.2} strokeDasharray="5 4" />
      </g>
      <circle cx={cx} cy={cy} r={r * 0.24} fill="#fff" />
    </g>
  );
}

/** The Fundora "F" as a tiny stencil, for boxes and doors. */
function FMark({ x, y, s = 1, color = INK }: { x: number; y: number; s?: number; color?: string }) {
  return <path d={`M${x} ${y} h${10 * s} M${x} ${y} v${12 * s} M${x} ${y + 5.5 * s} h${7 * s}`} stroke={color} strokeWidth={2.6 * s} strokeLinecap="round" fill="none" />;
}

/** Side view, facing right, in a 160×100 box. */
export function VehicleShapes({ vehicle, moving = false, accent }: { vehicle: Vehicle; moving?: boolean; accent?: string }) {
  const a = accent ?? VEHICLES[vehicle].accent;
  const body =
    vehicle === "moto" ? (
      <>
        <rect x="14" y="20" width="36" height="30" rx="5" fill={a} stroke={INK} strokeWidth="3" />
        <path d="M14 29 H50" stroke={INK} strokeWidth="2.5" />
        <FMark x={27} y={34} s={0.9} />
        <path d="M24 72 C24 58 36 50 54 50 H80 C88 50 90 58 90 64 V72 Z" fill={a} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M88 68 H112" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <path d="M110 70 L118 30" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <path d="M107 74 Q124 55 141 72" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <path d="M110 30 H127" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <circle cx="125" cy="40" r="4" fill="#ffd84d" stroke={INK} strokeWidth="2" />
        <path d="M52 49 H80" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <path d="M66 46 L88 58 L102 60" fill="none" stroke="#2b3a34" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M64 46 L78 22" stroke={INK} strokeWidth="11" strokeLinecap="round" />
        <path d="M76 26 L112 31" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <circle cx="82" cy="13" r="10" fill={a} stroke={INK} strokeWidth="3" />
        <path d="M85 11 H94" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <Wheel cx={42} cy={76} r={14} moving={moving} />
        <Wheel cx={124} cy={76} r={14} moving={moving} />
      </>
    ) : vehicle === "carro" ? (
      <>
        <rect x="68" y="11" width="40" height="13" rx="4" fill="#1ee38a" stroke={INK} strokeWidth="2.5" />
        <FMark x={84} y={14.5} s={0.55} />
        <path d="M14 74 V60 Q14 50 24 48 L44 44 L62 28 Q66 24 72 24 H112 Q118 24 122 30 L134 46 Q148 48 148 60 V74 Z" fill={a} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M65 32 Q68 30 72 30 H91 V46 H50 Z" fill="#e6f4ff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M97 30 H111 Q115 30 118 34 L127 46 H97 Z" fill="#e6f4ff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M94 30 V72" stroke={INK} strokeWidth="2" />
        <path d="M20 61 H144" stroke="#fff" strokeWidth="3" opacity=".5" />
        <path d="M101 54 h8" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <rect x="139" y="52" width="9" height="6" rx="2" fill="#ffd84d" stroke={INK} strokeWidth="1.5" />
        <rect x="14" y="52" width="6" height="7" rx="2" fill="#ff5d5d" stroke={INK} strokeWidth="1.5" />
        <Wheel cx={44} cy={76} r={13} moving={moving} />
        <Wheel cx={120} cy={76} r={13} moving={moving} />
      </>
    ) : (
      <>
        <rect x="6" y="12" width="100" height="58" rx="6" fill="#fff" stroke={INK} strokeWidth="3" />
        <rect x="7.5" y="50" width="97" height="9" fill={a} />
        <text x="56" y="38" textAnchor="middle" fontFamily="Poppins, sans-serif" fontWeight="800" fontSize="14" letterSpacing="1.2" fill={INK}>
          FUNDORA
        </text>
        <path d="M108 70 V32 Q108 28 112 28 H131 Q137 28 140 33 L153 53 V70 Z" fill={a} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M115 34 H130 L141 52 H115 Z" fill="#fff6e6" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="4" y="68" width="153" height="7" rx="3" fill={INK} />
        <rect x="148" y="57" width="7" height="6" rx="2" fill="#ffd84d" stroke={INK} strokeWidth="1.5" />
        <Wheel cx={30} cy={79} r={11} moving={moving} />
        <Wheel cx={58} cy={79} r={11} moving={moving} />
        <Wheel cx={134} cy={79} r={11} moving={moving} />
      </>
    );
  return (
    <>
      <ellipse cx="82" cy="93" rx="64" ry="4" fill={INK} opacity=".14" />
      <g className={moving ? "ride" : undefined}>{body}</g>
    </>
  );
}

export function VehicleArt({ vehicle, moving = false, className = "", accent }: { vehicle: Vehicle; moving?: boolean; className?: string; accent?: string }) {
  return (
    <svg viewBox="0 0 160 100" className={className} aria-hidden>
      <VehicleShapes vehicle={vehicle} moving={moving} accent={accent} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Three map environments, one per vehicle: night city streets for the moto,
// open avenues by day for the car, and the highway between cities for the truck.
// ---------------------------------------------------------------------------

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

type Rect = { x: number; y: number; w: number; h: number };

const CITY = (() => {
  const r = rng(7);
  const X = [-60, 70, 200, 330, 470, 610, 740, 870];
  const Y = [-60, 60, 170, 290, 410, 530];
  const parks = new Set(["1,1", "3,3", "5,0"]);
  const shades = ["#1a2822", "#1d2c26", "#17241f", "#203029"];
  const blocks = [];
  for (let c = 0; c < X.length - 1; c++) {
    for (let w = 0; w < Y.length - 1; w++) {
      const b: Rect = { x: X[c]! + 15, y: Y[w]! + 15, w: X[c + 1]! - X[c]! - 30, h: Y[w + 1]! - Y[w]! - 30 };
      if (parks.has(`${c},${w}`)) {
        const trees = Array.from({ length: 9 }, () => ({ x: b.x + 10 + r() * (b.w - 20), y: b.y + 10 + r() * (b.h - 20), r: 5 + r() * 6 }));
        blocks.push({ ...b, park: true, parts: [] as (Rect & { fill: string })[], lights: [] as { x: number; y: number; c: string }[], trees });
        continue;
      }
      const n = 2 + Math.floor(r() * 2);
      const split = r() > 0.5;
      const parts = Array.from({ length: n }, (_, i) =>
        split
          ? { x: b.x + 4 + (i * (b.w - 8)) / n, y: b.y + 4, w: (b.w - 8) / n - 5, h: b.h - 8, fill: shades[Math.floor(r() * shades.length)]! }
          : { x: b.x + 4, y: b.y + 4 + (i * (b.h - 8)) / n, w: b.w - 8, h: (b.h - 8) / n - 5, fill: shades[Math.floor(r() * shades.length)]! },
      );
      const lights = Array.from({ length: 4 + Math.floor(r() * 5) }, () => ({
        x: b.x + 8 + r() * (b.w - 16),
        y: b.y + 8 + r() * (b.h - 16),
        c: r() > 0.78 ? "#1ee38a" : "#ffd84d",
      }));
      blocks.push({ ...b, park: false, parts, lights, trees: [] as { x: number; y: number; r: number }[] });
    }
  }
  return { X, Y, blocks };
})();

const SUBURB = (() => {
  const r = rng(11);
  const X = [-40, 110, 260, 420, 580, 740, 900];
  const Y = [-40, 90, 220, 350, 480];
  const roofs = ["#ffe1c7", "#d9ecff", "#e4f8ec", "#fde2e2", "#efeafe", "#fff1b8"];
  const blocks = [];
  for (let c = 0; c < X.length - 1; c++) {
    for (let w = 0; w < Y.length - 1; w++) {
      const b: Rect = { x: X[c]! + 12, y: Y[w]! + 12, w: X[c + 1]! - X[c]! - 24, h: Y[w + 1]! - Y[w]! - 24 };
      const houses = [];
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++) {
          if (r() < 0.18) continue;
          const cw = (b.w - 16) / 3;
          const ch = (b.h - 16) / 2;
          houses.push({ x: b.x + 8 + i * cw + 4, y: b.y + 8 + j * ch + 4, w: cw - 10 - r() * 8, h: ch - 10 - r() * 6, fill: roofs[Math.floor(r() * roofs.length)]! });
        }
      const trees = Array.from({ length: 3 }, () => ({ x: b.x + 6 + r() * (b.w - 12), y: b.y + 6 + r() * (b.h - 12), r: 4 + r() * 4 }));
      blocks.push({ ...b, houses, trees });
    }
  }
  const parkTrees = Array.from({ length: 26 }, () => ({ x: 130 + r() * 260, y: 112 + r() * 82, r: 6 + r() * 8 }));
  return { blocks, parkTrees };
})();

const HILLS = [
  { x: 170, y: 120, rx: 115, ry: 72, rot: -15 },
  { x: 650, y: 350, rx: 135, ry: 82, rot: 20 },
  { x: 330, y: 470, rx: 125, ry: 62, rot: 0 },
  { x: 770, y: 215, rx: 75, ry: 62, rot: 0 },
  { x: 30, y: 270, rx: 85, ry: 95, rot: 0 },
];
const HILL_FILLS = ["#ecdfbf", "#e4d4ac", "#dcc898", "#d3bb85", "#c9ad73"];
const RIVER = "M-20 222 C 120 200 200 262 300 240 C 420 215 470 262 560 250 C 660 238 720 198 820 210";

type Env = {
  route: string;
  from: [number, number];
  to: [number, number];
  fromLabel: string;
  toLabel: string;
  ground: string;
  remaining: { stroke: string; width: number; dash: string; opacity: number };
  label: { bg: string; ink: string };
};

const ENVS: Record<Vehicle, Env> = {
  moto: {
    route: "M200 410 V310 Q200 290 220 290 H450 Q470 290 470 270 V190 Q470 170 490 170 H590 Q610 170 610 150 V100",
    from: [200, 410],
    to: [610, 100],
    fromLabel: "Chacao",
    toLabel: "Altamira",
    ground: "#0b1411",
    remaining: { stroke: "#1ee38a", width: 4, dash: "1 10", opacity: 0.7 },
    label: { bg: "#16221d", ink: "#ffffff" },
  },
  carro: {
    route: "M90 420 C 220 420 240 300 360 300 S 520 175 600 160 S 720 115 720 70",
    from: [90, 420],
    to: [720, 70],
    fromLabel: "Chacao",
    toLabel: "Altamira",
    ground: "#e6ece8",
    remaining: { stroke: "#2f8cff", width: 5, dash: "1 11", opacity: 0.75 },
    label: { bg: "#ffffff", ink: INK },
  },
  camion: {
    route: "M70 420 C 200 432 232 330 330 310 C 450 286 430 170 540 150 C 640 132 690 120 730 70",
    from: [70, 420],
    to: [730, 70],
    fromLabel: "Valencia",
    toLabel: "Caracas",
    ground: "#f1e6cc",
    remaining: { stroke: "#ffffff", width: 3, dash: "10 12", opacity: 0.9 },
    label: { bg: "#ffffff", ink: INK },
  },
};

function Traffic({ paths, reduced, shape = "dot" }: { paths: { d: string; dur: number; color: string; begin?: number; reverse?: boolean }[]; reduced: boolean; shape?: "dot" | "car" }) {
  if (reduced) return null;
  return (
    <g>
      {paths.map((t, i) => (
        <g key={i}>
          {shape === "dot" ? (
            <>
              <circle r="7" fill={t.color} opacity=".18" />
              <circle r="2.4" fill={t.color} />
            </>
          ) : (
            <rect x="-6" y="-3.5" width="12" height="7" rx="2.5" fill={t.color} stroke={INK} strokeWidth="1" />
          )}
          <animateMotion
            dur={`${t.dur}s`}
            begin={`-${t.begin ?? 0}s`}
            repeatCount="indefinite"
            path={t.d}
            rotate="auto"
            {...(t.reverse ? { keyPoints: "1;0", keyTimes: "0;1", calcMode: "linear" } : {})}
          />
        </g>
      ))}
    </g>
  );
}

function CityGround({ reduced }: { reduced: boolean }) {
  return (
    <g>
      <rect x="-200" y="-200" width={W + 400} height={H + 400} fill="#0b1411" />
      {CITY.blocks.map((b, i) =>
        b.park ? (
          <g key={i}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="10" fill="#10271c" />
            {b.trees.map((t, j) => (
              <circle key={j} cx={t.x} cy={t.y} r={t.r} fill="#16462f" />
            ))}
          </g>
        ) : (
          <g key={i}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="8" fill="#121d19" />
            {b.parts.map((p, j) => (
              <g key={j}>
                <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="4" fill={p.fill} />
                <rect x={p.x + 5} y={p.y + 5} width={Math.max(0, p.w - 10)} height={Math.max(0, p.h - 10)} rx="2" fill="none" stroke="#2a3b33" strokeWidth="1" />
              </g>
            ))}
            {b.lights.map((l, j) => (
              <rect key={j} x={l.x} y={l.y} width="3" height="3" fill={l.c} opacity=".75" />
            ))}
          </g>
        ),
      )}
      {CITY.Y.slice(1, -1).map((y) => (
        <path key={`h${y}`} d={`M-100 ${y} H${W + 100}`} stroke="#1c2d26" strokeWidth="1.5" strokeDasharray="10 12" />
      ))}
      {CITY.X.slice(1, -1).map((x) => (
        <path key={`v${x}`} d={`M${x} -100 V${H + 100}`} stroke="#1c2d26" strokeWidth="1.5" strokeDasharray="10 12" />
      ))}
      {CITY.X.slice(1, -1).flatMap((x) =>
        CITY.Y.slice(1, -1).map((y) => (
          <g key={`l${x}-${y}`}>
            <circle cx={x + 13} cy={y - 13} r="10" fill="#ffd84d" opacity=".06" />
            <circle cx={x + 13} cy={y - 13} r="1.6" fill="#ffd84d" opacity=".8" />
          </g>
        )),
      )}
      <text x="96" y="236" fill="#22362d" fontFamily="Poppins, sans-serif" fontWeight="800" fontSize="22" letterSpacing="6">
        CHACAO
      </text>
      <text x="640" y="250" fill="#22362d" fontFamily="Poppins, sans-serif" fontWeight="800" fontSize="22" letterSpacing="6">
        ALTAMIRA
      </text>
      <text x="520" y="285" fill="#3b564a" fontSize="10" fontWeight="700" letterSpacing="1">
        AV. FRANCISCO DE MIRANDA
      </text>
      <text x="356" y="165" fill="#3b564a" fontSize="10" fontWeight="700" letterSpacing="1">
        AV. LUIS ROCHE
      </text>
      <Traffic
        reduced={reduced}
        paths={[
          { d: "M-20 60 H820", dur: 9, color: "#ffd84d" },
          { d: "M-20 60 H820", dur: 9, color: "#ffd84d", begin: 4.5 },
          { d: "M820 410 H-20", dur: 11, color: "#ff6b6b" },
          { d: "M330 -20 V500", dur: 8, color: "#ffd84d", begin: 2 },
          { d: "M740 500 V-20", dur: 10, color: "#ff6b6b", begin: 3 },
          { d: "M-20 170 H820", dur: 13, color: "#9ad7ff", begin: 6 },
          { d: "M820 290 H-20", dur: 12, color: "#ffd84d", begin: 1 },
        ]}
      />
    </g>
  );
}

function SuburbGround({ reduced }: { reduced: boolean }) {
  return (
    <g>
      <rect x="-200" y="-200" width={W + 400} height={H + 400} fill="#e3eae5" />
      {SUBURB.blocks.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="12" fill="#f8fbf9" stroke="#d6dfd9" strokeWidth="1.5" />
          {b.houses.map((h, j) => (
            <rect key={j} x={h.x} y={h.y} width={h.w} height={h.h} rx="4" fill={h.fill} stroke="#cfd9d2" strokeWidth="1.2" />
          ))}
          {b.trees.map((t, j) => (
            <circle key={j} cx={t.x} cy={t.y} r={t.r} fill="#b7e4c7" stroke="#9fd6b3" strokeWidth="1" />
          ))}
        </g>
      ))}
      <rect x="116" y="100" width="290" height="108" rx="40" fill="#c4ebd1" stroke="#a7dcb9" strokeWidth="2" />
      <path d="M140 180 C 200 130 300 190 380 128" fill="none" stroke="#eaf8ef" strokeWidth="4" strokeDasharray="2 7" strokeLinecap="round" />
      {SUBURB.parkTrees.map((t, j) => (
        <circle key={j} cx={t.x} cy={t.y} r={t.r} fill="#8fd3a8" stroke="#6fc18f" strokeWidth="1.2" />
      ))}
      <text x="261" y="158" textAnchor="middle" fill="#2f7d50" fontSize="12" fontWeight="800" letterSpacing="1.5">
        PARQUE DEL ESTE
      </text>
      <path d="M480 330 C 500 280 600 272 652 302 C 722 342 700 422 630 432 C 560 442 470 402 480 330 Z" fill="#cde6fb" stroke="#a9cff2" strokeWidth="3" />
      <path d="M540 350 q10 -6 20 0 t20 0 M580 380 q10 -6 20 0 t20 0 M520 400 q10 -6 20 0 t20 0" fill="none" stroke="#a9cff2" strokeWidth="2" strokeLinecap="round" />
      <text x="40" y="470" fill="#c7d2cb" fontFamily="Poppins, sans-serif" fontWeight="800" fontSize="24" letterSpacing="6">
        CHACAO
      </text>
      <text x="470" y="40" fill="#c7d2cb" fontFamily="Poppins, sans-serif" fontWeight="800" fontSize="24" letterSpacing="6">
        ALTAMIRA
      </text>
      <Traffic
        reduced={reduced}
        shape="car"
        paths={[
          { d: "M-20 220 H820", dur: 12, color: "#ffffff" },
          { d: "M820 90 H-20", dur: 14, color: "#ff6b6b", begin: 3 },
          { d: "M420 -20 V500", dur: 10, color: "#ffd84d", begin: 5 },
          { d: "M740 500 V-20", dur: 11, color: "#ffffff", begin: 2 },
          { d: "M-20 350 H820", dur: 15, color: "#9ad7ff", begin: 7 },
        ]}
      />
    </g>
  );
}

function HighwayGround({ uid, reduced }: { uid: string; reduced: boolean }) {
  return (
    <g>
      <defs>
        <pattern id={`rows-${uid}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="8" height="8" fill="#e3ecc0" />
          <rect width="3" height="8" fill="#d5e2a6" />
        </pattern>
        <pattern id={`rows2-${uid}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
          <rect width="8" height="8" fill="#f0e2b4" />
          <rect width="3" height="8" fill="#e6d296" />
        </pattern>
      </defs>
      <rect x="-200" y="-200" width={W + 400} height={H + 400} fill="#f1e6cc" />
      {HILLS.map((h, i) => (
        <g key={i} transform={`translate(${h.x} ${h.y}) rotate(${h.rot})`}>
          {[1, 0.78, 0.58, 0.4, 0.22].map((k, j) => (
            <ellipse key={j} rx={h.rx * k} ry={h.ry * k} fill={HILL_FILLS[j]} stroke="#cdb682" strokeWidth=".8" opacity=".9" />
          ))}
        </g>
      ))}
      <rect x="470" y="330" width="110" height="70" rx="6" transform="rotate(-8 525 365)" fill={`url(#rows-${uid})`} />
      <rect x="215" y="196" width="92" height="58" rx="6" transform="rotate(12 261 225)" fill={`url(#rows2-${uid})`} />
      <rect x="560" y="18" width="120" height="66" rx="6" transform="rotate(-4 620 51)" fill={`url(#rows-${uid})`} />
      <rect x="40" y="40" width="70" height="56" rx="6" transform="rotate(8 75 68)" fill={`url(#rows2-${uid})`} />
      <path data-river d={RIVER} fill="none" stroke="#a8d3ef" strokeWidth="24" strokeLinecap="round" />
      <path d={RIVER} fill="none" stroke="#c6e5f8" strokeWidth="14" strokeLinecap="round" />
      {[
        [40, 440],
        [58, 452],
        [92, 448],
        [104, 432],
        [36, 404],
        [118, 404],
      ].map(([x, y], i) => (
        <rect key={`o${i}`} x={x! - 7} y={y! - 6} width="14" height="12" rx="2" fill="#fff4dc" stroke="#cdb682" strokeWidth="1" />
      ))}
      {[
        [708, 40],
        [752, 46],
        [760, 78],
        [700, 96],
        [744, 102],
        [774, 60],
        [724, 20],
      ].map(([x, y], i) => (
        <rect key={`d${i}`} x={x! - 8} y={y! - 6} width="16" height="12" rx="2" fill="#fff4dc" stroke="#cdb682" strokeWidth="1" />
      ))}
      <text x="24" y="474" fill="#a07f3e" fontFamily="Poppins, sans-serif" fontWeight="800" fontSize="14" letterSpacing="4">
        VALENCIA
      </text>
      <text x="676" y="132" fill="#a07f3e" fontFamily="Poppins, sans-serif" fontWeight="800" fontSize="14" letterSpacing="4">
        CARACAS
      </text>
      {!reduced && (
        <path d={RIVER} fill="none" stroke="#ffffff" strokeWidth="2" strokeDasharray="6 26" opacity=".7">
          <animate attributeName="stroke-dashoffset" from="0" to="-64" dur="3s" repeatCount="indefinite" />
        </path>
      )}
    </g>
  );
}

/** The road under the route, for the environments that draw one. */
function Road({ vehicle, d, uid, bridge }: { vehicle: Vehicle; d: string; uid: string; bridge: { x: number; y: number; a: number } | null }) {
  if (vehicle === "carro")
    return (
      <g>
        <path d={d} fill="none" stroke="#cfd9d3" strokeWidth="34" strokeLinecap="round" />
        <path d={d} fill="none" stroke="#ffffff" strokeWidth="28" strokeLinecap="round" />
        <path d={d} fill="none" stroke="#f2d27a" strokeWidth="2" strokeDasharray="14 12" />
      </g>
    );
  if (vehicle === "camion")
    return (
      <g>
        {bridge && (
          <g transform={`translate(${bridge.x} ${bridge.y}) rotate(${bridge.a})`}>
            <rect x="-30" y="-17" width="60" height="34" rx="3" fill="#e9dcc0" stroke="#b39a66" strokeWidth="2" />
          </g>
        )}
        <path d={d} fill="none" stroke="#2c302d" strokeWidth="21" strokeLinecap="round" />
        <path d={d} fill="none" stroke="#474d49" strokeWidth="16" strokeLinecap="round" />
        <text dy="-16" fill="#8a6a2c" fontSize="10" fontWeight="800" letterSpacing="2">
          <textPath href={`#route-${uid}`} startOffset="12%">
            AUTOPISTA REGIONAL DEL CENTRO
          </textPath>
        </text>
      </g>
    );
  return <path d={d} fill="none" stroke="#1a2b24" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />;
}

function Label({ x, y, text, bg, ink, dx = 18, dy = -30, left = false }: { x: number; y: number; text: string; bg: string; ink: string; dx?: number; dy?: number; left?: boolean }) {
  const w = text.length * 6.6 + 20;
  return (
    <g transform={`translate(${left ? x - dx - w : x + dx} ${y + dy})`}>
      <rect width={w} height="24" rx="12" fill={bg} stroke={INK} strokeOpacity=".12" />
      <text x={w / 2} y="16" textAnchor="middle" fill={ink} fontSize="11.5" fontWeight="700">
        {text}
      </text>
    </g>
  );
}

/**
 * The live route: the vehicle moves along the road in real time, the
 * travelled part lights up, and in follow mode the camera rides along.
 */
export function RouteMap({ s, follow = false, compact = false, className = "" }: { s: Shipment; follow?: boolean; compact?: boolean; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const reduced = useReducedMotion();
  const env = ENVS[s.vehicle];
  const v = VEHICLES[s.vehicle];
  const route = routeOf(s);
  const routeRef = useRef<SVGPathElement>(null);
  const doneRef = useRef<SVGPathElement>(null);
  const glowRef = useRef<SVGPathElement>(null);
  const camRef = useRef<SVGGElement>(null);
  const carRef = useRef<SVGGElement>(null);
  const flipRef = useRef<SVGGElement>(null);
  const arrowRef = useRef<SVGGElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const live = useRef({ s, follow });
  live.current = { s, follow };
  const [geo, setGeo] = useState<{ len: number; km: { x: number; y: number; label: string }[]; bridge: { x: number; y: number; a: number } | null }>({ len: 1200, km: [], bridge: null });

  // Measure the road once: its length, kilometre posts and where it crosses the river.
  useLayoutEffect(() => {
    const path = routeRef.current;
    if (!path) return;
    const len = path.getTotalLength();
    const at = (f: number) => path.getPointAtLength(f * len);
    const km =
      s.vehicle === "camion"
        ? [0.22, 0.45, 0.68, 0.88].map((f) => {
            const p = at(f);
            return { x: p.x, y: p.y, label: `km ${Math.round(route.km * f)}` };
          })
        : [];
    let bridge: { x: number; y: number; a: number } | null = null;
    const river = svgRef.current?.querySelector<SVGPathElement>("[data-river]");
    if (river) {
      const rl = river.getTotalLength();
      const rp = Array.from({ length: 160 }, (_, i) => river.getPointAtLength((i / 159) * rl));
      let best = Infinity;
      for (let i = 1; i < 200; i++) {
        const p = at(i / 200);
        for (const q of rp) {
          const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
          if (d < best) {
            best = d;
            const n = at(Math.min(1, i / 200 + 0.01));
            bridge = { x: p.x, y: p.y, a: (Math.atan2(n.y - p.y, n.x - p.x) * 180) / Math.PI };
          }
        }
      }
    }
    setGeo({ len, km, bridge });
  }, [s.vehicle, route.km]);

  useEffect(() => {
    const path = routeRef.current;
    if (!path) return;
    const len = path.getTotalLength();
    const cam = { x: W / 2, y: H / 2, z: 1 };
    const bb = path.getBBox();
    // The zoom that shows the whole route, whatever the shape of the container.
    const fit = () => {
      const el = svgRef.current;
      const asp = el ? el.clientWidth / Math.max(1, el.clientHeight) : W / H;
      const visW = asp < W / H ? H * asp : W;
      const visH = asp < W / H ? H : W / asp;
      // Extra room on top, where the map's controls sit.
      const z = Math.min(visW / (bb.width + 170), visH / (bb.height + 230), 1.3);
      return { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 - 40 / z, z };
    };
    let first = true;
    let raf = 0;
    const tick = () => {
      const { s: cur, follow: fol } = live.current;
      const r = roadOf(progressOf(cur));
      const pt = path.getPointAtLength(r * len);
      const a = path.getPointAtLength(Math.max(0, Math.min(len, r * len + (r >= 1 ? -2 : 2))));
      let ang = Math.atan2(a.y - pt.y, a.x - pt.x);
      if (r >= 1) ang += Math.PI;
      carRef.current?.setAttribute("transform", `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)})`);
      carRef.current?.setAttribute("opacity", r >= 1 ? "0" : "1");
      arrowRef.current?.setAttribute("transform", `rotate(${((ang * 180) / Math.PI).toFixed(1)})`);
      flipRef.current?.setAttribute("transform", Math.cos(ang) < -0.2 ? "scale(-1 1)" : "");
      const off = String(len * (1 - r));
      if (doneRef.current) doneRef.current.style.strokeDashoffset = off;
      if (glowRef.current) glowRef.current.style.strokeDashoffset = off;
      if (compact) {
        const f = fit();
        camRef.current?.setAttribute("transform", `translate(${W / 2} ${H / 2}) scale(${f.z.toFixed(4)}) translate(${(-f.x).toFixed(2)} ${(-f.y).toFixed(2)})`);
      } else {
        const target = fol ? { x: pt.x, y: pt.y, z: 2 } : fit();
        const k = first || reduced ? 1 : 0.06;
        cam.x += (target.x - cam.x) * k;
        cam.y += (target.y - cam.y) * k;
        cam.z += (target.z - cam.z) * k;
        const hw = W / 2 / cam.z;
        const hh = H / 2 / cam.z;
        // Keep the camera inside the map when zoomed in; zoomed out, just centre it.
        const cx = fol ? Math.min(W - hw, Math.max(hw, cam.x)) : cam.x;
        const cy = fol ? Math.min(H - hh, Math.max(hh, cam.y)) : cam.y;
        camRef.current?.setAttribute("transform", `translate(${W / 2} ${H / 2}) scale(${cam.z.toFixed(4)}) translate(${(-cx).toFixed(2)} ${(-cy).toFixed(2)})`);
      }
      first = false;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [compact, reduced, s.vehicle]);

  const [fx, fy] = env.from;
  const [tx, ty] = env.to;
  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className={`block h-full w-full ${className}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={tt("Mapa del recorrido de {0} a {1}", route.from, route.to)}>
      <rect width={W} height={H} fill={env.ground} />
      <g ref={camRef}>
        {s.vehicle === "moto" ? <CityGround reduced={reduced} /> : s.vehicle === "carro" ? <SuburbGround reduced={reduced} /> : <HighwayGround uid={uid} reduced={reduced} />}
        <Road vehicle={s.vehicle} d={env.route} uid={uid} bridge={geo.bridge} />
        <path
          id={`route-${uid}`}
          ref={routeRef}
          d={env.route}
          fill="none"
          stroke={env.remaining.stroke}
          strokeWidth={env.remaining.width}
          strokeDasharray={env.remaining.dash}
          strokeLinecap="round"
          opacity={env.remaining.opacity}
        />
        {s.vehicle === "camion" && (
          <Traffic
            reduced={reduced}
            shape="car"
            paths={[
              { d: env.route, dur: 16, color: "#ffffff", reverse: true },
              { d: env.route, dur: 16, color: "#ff6b6b", reverse: true, begin: 8 },
              { d: env.route, dur: 22, color: "#9ad7ff", begin: 11 },
            ]}
          />
        )}
        <path
          ref={glowRef}
          d={env.route}
          fill="none"
          stroke={v.accent}
          strokeWidth={s.vehicle === "camion" ? 18 : 16}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity=".22"
          style={{ strokeDasharray: geo.len, strokeDashoffset: geo.len }}
        />
        <path
          ref={doneRef}
          d={env.route}
          fill="none"
          stroke={v.accent}
          strokeWidth={s.vehicle === "camion" ? 6 : 6}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ strokeDasharray: geo.len, strokeDashoffset: geo.len }}
        />
        {compact && (
          <path
            d={env.route}
            fill="none"
            stroke={v.accent}
            strokeWidth="3"
            strokeLinecap="round"
            className="draw"
            opacity=".9"
            style={{ strokeDasharray: geo.len, ["--len" as string]: geo.len } as CSSProperties}
          />
        )}
        {geo.km.map((k) => (
          <g key={k.label} transform={`translate(${k.x} ${k.y})`}>
            <rect x="12" y="-26" width={k.label.length * 6 + 12} height="17" rx="5" fill="#2f6b3f" stroke="#fff" strokeWidth="1.5" />
            <text x={18} y="-13.5" fill="#fff" fontSize="10" fontWeight="800">
              {k.label}
            </text>
          </g>
        ))}

        {/* origin: the store */}
        <g transform={`translate(${fx} ${fy})`}>
          <circle r="20" fill={v.accent} opacity=".18" />
          <circle r="15" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <path d="M-8 -2 h16 v9 h-16z" fill={v.accent} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M-9.5 -2 l2.5 -6 h14 l2.5 6z" fill={INK} />
          <path d="M-2 7 v-5 h4 v5" fill="#fff" stroke={INK} strokeWidth="1.4" />
        </g>
        <Label x={fx} y={fy} text={route.merchant} bg={env.label.bg} ink={env.label.ink} dx={22} dy={-14} />

        {/* destination: home */}
        <g transform={`translate(${tx} ${ty})`}>
          {!reduced && <circle r="12" fill={v.accent} className="ping" />}
          <ellipse cy="2" rx="9" ry="3.5" fill={INK} opacity=".25" />
          <path d="M0 0 C -14 -16 -16 -22 -16 -28 a16 16 0 1 1 32 0 C 16 -22 14 -16 0 0 Z" fill={INK} stroke="#fff" strokeWidth="2.5" />
          <path d="M-7 -26 l7 -6 l7 6 v8 h-14 z" fill={v.accent} />
        </g>
        <Label x={tx} y={ty} text={tt("Tú · {0}", env.toLabel)} bg={INK} ink="#ffffff" dx={22} dy={-44} left />

        {/* the vehicle */}
        <g ref={carRef} transform={`translate(${fx} ${fy})`}>
          <ellipse cy="19" rx="17" ry="4.5" fill={INK} opacity=".22" />
          {!reduced && <circle r="24" fill={v.accent} opacity=".35" className="ping" />}
          <g ref={arrowRef}>
            <path d="M33 0 L24 -7 L24 7 Z" fill={v.accent} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          </g>
          <circle r="21" fill="#fff" stroke={v.accent} strokeWidth="4" />
          <g ref={flipRef}>
            <svg x="-17" y="-12" width="34" height="21" viewBox="0 0 160 100" overflow="visible">
              <VehicleShapes vehicle={s.vehicle} />
            </svg>
          </g>
        </g>
      </g>
      {s.vehicle === "camion" && !reduced && (
        <g pointerEvents="none">
          {[
            { y: 70, dur: 46, begin: 0, s: 1 },
            { y: 250, dur: 62, begin: 24, s: 1.3 },
            { y: 390, dur: 54, begin: 40, s: 0.9 },
          ].map((c, i) => (
            <g key={i} className="drift" style={{ animationDuration: `${c.dur}s`, animationDelay: `-${c.begin}s` }}>
              <g transform={`translate(0 ${c.y}) scale(${c.s})`}>
                <g transform="translate(26 34)" opacity=".07" fill={INK}>
                  <circle r="18" />
                  <circle cx="20" cy="-6" r="22" />
                  <circle cx="44" cy="2" r="16" />
                </g>
                <g fill="#ffffff" opacity=".6">
                  <circle r="18" />
                  <circle cx="20" cy="-6" r="22" />
                  <circle cx="44" cy="2" r="16" />
                  <rect x="0" y="0" width="44" height="18" />
                </g>
              </g>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The tracker: one card whose whole skin follows the vehicle.
// ---------------------------------------------------------------------------

type Skin = { card: string; sub: string; tile: string; panel: string; glass: string; track: string; chip: string; dark: boolean };
export const SKIN: Record<Vehicle, Skin> = {
  moto: {
    card: "bg-ink text-white",
    sub: "text-white/60",
    tile: "bg-white/[0.06]",
    panel: "bg-white/[0.05] ring-1 ring-white/10",
    glass: "bg-ink/75 text-white ring-1 ring-white/10",
    track: "bg-white/12",
    chip: "bg-white/10 text-white",
    dark: true,
  },
  carro: {
    card: "bg-[linear-gradient(180deg,#e3f1fd_0%,#ffffff_220px)] text-ink ring-1 ring-[#d6e7f8]",
    sub: "text-slate",
    tile: "bg-white ring-1 ring-[#d6e7f8]",
    panel: "bg-white ring-1 ring-[#dbe8f5]",
    glass: "bg-white/90 text-ink ring-1 ring-black/5",
    track: "bg-[#dbe8f5]",
    chip: "bg-white text-sky-ink ring-1 ring-[#cfe3f7]",
    dark: false,
  },
  camion: {
    card: "bg-[linear-gradient(180deg,#fff1dc_0%,#fffaf2_220px)] text-ink ring-1 ring-[#f1e0bf]",
    sub: "text-[#7a6440]",
    tile: "bg-white ring-1 ring-[#f1e0bf]",
    panel: "bg-white ring-1 ring-[#f1e0bf]",
    glass: "bg-[#fffaf2]/92 text-ink ring-1 ring-black/5",
    track: "bg-[#f1e0bf]",
    chip: "bg-white text-[#9a5b00] ring-1 ring-[#f1e0bf]",
    dark: false,
  },
};

const STAGE_ICON = (v: Vehicle): AppIcon[] => [Check, IconPackage, IconHandshake, VEHICLE_ICON[v], IconHouse];

function Kicker({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-[11.5px] font-extrabold uppercase tracking-[0.14em] ${className}`}>{children}</p>;
}

export function ShipmentTracker({ s, owner, now }: { s: Shipment; owner: string; now: number }) {
  const { notify } = useFundora();
  const v = VEHICLES[s.vehicle];
  const skin = SKIN[s.vehicle];
  const p = progressOf(s, now);
  const st = stageOf(p);
  const done = p >= 1;
  const moving = !done && p >= DEPART;
  const courier = courierOf(s);
  const route = routeOf(s);
  const [follow, setFollow] = useState(true);
  const stage = STAGES[st]!;
  const stageBody = tt(stage.body, st === 1 ? route.merchant : courier.name);
  const icons = STAGE_ICON(s.vehicle);

  const copy = () => {
    void navigator.clipboard?.writeText(s.id);
    notify({ tone: "success", title: tt("Código copiado"), body: s.id });
  };
  const skip = () => updateShipment(owner, s.id, { createdAt: s.createdAt - s.durationMs * 0.2 });

  return (
    <section className={`overflow-hidden rounded-[2rem] ${skin.card}`} aria-label={tt("Seguimiento de {0}", s.name)}>
      <div className="px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className={`grid h-14 w-[78px] shrink-0 place-items-center rounded-2xl sm:h-[68px] sm:w-[96px] ${skin.tile}`}>
            <VehicleArt vehicle={s.vehicle} moving={moving} className="h-[44px] w-[70px] sm:h-[54px] sm:w-[86px]" />
          </div>
          <div className="min-w-0 flex-1">
            <Kicker className={skin.sub}>{tt("{0} · {1}", v.name, v.env)}</Kicker>
            <h2 className="mt-0.5 truncate font-display text-[19px] font-bold leading-tight tracking-tight sm:text-[24px]">{s.name}</h2>
          </div>
          <div className="shrink-0 text-right">
            <p className={`text-[12px] font-semibold sm:text-[12.5px] ${skin.sub}`}>{done ? tt("Llegó a las") : tt("Llega en")}</p>
            <p className="tabular whitespace-nowrap font-display text-[24px] font-bold leading-none tracking-tight sm:text-[36px]" style={{ color: skin.dark ? v.accent : undefined }}>
              {done ? clock(stageTime(s, 1)) : etaText(s, now)}
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] sm:ml-[112px] sm:mt-1 sm:text-[12.5px]">
          <button onClick={copy} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 font-mono font-bold ${skin.chip}`} aria-label={tt("Copiar código de seguimiento")}>
            {s.id} <Copy size={13} />
          </button>
          <span className={`whitespace-nowrap rounded-full px-3 py-1 font-semibold ${skin.chip}`}>{tt("Envío simulado · tiempo acelerado")}</span>
        </div>
      </div>

      <div className="relative mx-3 mt-4 aspect-[4/5] overflow-hidden rounded-[1.6rem] sm:mx-4 sm:mt-5 sm:aspect-[16/9]">
        <RouteMap s={s} follow={follow && !done} />
        <div className={`absolute left-3 top-3 max-w-[70%] rounded-2xl px-3.5 py-2.5 shadow-lg backdrop-blur sm:left-4 sm:top-4 sm:max-w-[300px] ${skin.glass}`} aria-live="polite">
          <p className="flex items-center gap-2 text-[14px] font-bold leading-tight sm:text-[15px]">
            {!done && <span className="relative flex h-2.5 w-2.5 shrink-0"><span className="ping absolute inset-0 rounded-full" style={{ background: v.accent }} /><span className="relative h-2.5 w-2.5 rounded-full" style={{ background: v.accent }} /></span>}
            {stage.title}
          </p>
          <p className="mt-0.5 hidden text-[12.5px] opacity-75 sm:block">{stageBody}</p>
          <div className="mt-2 h-1.5 w-36 overflow-hidden rounded-full sm:w-52" style={{ background: skin.dark ? "rgba(255,255,255,.14)" : "rgba(14,19,17,.08)" }}>
            <div className={`h-full rounded-full ${moving ? "live-bar" : ""}`} style={{ width: `${Math.round(p * 100)}%`, backgroundColor: v.accent, transition: "width 1s linear" }} />
          </div>
        </div>
        <div className="absolute right-3 top-3 flex flex-col items-end gap-2 sm:right-4 sm:top-4">
          {!done && (
            <div className={`flex rounded-full p-1 shadow-lg backdrop-blur ${skin.glass}`} role="group" aria-label={tt("Vista del mapa")}>
              <button onClick={() => setFollow(true)} aria-pressed={follow} aria-label={tt("Seguir")} className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold transition ${follow ? "bg-neon text-ink" : "opacity-70 hover:opacity-100"}`}>
                <IconMapPin size={14} /> <span className="hidden sm:inline">{tt("Seguir")}</span>
              </button>
              <button onClick={() => setFollow(false)} aria-pressed={!follow} aria-label={tt("Ruta completa")} className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold transition ${!follow ? "bg-neon text-ink" : "opacity-70 hover:opacity-100"}`}>
                <Compass size={14} /> <span className="hidden sm:inline">{tt("Ruta completa")}</span>
              </button>
            </div>
          )}
          {!done && (
            <button onClick={skip} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold shadow-lg backdrop-blur transition hover:brightness-110 ${skin.glass}`}>
              <FastForward size={14} /> {tt("Adelantar")}
            </button>
          )}
        </div>
        {done && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-ink/25">
            <div className="pop flex flex-col items-center rounded-[1.6rem] bg-white px-7 py-5 text-center text-ink shadow-2xl">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-neon">
                <Check size={30} weight="bold" />
              </span>
              <p className="mt-2 font-display text-[22px] font-bold tracking-tight">{tt("¡Entregado!")}</p>
              <p className="text-[13px] text-slate">{tt("{0} lo dejó en tu puerta.", courier.name)}</p>
            </div>
          </div>
        )}
      </div>

      <ol className="grid grid-cols-5 gap-1 px-3 pt-6 sm:px-6">
        {STAGES.map((stg, i) => {
          const reached = i <= st;
          const current = i === st && !done;
          const Icon = icons[i]!;
          const prev = STAGES[i - 1];
          const fill = prev ? Math.min(1, Math.max(0, (p - prev.at) / (stg.at - prev.at))) : 0;
          return (
            <li key={stg.id} className="relative flex flex-col items-center text-center">
              {prev && (
                <span className={`absolute right-1/2 top-5 h-1 w-full -translate-y-1/2 rounded-full ${skin.track}`} aria-hidden>
                  <span className="block h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${fill * 100}%`, background: v.accent }} />
                </span>
              )}
              <span
                className={`relative z-10 grid h-10 w-10 place-items-center rounded-full transition ${reached ? "" : skin.track} ${current ? "ring-4" : ""}`}
                style={{ background: reached ? v.accent : undefined, color: reached ? v.onAccent : undefined, ["--tw-ring-color" as string]: `${v.accent}40` } as CSSProperties}
              >
                <Icon size={19} weight={reached ? "fill" : "regular"} className={reached ? "" : skin.sub} />
              </span>
              <span className={`mt-2 text-[11.5px] font-bold leading-tight sm:text-[13px] ${reached ? "" : skin.sub}`}>{stg.title}</span>
              <span className={`tabular mt-0.5 text-[11px] sm:text-[12px] ${skin.sub}`}>{current ? tt("Ahora") : reached ? clock(stageTime(s, stg.at)) : " "}</span>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-3 p-3 pt-6 sm:grid-cols-3 sm:p-6">
        <div className={`rounded-[1.4rem] p-4 ${skin.panel}`}>
          <Kicker className={skin.sub}>{tt("Tu repartidor")}</Kicker>
          <div className="mt-3 flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full font-display text-[16px] font-bold" style={{ background: v.accent, color: v.onAccent }}>
              {courier.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold">{courier.name}</p>
              <p className={`flex items-center gap-1 text-[12.5px] ${skin.sub}`}>
                <IconStar size={13} weight="fill" className="text-[#f5b400]" /> {tt("{0} · {1} entregas", courier.rating, courier.trips)}
              </p>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[13px]">
            <dt className={skin.sub}>{tt("Vehículo")}</dt>
            <dd className="text-right font-semibold">{v.model}</dd>
            <dt className={skin.sub}>{tt("Placa")}</dt>
            <dd className="text-right">
              <span className="rounded-md border-2 border-current px-1.5 py-px font-mono text-[12px] font-bold tracking-wider">{courier.plate}</span>
            </dd>
          </dl>
        </div>

        <div className={`rounded-[1.4rem] p-4 ${skin.panel}`}>
          <Kicker className={skin.sub}>{tt("Tu paquete")}</Kicker>
          <div className="mt-3 flex items-center gap-3">
            <ProductPhoto image={s.image} className="h-12 w-12 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-bold">{s.name}</p>
              <p className={`text-[12.5px] ${skin.sub}`}>{tt("{0} · {1} kg", v.size, kg(s.weightKg))}</p>
            </div>
          </div>
          <div className="mt-3 flex items-stretch gap-2.5 text-[12.5px]">
            <span className="flex flex-col items-center py-1" aria-hidden>
              <span className="h-2 w-2 rounded-full" style={{ background: v.accent }} />
              <span className="my-0.5 w-px flex-1 border-l-2 border-dashed opacity-30" />
              <span className="h-2 w-2 rounded-full bg-current" />
            </span>
            <span className="flex min-w-0 flex-col gap-1.5">
              <span className="truncate">
                <span className={skin.sub}>{tt("Desde")}</span> <b>{route.from}</b>
              </span>
              <span className="truncate">
                <span className={skin.sub}>{tt("Hasta")}</span> <b>{route.to}</b> · {tt("{0} km", route.km.toFixed(1))}
              </span>
            </span>
          </div>
        </div>

        <div className={`rounded-[1.4rem] p-4 ${skin.panel}`}>
          {done ? (
            <Rating s={s} owner={owner} courier={courier.name} skin={skin} />
          ) : (
            <>
              <Kicker className={skin.sub}>{tt("Código de entrega")}</Kicker>
              <div className="mt-3 flex gap-1.5">
                {s.pin.split("").map((d, i) => (
                  <span key={i} className="tabular grid h-12 w-11 place-items-center rounded-xl font-display text-[24px] font-bold" style={{ background: v.accentSoft, color: INK }}>
                    {d}
                  </span>
                ))}
              </div>
              <p className={`mt-2.5 text-[12.5px] leading-snug ${skin.sub}`}>{tt("Dáselo al repartidor solo cuando tengas el paquete en tus manos.")}</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Rating({ s, owner, courier, skin }: { s: Shipment; owner: string; courier: string; skin: Skin }) {
  const [hover, setHover] = useState(0);
  const value = hover || s.rating || 0;
  return (
    <>
      <Kicker className={skin.sub}>{tt("¿Cómo estuvo tu entrega?")}</Kicker>
      <div className="mt-3 flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onMouseEnter={() => setHover(n)}
            onClick={() => updateShipment(owner, s.id, { rating: n })}
            aria-label={tt("{0} estrellas", n)}
            aria-pressed={s.rating === n}
            className="grid h-11 w-11 place-items-center rounded-xl transition hover:scale-110"
          >
            <IconStar size={28} weight={n <= value ? "fill" : "regular"} style={{ color: n <= value ? "#f5b400" : undefined }} className={n <= value ? "" : skin.sub} />
          </button>
        ))}
      </div>
      <p className={`mt-2 text-[12.5px] leading-snug ${skin.sub}`}>
        {s.rating ? tt("¡Gracias! Le diste {0} estrellas a {1}.", s.rating, courier) : tt("Tu opinión ayuda a {0} y a los comercios.", courier)}
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------
// After checkout: a short animated sequence that packs the order, picks the
// vehicle for its size and sends it on its way, ending on the live map.
// ---------------------------------------------------------------------------

const SCENE_BG: Record<Vehicle, string> = {
  moto: "linear-gradient(180deg,#0b1411 0%,#13261d 100%)",
  carro: "linear-gradient(180deg,#d6ebff 0%,#f3faff 100%)",
  camion: "linear-gradient(180deg,#ffe6bf 0%,#fff6e6 100%)",
};

function Scenery({ vehicle }: { vehicle: Vehicle }) {
  if (vehicle === "moto")
    return (
      <svg viewBox="0 0 600 160" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-[44px] h-[150px] w-full" aria-hidden>
        {[
          [0, 60, 70],
          [64, 30, 50],
          [118, 80, 64],
          [186, 44, 44],
          [234, 10, 70],
          [308, 64, 56],
          [368, 36, 48],
          [420, 76, 70],
          [494, 20, 52],
          [550, 58, 60],
        ].map(([x, y, w], i) => (
          <g key={i}>
            <rect x={x} y={y} width={w} height={160 - y!} fill="#132019" />
            {Array.from({ length: 6 }, (_, j) => (
              <rect key={j} x={x! + 8 + (j % 3) * 14} y={y! + 12 + Math.floor(j / 3) * 18} width="5" height="7" fill={(i + j) % 4 === 0 ? "#1ee38a" : "#ffd84d"} opacity={(i * j) % 3 === 0 ? 0.15 : 0.7} />
            ))}
          </g>
        ))}
        <circle cx="520" cy="-10" r="26" fill="#f6f2d8" opacity=".85" />
      </svg>
    );
  if (vehicle === "carro")
    return (
      <svg viewBox="0 0 600 160" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-[44px] h-[150px] w-full" aria-hidden>
        <circle cx="500" cy="30" r="24" fill="#ffd84d" />
        {[40, 150, 250, 380, 470, 560].map((x, i) => (
          <g key={i}>
            <rect x={x - 3} y="112" width="6" height="48" fill="#5b8a6c" />
            <circle cx={x} cy={104 - (i % 2) * 10} r={24 + (i % 3) * 5} fill={i % 2 ? "#8fd3a8" : "#6fc18f"} />
          </g>
        ))}
        {[90, 300, 420].map((x, i) => (
          <g key={`h${i}`}>
            <rect x={x} y="104" width="58" height="56" fill="#fff" stroke="#cfe0f0" strokeWidth="2" />
            <path d={`M${x - 6} 106 L${x + 29} 78 L${x + 64} 106 Z`} fill={["#ff9f9f", "#9ad7ff", "#ffd27a"][i]} />
            <rect x={x + 22} y="128" width="14" height="32" fill="#cfe0f0" />
          </g>
        ))}
      </svg>
    );
  return (
    <svg viewBox="0 0 600 160" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-[44px] h-[150px] w-full" aria-hidden>
      <circle cx="520" cy="30" r="22" fill="#ffb347" opacity=".85" />
      <path d="M-20 160 L90 50 L170 130 L260 30 L380 160 Z" fill="#e8c98d" />
      <path d="M240 160 L360 60 L450 140 L520 80 L640 160 Z" fill="#dcb575" />
      <path d="M260 30 L238 52 L250 48 L262 56 L272 44 L282 50 Z" fill="#fff6e6" />
      <path d="M-20 160 C 120 130 260 150 400 136 C 500 128 560 140 640 132 V160 Z" fill="#cfe5a8" />
    </svg>
  );
}

const ROAD_BG: Record<Vehicle, string> = { moto: "#16221d", carro: "#cfd9d3", camion: "#474d49" };
const LANE: Record<Vehicle, string> = { moto: "#2d4a3d", carro: "#ffffff", camion: "#ffd84d" };

export function DeliveryLaunch({ s }: { s: Shipment }) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState(reduced ? 3 : 0);
  const [locked, setLocked] = useState(reduced);
  const v = VEHICLES[s.vehicle];
  const skin = SKIN[s.vehicle];
  const pick = (["moto", "carro", "camion"] as Vehicle[]).indexOf(s.vehicle);
  const merchant = routeOf(s).merchant;

  useEffect(() => {
    if (phase >= 3) return;
    const t = window.setTimeout(() => setPhase((n) => n + 1), [2400, 2100, 1900][phase]);
    return () => window.clearTimeout(t);
  }, [phase]);
  useEffect(() => {
    if (phase !== 1) return;
    const t = window.setTimeout(() => setLocked(true), 1150);
    return () => window.clearTimeout(t);
  }, [phase]);

  const steps = [tt("Empacado"), tt("Vehículo"), tt("En marcha"), tt("En vivo")];
  const light = phase >= 2 && !skin.dark;

  return (
    <div className={`relative h-[360px] overflow-hidden rounded-[1.75rem] sm:h-[400px] ${light ? "text-ink" : "text-white"}`} style={{ background: phase >= 2 ? SCENE_BG[s.vehicle] : "#0e1311" }}>
      {/* Phase 0: the order goes into a Fundora box */}
      {phase === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-6">
          <div className="relative h-[190px] w-[220px]">
            <div className="drop-in absolute left-1/2 top-0 z-10 -ml-[56px] h-[112px] w-[112px]">
              <div className="sink h-full w-full">
                <ProductPhoto image={s.image} className="h-full w-full rounded-2xl" eager />
              </div>
            </div>
            <svg viewBox="0 0 220 130" className="absolute bottom-0 z-20 h-[130px] w-[220px]" aria-hidden>
              <path d="M30 44 H190 V120 Q190 126 184 126 H36 Q30 126 30 120 Z" fill="#d9a86c" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <path d="M30 44 H190 L182 58 H38 Z" fill="#c8935a" />
              <rect className="flap-l" x="30" y="34" width="80" height="11" rx="2" fill="#e2b57c" stroke={INK} strokeWidth="2.5" />
              <rect className="flap-r" x="110" y="34" width="80" height="11" rx="2" fill="#e2b57c" stroke={INK} strokeWidth="2.5" />
              <rect className="tape" x="30" y="36.5" width="160" height="6" fill="#1ee38a" />
              <g className="stamp" style={{ transformOrigin: "110px 88px" }}>
                <rect x="62" y="66" width="96" height="42" rx="5" fill="#fff" stroke={INK} strokeWidth="2" />
                <FMark x={70} y={73} s={0.9} />
                <text x="84" y="83" fontSize="9" fontWeight="800" fill={INK} fontFamily="Poppins, sans-serif">
                  FUNDORA
                </text>
                <text x="70" y="100" fontSize="9.5" fontWeight="700" fill={INK} fontFamily="ui-monospace, monospace">
                  {s.id}
                </text>
              </g>
            </svg>
          </div>
          <p className="mt-5 font-display text-[22px] font-bold tracking-tight">{tt("Empacando tu pedido")}</p>
          <p className="mt-1 text-[14px] text-white/60">{tt("{0} lo prepara en una caja Fundora.", merchant)}</p>
        </div>
      )}

      {/* Phase 1: the package size picks the vehicle */}
      {phase === 1 && (
        <div className="fade-slide absolute inset-0 flex flex-col items-center justify-center px-4 pt-6">
          <p className="font-display text-[22px] font-bold tracking-tight">{locked ? tt("Va en {0}", v.name.toLowerCase()) : tt("Midiendo tu paquete…")}</p>
          <p className="mt-1 text-[14px] text-white/60">{tt("{0} · {1} kg", v.size, kg(s.weightKg))}</p>
          <div className="relative mt-6 grid w-full max-w-[540px] grid-cols-3 gap-3">
            {(["moto", "carro", "camion"] as Vehicle[]).map((id, i) => {
              const info = VEHICLES[id];
              const chosen = i === pick;
              return (
                <div
                  key={id}
                  className={`flex flex-col items-center rounded-2xl px-2 pb-3 pt-4 transition duration-500 ${locked && chosen ? "chosen bg-white/[0.12]" : "bg-white/[0.05]"} ${locked && !chosen ? "opacity-30" : ""}`}
                  style={locked && chosen ? { boxShadow: `0 0 0 2px ${info.accent}, 0 18px 40px -18px ${info.accent}` } : undefined}
                >
                  <VehicleArt vehicle={id} className="h-[56px] w-[90px] sm:h-[64px] sm:w-[104px]" moving={locked && chosen} />
                  <p className="mt-2 text-[14px] font-bold">{info.name}</p>
                  <p className="text-[11.5px] text-white/55">{info.capacity}</p>
                </div>
              );
            })}
            {!reduced && (
              <span
                className="scan-pick pointer-events-none absolute inset-y-0 rounded-2xl ring-2 ring-white/70"
                style={{ width: "calc((100% - 24px) / 3)", ["--pick" as string]: `calc(${pick} * (100% + 12px) / 3)`, background: "linear-gradient(180deg, rgba(255,255,255,.10), transparent)" } as CSSProperties}
                aria-hidden
              />
            )}
          </div>
        </div>
      )}

      {/* Phase 2: the scene turns into the vehicle's world and it drives off */}
      {phase === 2 && (
        <div className="reveal-circle absolute inset-0" style={{ background: SCENE_BG[s.vehicle], ["--cx" as string]: `${((pick * 2 + 1) / 6) * 100}%`, ["--cy" as string]: "58%" } as CSSProperties}>
          <Scenery vehicle={s.vehicle} />
          <div className="absolute inset-x-0 bottom-0 h-[48px]" style={{ background: ROAD_BG[s.vehicle] }}>
            <div className="road absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2" style={{ backgroundImage: `repeating-linear-gradient(90deg, ${LANE[s.vehicle]} 0 48px, transparent 48px 96px)`, backgroundSize: "96px 3px" }} />
          </div>
          <div className="absolute bottom-[26px] left-1/2 w-[250px] -translate-x-1/2 sm:w-[300px]">
            <div className="drive-in relative">
              {[0, 1, 2].map((i) => (
                <span key={i} className="speed absolute h-[3px] rounded-full" style={{ left: -30, top: `${38 + i * 16}%`, width: 60 - i * 12, background: v.accent, animationDelay: `${i * 0.15}s` }} />
              ))}
              <VehicleArt vehicle={s.vehicle} moving className="relative w-full" />
            </div>
          </div>
          <div className="absolute inset-x-0 top-14 text-center">
            <p className="font-display text-[26px] font-bold tracking-tight">{tt("¡En marcha!")}</p>
            <p className={`mt-1 text-[14px] ${skin.dark ? "text-white/65" : "text-ink/60"}`}>{tt("Recorrido por {0}: {1}", v.env.toLowerCase(), routeOf(s).to)}</p>
          </div>
        </div>
      )}

      {/* Phase 3: the live map */}
      {phase === 3 && (
        <div className="fade-slide absolute inset-0">
          <RouteMap s={s} compact />
          <div className={`pointer-events-none absolute inset-x-0 top-0 h-20 ${skin.dark ? "bg-[linear-gradient(180deg,rgba(14,19,17,.92),transparent)]" : "bg-[linear-gradient(180deg,rgba(255,255,255,.9),transparent)]"}`} />
          <div className={`absolute bottom-4 right-4 rounded-2xl px-4 py-3 text-left shadow-xl backdrop-blur ${skin.glass}`}>
            <p className="flex items-center gap-2 text-[12.5px] font-semibold opacity-75">
              <VehicleArt vehicle={s.vehicle} className="h-5 w-8" /> {tt("{0} · llega en", v.name)}
            </p>
            <p className="tabular font-display text-[32px] font-bold leading-none tracking-tight" style={{ color: skin.dark ? v.accent : undefined }}>
              {etaText(s)}
            </p>
            <p className="mt-1.5 font-mono text-[11.5px] font-bold opacity-70">{s.id}</p>
          </div>
        </div>
      )}

      <div className="absolute inset-x-4 top-4 z-30 flex items-center gap-3">
        <ol className="flex flex-1 gap-1.5" aria-label={tt("Progreso del envío")}>
          {steps.map((label, i) => (
            <li key={label} className="flex-1">
              <span className={`block h-1 rounded-full ${light ? "bg-ink/10" : "bg-white/15"}`}>
                <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: i <= phase ? "100%" : "0%", background: v.accent }} />
              </span>
              <span className={`mt-1 hidden text-[11px] font-semibold sm:block ${i === phase ? "" : "opacity-50"}`}>{label}</span>
            </li>
          ))}
        </ol>
        {phase < 3 && (
          <button onClick={() => setPhase(3)} className={`h-8 shrink-0 rounded-full px-3 text-[12.5px] font-bold transition ${light ? "bg-ink/10 hover:bg-ink/15" : "bg-white/10 hover:bg-white/20"}`}>
            {tt("Saltar")}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The home page's live strip, while a package is on the road.
// ---------------------------------------------------------------------------

export function LiveShipmentCard({ s, now, onOpen }: { s: Shipment; now: number; onOpen: () => void }) {
  const v = VEHICLES[s.vehicle];
  const skin = SKIN[s.vehicle];
  const p = progressOf(s, now);
  const st = STAGES[stageOf(p)]!;
  const moving = p >= DEPART && p < 1;
  return (
    <button onClick={onOpen} className={`group flex w-full flex-col gap-3 rounded-[1.75rem] p-4 text-left transition hover:brightness-[1.03] sm:flex-row sm:items-center sm:gap-4 sm:p-5 ${skin.card}`}>
      <span className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
        <span className={`grid h-14 w-[80px] shrink-0 place-items-center rounded-2xl sm:h-[72px] sm:w-[104px] ${skin.tile}`}>
          <VehicleArt vehicle={s.vehicle} moving={moving} className="h-[46px] w-[72px] sm:h-[58px] sm:w-[92px]" />
        </span>
        <span className="min-w-0 flex-1">
          <Kicker className={skin.sub}>{st.title}</Kicker>
          <span className="mt-0.5 block truncate font-display text-[17px] font-bold tracking-tight sm:text-[18px]">{s.name}</span>
          <span className="mt-2 block h-2 overflow-hidden rounded-full" style={{ background: skin.dark ? "rgba(255,255,255,.12)" : "rgba(14,19,17,.08)" }}>
            <span className={`block h-full rounded-full ${moving ? "live-bar" : ""}`} style={{ width: `${Math.round(p * 100)}%`, backgroundColor: v.accent, transition: "width 1s linear" }} />
          </span>
        </span>
      </span>
      <span className="flex items-center justify-between gap-4 sm:justify-end">
        <span className="sm:text-right">
          <span className={`block text-[12px] font-semibold ${skin.sub}`}>{tt("Llega en")}</span>
          <span className="tabular block font-display text-[24px] font-bold leading-none" style={{ color: skin.dark ? v.accent : undefined }}>
            {etaText(s, now)}
          </span>
        </span>
        <span className="grid h-11 w-11 place-items-center rounded-full bg-neon text-ink transition group-hover:translate-x-0.5">
          <ArrowRight size={18} weight="bold" />
        </span>
      </span>
    </button>
  );
}
