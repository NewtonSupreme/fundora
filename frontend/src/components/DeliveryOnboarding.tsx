import { type CSSProperties, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { tt } from "../i18n";
import { isCutout, photo } from "../lib/catalog";
import { courierOf, etaText, progressOf, routeOf, type Shipment, type Vehicle, VEHICLES } from "../lib/delivery";
import { DeliveredSheet, useArrival } from "./Delivered";
import { hasWebGL, LiveMap, preloadMap, VehicleArt, VEHICLE_ICON } from "./Delivery";
import { ArrowLeft, ArrowRight, Check, IconPackage, IconStar, X } from "./icons";

// ---------------------------------------------------------------------------
// After checkout: the delivery as a short full-screen story, one idea per
// screen. The 3D pieces (the vehicle, the sealed box) are rendered once to
// images before they're needed, so the screens themselves only move pictures
// and stay smooth on a phone; the last screen is the live map, from above.
// ---------------------------------------------------------------------------

export type PaidSummary = { paid: string; count: number; each: string; first: string; hash: string };

const INK = "#0e1311";
const PAPER = "#f3f4f2";

const REASON: Record<Vehicle, string> = {
  moto: tt("Por la ciudad, en menos de una hora."),
  carro: tt("Por avenidas, en un par de horas."),
  camion: tt("Entre ciudades, en 1 o 2 días."),
};

/** Time on each screen before it moves on by itself; the map waits. */
const DWELL = [4200, 4600, 4800, 0];

function useReduced() {
  const [r] = useState(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  return r;
}

/** The vehicle and the box as studio renders, made in the background and decoded before use. */
function useRenders(s: Shipment) {
  const [img, setImg] = useState<{ vehicle?: string | false; pack?: string | false }>(() => (hasWebGL() ? {} : { vehicle: false, pack: false }));
  useEffect(() => {
    if (!hasWebGL()) return;
    let live = true;
    const ready = (url: string) => {
      const i = new Image();
      i.src = url;
      return i.decode().then(
        () => url,
        () => url,
      );
    };
    (async () => {
      try {
        const m = await import("./map/studio");
        const vehicle = await m.vehicleShot(s.vehicle).then(ready);
        if (live) setImg((x) => ({ ...x, vehicle }));
        const pack = await m.packShot(s.id).then(ready);
        if (live) setImg((x) => ({ ...x, pack }));
      } catch {
        if (live) setImg((x) => ({ vehicle: x.vehicle ?? false, pack: x.pack ?? false }));
      }
    })();
    return () => {
      live = false;
    };
  }, [s.vehicle, s.id]);
  return img;
}

// ---- pieces -----------------------------------------------------------------

/** A huge outlined word behind the picture. */
function BigWord({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="ob-word pointer-events-none absolute left-1/2 top-[7%] select-none whitespace-nowrap font-display font-extrabold leading-none tracking-[-0.04em] text-transparent"
      style={{ fontSize: "clamp(96px, 30vw, 230px)", WebkitTextStroke: "1.5px rgba(14,19,17,0.10)" }}
    >
      {children}
    </span>
  );
}

/** The ink curve the picture stands on, with a line of the vehicle's colour riding it. */
function Swoosh({ accent }: { accent: string }) {
  return (
    <svg aria-hidden viewBox="0 0 400 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] w-full">
      <path d="M-10 150 C 90 150, 150 40, 410 34" fill="none" stroke={INK} strokeWidth="22" strokeLinecap="round" className="ob-draw" style={{ ["--len" as string]: 520 }} />
      <path d="M-10 128 C 86 126, 142 22, 410 12" fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" className="ob-draw" style={{ ["--len" as string]: 520, animationDelay: "120ms" }} />
    </svg>
  );
}

function Chip({ children, className = "", delay = 0, dark = false }: { children: ReactNode; className?: string; delay?: number; dark?: boolean }) {
  return (
    <div
      className={`ob-chip absolute flex items-center gap-2 rounded-2xl px-3 py-2 text-[12.5px] shadow-[0_18px_40px_-18px_rgba(14,19,17,0.45)] ${dark ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-black/[0.04]"} ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function Shimmer() {
  return <span className="absolute inset-[18%] animate-pulse rounded-[40%] bg-ink/[0.05]" />;
}

// ---- the screens' pictures -----------------------------------------------------

function PaidHero({ s, summary, accent, soft }: { s: Shipment; summary: PaidSummary; accent: string; soft: string }) {
  const cut = isCutout(s.image);
  return (
    <>
      <BigWord>{tt("¡Tuyo!")}</BigWord>
      <Swoosh accent={accent} />
      <div className="absolute inset-x-0 bottom-[9%] top-[12%] grid place-items-center">
        <div className="ob-hero relative aspect-square h-full max-h-[340px] max-w-[86%]">
          <span className="absolute inset-[6%] rounded-full" style={{ background: soft }} />
          <span className="ob-orbit absolute inset-0 rounded-full border-[1.5px] border-dashed border-ink/15" />
          {cut ? (
            <img src={photo(s.image)} alt={s.name} className="ob-float absolute inset-[8%] h-[84%] w-[84%] object-contain [filter:drop-shadow(0_24px_22px_rgba(14,19,17,0.28))]" />
          ) : (
            <img src={photo(s.image)} alt={s.name} className="ob-float absolute inset-[16%] h-[68%] w-[68%] rounded-[28%] object-cover shadow-[0_24px_40px_-16px_rgba(14,19,17,0.45)]" />
          )}
          <span className="ob-stamp absolute bottom-[6%] right-[2%] grid h-[22%] w-[22%] place-items-center rounded-full bg-neon text-ink shadow-[0_12px_30px_-8px_rgba(30,227,138,0.8)] ring-[5px] ring-white">
            <Check size={28} weight="bold" />
          </span>
        </div>
      </div>
      <Chip className="left-[5%] top-[14%]" delay={420}>
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-mint text-moss">
          <Check size={16} weight="bold" />
        </span>
        <span className="leading-tight">
          <span className="block text-[11px] text-slate">{tt("Pagaste")}</span>
          <b className="tabular font-display text-[15px]">{summary.paid}</b>
        </span>
      </Chip>
      <Chip className="right-[4%] top-[38%]" delay={560} dark>
        <span className="leading-tight">
          <span className="block text-[11px] text-white/60">{tt("0% de interés")}</span>
          <b className="tabular font-display text-[14px]">{tt("{0} cuotas de {1}", summary.count, summary.each)}</b>
        </span>
      </Chip>
    </>
  );
}

function PackHero({ s, url, accent }: { s: Shipment; url?: string | false; accent: string }) {
  return (
    <>
      <BigWord>FUNDORA</BigWord>
      <Swoosh accent={accent} />
      <div className="absolute inset-x-0 bottom-[7%] top-[10%] grid place-items-center">
        <div className="relative aspect-square h-full max-h-[380px] max-w-[94%]">
          {url ? (
            <>
              <span aria-hidden className="ob-chip-static absolute bottom-[13%] left-1/2 h-[12%] w-[70%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(14,19,17,0.32),rgba(14,19,17,0.12)_55%,transparent)]" style={{ animationDelay: "500ms" }} />
              <img src={url} alt="" className="ob-drop absolute inset-0 h-full w-full object-contain" />
            </>
          ) : url === false ? (
            <span className="absolute inset-0 grid place-items-center text-ink/70">
              <IconPackage size={140} duo className="duo" />
            </span>
          ) : (
            <Shimmer />
          )}
        </div>
      </div>
      <Chip className="left-[5%] top-[16%]" delay={520} dark>
        <span className="font-mono text-[12.5px] font-semibold tracking-wider">{s.id}</span>
      </Chip>
      <Chip className="right-[5%] top-[30%]" delay={660}>
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-fog">
          <IconPackage size={17} />
        </span>
        <span className="leading-tight">
          <span className="block text-[11px] text-slate">{tt("Peso")}</span>
          <b className="tabular font-display text-[14px]">{s.weightKg.toLocaleString()} kg</b>
        </span>
      </Chip>
    </>
  );
}

function VehicleHero({ s, url }: { s: Shipment; url?: string | false }) {
  const v = VEHICLES[s.vehicle];
  const kinds: Vehicle[] = ["moto", "carro", "camion"];
  return (
    <>
      <BigWord>{v.name.toUpperCase()}</BigWord>
      <Swoosh accent={v.accent} />
      <div className="absolute inset-x-0 bottom-[16%] top-[14%] grid place-items-center">
        <div className="relative h-full w-full max-w-[560px]">
          <span aria-hidden className="ob-speed absolute left-[4%] top-[46%] h-[3px] w-[26%] rounded-full bg-ink/15" />
          <span aria-hidden className="ob-speed absolute left-[10%] top-[60%] h-[3px] w-[18%] rounded-full bg-ink/10" style={{ animationDelay: "90ms" }} />
          <span aria-hidden className="ob-speed absolute left-[0%] top-[70%] h-[3px] w-[22%] rounded-full" style={{ background: v.accent, animationDelay: "160ms" }} />
          {url ? (
            <span className="absolute inset-0 scale-[1.28]">
              <img src={url} alt={v.model} className="ob-drive absolute inset-0 h-full w-full object-contain" />
            </span>
          ) : url === false ? (
            <span className="absolute inset-0 grid place-items-center">
              <VehicleArt vehicle={s.vehicle} moving className="h-[60%] w-[80%]" />
            </span>
          ) : (
            <Shimmer />
          )}
        </div>
      </div>
      {/* Which one the package needs, out of the three. */}
      <div className="absolute inset-x-0 bottom-[3%] flex justify-center gap-2 px-4">
        {kinds.map((k, i) => {
          const Icon = VEHICLE_ICON[k];
          const on = k === s.vehicle;
          return (
            <span
              key={k}
              className={`ob-chip-static flex items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3 text-[12px] font-bold ${on ? "" : "bg-white/80 text-ink/45"}`}
              style={{ animationDelay: `${520 + i * 70}ms`, ...(on ? { background: v.accent, color: v.onAccent } : {}) }}
            >
              <span className={`grid h-6 w-6 place-items-center rounded-full ${on ? "bg-white/25" : "bg-fog"}`}>
                <Icon size={14} weight="fill" />
              </span>
              {VEHICLES[k].name}
              {on && <Check size={13} weight="bold" />}
            </span>
          );
        })}
      </div>
      <Chip className="right-[5%] top-[12%]" delay={640}>
        <span className="leading-tight">
          <span className="block text-[11px] text-slate">{v.size}</span>
          <b className="font-display text-[14px]">{v.capacity}</b>
        </span>
      </Chip>
    </>
  );
}

function CourierCard({ s }: { s: Shipment }) {
  const c = courierOf(s);
  const v = VEHICLES[s.vehicle];
  const route = routeOf(s);
  const Icon = VEHICLE_ICON[s.vehicle];
  return (
    <div className="ob-chip-static rounded-[1.6rem] bg-white p-3.5 shadow-[0_24px_50px_-30px_rgba(14,19,17,0.5)] ring-1 ring-black/[0.04]" style={{ animationDelay: "200ms" }}>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full font-display text-[14px] font-bold" style={{ background: v.accent, color: v.onAccent }}>
          {c.initials}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[15px] font-bold">{c.name}</span>
          <span className="mt-0.5 flex items-center gap-1 text-[12.5px] text-slate">
            {tt("Tu repartidor")} · <IconStar size={12} weight="fill" className="text-[#f5b301]" /> {c.rating}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-fog px-2.5 py-1.5 font-mono text-[11.5px] font-bold tracking-wider">
          <Icon size={14} weight="fill" /> {c.plate}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-[18px_1fr] gap-x-3 border-t border-dashed border-mist pt-3 text-[13.5px]">
        <span className="mt-1.5 h-2.5 w-2.5 justify-self-center rounded-full ring-[2.5px] ring-ink" />
        <span className="min-w-0 leading-tight">
          <span className="block text-[11px] text-slate">{tt("Recoge en")}</span>
          <span className="block truncate font-semibold">{route.from}</span>
        </span>
        <span className="my-1 h-4 w-0 justify-self-center border-l-2 border-dotted border-ink/25" />
        <span />
        <span className="mt-1.5 h-2.5 w-2.5 justify-self-center rounded-full" style={{ background: v.accent }} />
        <span className="flex min-w-0 items-end justify-between gap-2 leading-tight">
          <span className="min-w-0">
            <span className="block text-[11px] text-slate">{tt("Entrega en")}</span>
            <span className="block truncate font-semibold">{route.to}</span>
          </span>
          <span className="tabular shrink-0 text-[12px] font-bold text-slate">{tt("{0} km", route.km.toLocaleString(undefined, { maximumFractionDigits: 1 }))}</span>
        </span>
      </div>
    </div>
  );
}

/** The round "next" button; its ring fills while the screen waits to move on. */
function NextRing({ dwell, paused, onClick, accent }: { dwell: number; paused: boolean; onClick: () => void; accent: string }) {
  return (
    <button onClick={onClick} aria-label={tt("Continuar")} className="group relative grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full transition active:scale-95">
      <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="36" cy="36" r="34" fill="none" stroke="rgba(14,19,17,0.1)" strokeWidth="3" />
        {dwell > 0 && (
          <circle
            cx="36"
            cy="36"
            r="34"
            fill="none"
            stroke={accent}
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            className="ob-ring"
            style={{ animationDuration: `${dwell}ms`, animationPlayState: paused ? "paused" : "running" }}
          />
        )}
      </svg>
      <span className="grid h-[58px] w-[58px] place-items-center rounded-full bg-ink text-white shadow-[0_14px_30px_-12px_rgba(14,19,17,0.7)] transition group-hover:scale-105">
        <ArrowRight size={22} weight="bold" />
      </span>
    </button>
  );
}

// ---- the story ---------------------------------------------------------------

export function DeliveryOnboarding({
  s,
  summary,
  onClose,
  onTrack,
  onPlan,
}: {
  s: Shipment;
  summary: PaidSummary;
  onClose: () => void;
  onTrack: () => void;
  onPlan: () => void;
}) {
  const reduced = useReduced();
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const v = VEHICLES[s.vehicle];
  const route = routeOf(s);
  const img = useRenders(s);
  const last = DWELL.length - 1;
  const root = useRef<HTMLDivElement>(null);
  // Brand green reads poorly as text on paper; the moto uses a deeper one.
  const tone = v.id === "moto" ? "#0b9e5c" : v.accent;

  const go = useCallback((n: number) => setStep(Math.max(0, Math.min(last, n))), [last]);

  // The trip runs in accelerated time: keep the countdown live and celebrate the arrival.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const done = progressOf(s, now) >= 1;
  const [arrived, dismissArrival] = useArrival(done);

  useEffect(() => {
    preloadMap();
    root.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const d = DWELL[step]!;
    if (!d || paused) return;
    const t = window.setTimeout(() => go(step + 1), d);
    return () => window.clearTimeout(t);
  }, [step, paused, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(step + 1);
      else if (e.key === "ArrowLeft") go(step - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, go, onClose]);

  const screens: { kicker: string; title: ReactNode; body: ReactNode; hero: ReactNode }[] = [
    {
      kicker: tt("Pago confirmado"),
      title: tt("¡Listo! Ya es tuyo"),
      body: (
        <>
          {tt("La primera cuota es el {0}.", summary.first)}
          <span className="mt-1.5 flex items-center gap-1.5 font-mono text-[12px] text-ink/50">
            <span className="h-1.5 w-1.5 rounded-full bg-neon" /> Cardano · tx {summary.hash.slice(0, 10)}…{summary.hash.slice(-6)}
          </span>
        </>
      ),
      hero: <PaidHero s={s} summary={summary} accent={v.accent} soft={v.accentSoft} />,
    },
    {
      kicker: tt("Paso 1 · Preparación"),
      title: tt("Empacamos tu pedido"),
      body: tt("{0} sella la caja con tu código {1}. Peso: {2} kg.", route.merchant, s.id, s.weightKg.toLocaleString()),
      hero: <PackHero s={s} url={img.pack} accent={v.accent} />,
    },
    {
      kicker: tt("Paso 2 · Vehículo"),
      title: tt("Va en {0}", v.name.toLowerCase()),
      body: (
        <>
          {REASON[s.vehicle]} {tt("Código de entrega: {0}", s.pin)}
        </>
      ),
      hero: <VehicleHero s={s} url={img.vehicle} />,
    },
    {
      kicker: done ? tt("Paso 4 · Entregado") : tt("Paso 3 · En camino"),
      title: done ? tt("¡Entregado!") : tt("Llega en {0}", etaText(s, now)),
      body: null,
      hero: (
        <div className="ob-hero absolute inset-0 overflow-hidden rounded-[1.75rem] ring-1 ring-black/5">
          <LiveMap s={s} mode={done ? "route" : "follow"} intro="fly" compact interactive={false} padding={{ top: 60, bottom: 40, left: 32, right: 32 }} />
        </div>
      ),
    },
  ];
  const sc = screens[step]!;
  const onMap = step === last;

  const top = (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1.5" aria-hidden>
        {DWELL.map((_, i) => (
          <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-ink/10">
            <span className="block h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: i <= step ? "100%" : "0%" }} />
          </span>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-slate">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-ink font-display text-[14px] font-extrabold text-neon">F</span>
          <span className="truncate">
            {tt("Tu envío")} · <span className="font-mono tracking-wide text-ink">{s.id}</span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {!onMap && (
            <button onClick={() => go(last)} className="h-10 rounded-full px-3 text-[14px] font-semibold text-slate transition hover:text-ink">
              {tt("Saltar")}
            </button>
          )}
          <button onClick={onClose} aria-label={tt("Cerrar")} className="grid h-10 w-10 place-items-center rounded-full bg-white text-ink shadow-sm ring-1 ring-black/5 transition hover:bg-fog">
            <X size={17} weight="bold" />
          </button>
        </span>
      </div>
    </div>
  );

  return createPortal(
    <div
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={tt("Tu envío")}
      className={`ob-in fixed inset-0 z-[60] flex h-[100dvh] flex-col bg-[#f3f4f2] text-ink outline-none md:items-center md:justify-center md:bg-ink/70 md:p-6 md:backdrop-blur-sm ${reduced ? "ob-reduced" : ""}`}
      style={{ ["--accent" as string]: v.accent } as CSSProperties}
    >
      <div
        className="flex min-h-0 w-full flex-1 flex-col md:grid md:h-[min(680px,90dvh)] md:max-w-[1040px] md:flex-none md:grid-cols-[1.15fr_1fr] md:overflow-hidden md:rounded-[2.25rem] md:shadow-2xl"
        style={{ background: PAPER }}
      >
        <div className="px-5 pt-[max(env(safe-area-inset-top),14px)] md:hidden">{top}</div>

        {/* The picture */}
        <div
          className={`relative min-h-[230px] flex-1 overflow-hidden ${onMap ? "mx-3 mt-3 rounded-[1.75rem] md:m-3" : "md:bg-white/60"}`}
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
          onPointerCancel={() => setPaused(false)}
        >
          <div key={step} className="absolute inset-0">
            {sc.hero}
          </div>
          {!onMap && (
            <>
              <button aria-label={tt("Anterior")} tabIndex={-1} onClick={() => go(step - 1)} className="absolute inset-y-0 left-0 w-1/4 focus:outline-none" />
              <button aria-label={tt("Siguiente")} tabIndex={-1} onClick={() => go(step + 1)} className="absolute inset-y-0 right-0 w-1/4 focus:outline-none" />
            </>
          )}
        </div>

        {/* Words and actions */}
        <div className="flex shrink-0 flex-col px-6 pb-[max(env(safe-area-inset-bottom),18px)] pt-4 md:min-h-0 md:px-10 md:pb-9 md:pt-9">
          <div className="hidden md:block">{top}</div>
          <div key={`${step}-${done}`} className="ob-text md:mt-auto">
            <p className="text-[11.5px] font-extrabold uppercase tracking-[0.18em]" style={{ color: tone }}>
              {sc.kicker}
            </p>
            <h2 className="mt-1.5 font-display text-[34px] font-extrabold leading-[1.02] tracking-[-0.035em] md:text-[46px]">{sc.title}</h2>
            {sc.body && <div className="mt-2.5 text-[15px] leading-relaxed text-slate md:text-[16px]">{sc.body}</div>}
            {onMap && (
              <div className="mt-3">
                <CourierCard s={s} />
              </div>
            )}
          </div>

          {onMap ? (
            <div className="mt-4 flex flex-col gap-2 sm:flex-row md:mt-6">
              <button onClick={onTrack} className="btn-ink inline-flex h-[52px] shrink-0 items-center justify-center gap-2 px-6 text-[15px] sm:flex-1">
                {tt("Seguir mi envío")} <ArrowRight size={17} />
              </button>
              <button onClick={onPlan} className="btn-ghost h-[52px] shrink-0 px-6 text-[15px] sm:flex-1">
                {tt("Ver mi financiación")}
              </button>
            </div>
          ) : (
            <div className="mt-4 flex items-center justify-between gap-3 md:mt-8">
              <button
                onClick={() => go(step - 1)}
                aria-label={tt("Anterior")}
                disabled={step === 0}
                className="grid h-12 w-12 place-items-center rounded-full bg-white text-ink shadow-sm ring-1 ring-black/5 transition hover:bg-fog disabled:invisible"
              >
                <ArrowLeft size={18} />
              </button>
              <span className="tabular font-display text-[13px] font-bold text-ink/40">
                <span className="text-ink">{String(step + 1).padStart(2, "0")}</span> / {String(DWELL.length).padStart(2, "0")}
              </span>
              <NextRing dwell={DWELL[step]!} paused={paused} onClick={() => go(step + 1)} accent={v.accent} />
            </div>
          )}
        </div>
      </div>
      {arrived && <DeliveredSheet s={s} onClose={dismissArrival} onAction={onPlan} action={tt("Ver mi financiación")} />}
    </div>,
    document.body,
  );
}
