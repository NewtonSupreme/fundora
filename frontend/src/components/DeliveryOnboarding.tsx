import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { tt } from "../i18n";
import { photo } from "../lib/catalog";
import {
  courierOf,
  etaText,
  routeOf,
  type Shipment,
  type Vehicle,
  VEHICLES,
} from "../lib/delivery";
import { ProductPhoto } from "./Art";
import {
  hasWebGL,
  LiveMap,
  preloadMap,
  VehicleArt,
  VEHICLE_ICON,
} from "./Delivery";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  IconPackage,
  IconStar,
  X,
} from "./icons";

// ---------------------------------------------------------------------------
// After checkout: the delivery told as a short full-screen story. Payment,
// packing, the vehicle, then the live map — one idea per screen, so nothing
// has to squeeze into the bottom sheet on a phone.
// ---------------------------------------------------------------------------

export type PaidSummary = {
  paid: string;
  count: number;
  each: string;
  first: string;
  hash: string;
};

const REASON: Record<Vehicle, string> = {
  moto: tt("Por la ciudad, en menos de una hora."),
  carro: tt("Por avenidas, en un par de horas."),
  camion: tt("Entre ciudades, en 1 o 2 días."),
};

/** Time on each screen before it moves on by itself; the last one waits. */
const DWELL = [3800, 5200, 5600, 0];

function useReduced() {
  const [r] = useState(
    () =>
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  return r;
}

/** A canvas that a three.js scene from ./map/studio draws into. */
function StudioCanvas({ mount, children }: { mount: (c: HTMLCanvasElement) => Promise<() => void>; children?: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = host.current;
    if (!h) return;
    // A fresh canvas per mount: a WebGL context lost on cleanup can't be reused.
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.className = "absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500";
    h.prepend(c);
    let stop: (() => void) | null = null;
    let live = true;
    mount(c)
      .then((s) => {
        if (!live) return s();
        stop = s;
        c.style.opacity = "1";
      })
      .catch((e) => console.error("studio", e));
    return () => {
      live = false;
      stop?.();
      c.remove();
    };
    // The scene is mounted once per screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={host} className="absolute inset-0">
      {children}
    </div>
  );
}

function PaidVisual({ s, reduced }: { s: Shipment; reduced: boolean }) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div
        className={`relative aspect-square w-[min(72%,340px)] ${reduced ? "" : "ob-rise"}`}
      >
        <span className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle_at_50%_40%,#ffffff_0%,#eef2ef_58%,#dfe6e2_100%)] shadow-[0_30px_60px_-30px_rgba(14,19,17,0.45)]" />
        <ProductPhoto
          image={s.image}
          alt={s.name}
          eager
          className="absolute inset-[10%] rounded-full bg-transparent"
        />
        <span
          className={`absolute bottom-[6%] right-[4%] grid h-[24%] w-[24%] place-items-center rounded-full bg-neon text-ink shadow-[0_10px_30px_-6px_rgba(30,227,138,0.7)] ring-[6px] ring-white ${reduced ? "" : "ob-stamp"}`}
        >
          <Check size={30} weight="bold" />
        </span>
      </div>
    </div>
  );
}

function PackVisual({ s, reduced }: { s: Shipment; reduced: boolean }) {
  if (!hasWebGL()) return <PaidVisual s={s} reduced />;
  return (
    <StudioCanvas
      mount={async (c) => {
        const m = await import("./map/studio");
        return m.mountPack(c, { image: photo(s.image), code: s.id, reduced });
      }}
    />
  );
}

function ShowroomVisual({ s, reduced }: { s: Shipment; reduced: boolean }) {
  const labels = useRef<(HTMLElement | null)[]>([null, null, null]);
  const kinds: Vehicle[] = ["moto", "carro", "camion"];
  if (!hasWebGL()) {
    return (
      <div className="absolute inset-0 grid place-items-center">
        <VehicleArt vehicle={s.vehicle} moving className="h-[46%] w-[78%]" />
      </div>
    );
  }
  return (
    <StudioCanvas
      mount={async (c) => {
        const m = await import("./map/studio");
        return m.mountShowroom(c, {
          chosen: s.vehicle,
          labels: labels.current,
          reduced,
        });
      }}
    >
      {kinds.map((k, i) => {
        const v = VEHICLES[k];
        const chosen = k === s.vehicle;
        return (
          <span
            key={k}
            ref={(el) => {
              labels.current[i] = el;
            }}
            className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-bold leading-none opacity-0 shadow-[0_8px_20px_-10px_rgba(14,19,17,0.5)]"
            style={
              chosen
                ? { background: v.accent, color: v.onAccent }
                : { background: "rgba(255,255,255,0.92)", color: "#0e1311" }
            }
          >
            {v.name}
            <span className="ml-1.5 font-semibold opacity-70">
              {v.capacity}
            </span>
          </span>
        );
      })}
    </StudioCanvas>
  );
}

function MapVisual({ s }: { s: Shipment }) {
  const c = courierOf(s);
  const v = VEHICLES[s.vehicle];
  const Icon = VEHICLE_ICON[s.vehicle];
  return (
    <>
      <LiveMap
        s={s}
        mode="follow"
        intro="fly"
        compact
        interactive={false}
        padding={{ top: 96, bottom: 40, left: 32, right: 32 }}
      />
      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center gap-3 rounded-2xl bg-ink/80 p-2.5 pr-3.5 text-white ring-1 ring-white/10 backdrop-blur-md">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl font-display text-[14px] font-bold"
          style={{ background: v.accent, color: v.onAccent }}
        >
          {c.initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-bold leading-tight">
            {c.name}
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-[12px] text-white/65">
            <IconStar size={12} weight="fill" className="text-[#ffc83d]" />{" "}
            {c.rating} · {tt("{0} viajes", c.trips)}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-white/10 px-2 py-1 font-mono text-[12px] font-semibold tracking-wider">
          <Icon size={14} weight="fill" /> {c.plate}
        </span>
      </div>
    </>
  );
}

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
  const last = DWELL.length - 1;
  const root = useRef<HTMLDivElement>(null);

  const go = useCallback(
    (n: number) => setStep(Math.max(0, Math.min(last, n))),
    [last],
  );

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

  const screens: {
    kicker: string;
    title: ReactNode;
    body: ReactNode;
    visual: ReactNode;
    tone: string;
  }[] = [
    {
      kicker: tt("Pago confirmado"),
      title: tt("¡Listo! Ya es tuyo"),
      body: (
        <>
          {tt("Pagaste")} <b className="text-white">{summary.paid}</b>{" "}
          {tt("hoy por")} <b className="text-white">{s.name}</b>
          {tt(". Te quedan {0} cuotas de", summary.count)}{" "}
          <b className="text-white">{summary.each}</b>
          {tt(", la primera el {0}.", summary.first)}
        </>
      ),
      visual: <PaidVisual s={s} reduced={reduced} />,
      tone: "bg-[radial-gradient(120%_90%_at_50%_10%,#ffffff_0%,#eef3f0_55%,#dce5e0_100%)]",
    },
    {
      kicker: tt("Paso 1 · Preparación"),
      title: tt("Empacamos tu pedido"),
      body: tt(
        "{0} sella la caja con tu código {1}. Peso: {2} kg.",
        route.merchant,
        s.id,
        s.weightKg.toLocaleString(),
      ),
      visual: <PackVisual s={s} reduced={reduced} />,
      tone: "bg-[radial-gradient(120%_90%_at_50%_10%,#ffffff_0%,#f1f3f1_55%,#e1e6e2_100%)]",
    },
    {
      kicker: tt("Paso 2 · Vehículo"),
      title: tt("Va en {0}", v.name.toLowerCase()),
      body: (
        <>
          {REASON[s.vehicle]}{" "}
          {tt("{0} · {1}", v.size, v.capacity.toLowerCase())}
        </>
      ),
      visual: <ShowroomVisual s={s} reduced={reduced} />,
      tone: "bg-[radial-gradient(120%_90%_at_50%_0%,#ffffff_0%,#eef1f3_55%,#dde3e8_100%)]",
    },
    {
      kicker: tt("Paso 3 · En camino"),
      title: tt("Llega en {0}", etaText(s)),
      body: (
        <span className="flex flex-col gap-1.5">
          <RouteLine
            color={v.accent}
            from={route.from}
            to={route.to}
            km={route.km}
          />
        </span>
      ),
      visual: <MapVisual s={s} />,
      tone: "bg-ink",
    },
  ];
  const sc = screens[step]!;

  return createPortal(
    <div
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={tt("Tu envío")}
      className="ob-in fixed inset-0 outline-none z-[60] flex h-[100dvh] flex-col bg-[#0b100e] text-white md:items-center md:justify-center md:bg-ink/80 md:p-6 md:backdrop-blur-sm"
      style={{ ["--accent" as string]: v.accent } as CSSProperties}
    >
      <div className="flex min-h-0 w-full flex-1 flex-col md:grid md:h-[min(640px,88dvh)] md:max-w-5xl md:flex-none md:grid-cols-[1.25fr_1fr] md:overflow-hidden md:rounded-[2rem] md:bg-[#0b100e] md:shadow-2xl md:ring-1 md:ring-white/10">
        {/* Visual */}
        <div className="relative flex min-h-0 flex-1 flex-col px-3 pt-[max(env(safe-area-inset-top),12px)] md:order-1 md:p-3">
          <Header
            step={step}
            total={screens.length}
            paused={paused}
            code={s.id}
            onClose={onClose}
            className="flex md:hidden"
          />
          <div
            className={`relative mt-3 min-h-[240px] flex-1 overflow-hidden rounded-[1.5rem] md:mt-0 ${sc.tone}`}
            onPointerDown={() => setPaused(true)}
            onPointerUp={() => setPaused(false)}
            onPointerLeave={() => setPaused(false)}
            onPointerCancel={() => setPaused(false)}
          >
            <div key={step} className="absolute inset-0 ob-fade">
              {sc.visual}
            </div>
            {step < last && (
              <>
                <button
                  aria-label={tt("Anterior")}
                  onClick={() => go(step - 1)}
                  className="absolute inset-y-0 left-0 w-1/4 cursor-w-resize focus:outline-none"
                  tabIndex={-1}
                />
                <button
                  aria-label={tt("Siguiente")}
                  onClick={() => go(step + 1)}
                  className="absolute inset-y-0 right-0 w-1/4 cursor-e-resize focus:outline-none"
                  tabIndex={-1}
                />
              </>
            )}
          </div>
        </div>

        {/* Words and actions */}
        <div className="flex shrink-0 flex-col px-5 pb-[max(env(safe-area-inset-bottom),16px)] pt-4 md:order-2 md:min-h-0 md:justify-between md:p-8">
          <Header
            step={step}
            total={screens.length}
            paused={paused}
            code={s.id}
            onClose={onClose}
            className="hidden md:flex"
          />
          <div key={step} className="ob-text md:mt-auto">
            <p
              className="text-[11.5px] font-extrabold uppercase tracking-[0.16em]"
              style={{ color: v.accent }}
            >
              {sc.kicker}
            </p>
            <h2 className="mt-1.5 font-display text-[27px] font-bold leading-[1.08] tracking-tight md:text-[38px]">
              {sc.title}
            </h2>
            <div className="mt-2 min-h-[44px] text-[14.5px] leading-relaxed text-white/70 md:text-[16px]">
              {sc.body}
            </div>
            {step === 0 && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1.5 font-mono text-[12px] text-white/70 ring-1 ring-white/10">
                <span className="h-1.5 w-1.5 rounded-full bg-neon" /> Cardano ·
                tx {summary.hash.slice(0, 8)}…{summary.hash.slice(-6)}
              </p>
            )}
            {step === 1 && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1.5 text-[12.5px] font-semibold text-white/75 ring-1 ring-white/10">
                <IconPackage size={15} /> {tt("Código de entrega: {0}", s.pin)}
              </p>
            )}
          </div>

          <div className="mt-5 flex items-center gap-2.5 md:mt-8">
            {step > 0 && step < last && (
              <button
                onClick={() => go(step - 1)}
                aria-label={tt("Anterior")}
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/[0.08] text-white ring-1 ring-white/10 transition hover:bg-white/15"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            {step < last ? (
              <>
                <button
                  onClick={() => go(step + 1)}
                  className="btn-neon inline-flex h-12 flex-1 items-center justify-center gap-2 px-5"
                >
                  {tt("Continuar")} <ArrowRight size={17} />
                </button>
                <button
                  onClick={() => go(last)}
                  className="h-12 shrink-0 rounded-full px-4 text-[14px] font-semibold text-white/60 transition hover:text-white"
                >
                  {tt("Saltar")}
                </button>
              </>
            ) : (
              <div className="flex w-full flex-col gap-2 sm:flex-row">
                <button
                  onClick={onTrack}
                  className="btn-neon inline-flex h-12 shrink-0 sm:flex-1 items-center justify-center gap-2 px-5"
                >
                  {tt("Seguir mi envío")} <ArrowRight size={17} />
                </button>
                <button
                  onClick={onPlan}
                  className="h-12 shrink-0 sm:flex-1 rounded-full bg-white/[0.08] px-5 text-[14.5px] font-semibold text-white ring-1 ring-white/12 transition hover:bg-white/15"
                >
                  {tt("Ver mi financiación")}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Header({
  step,
  total,
  paused,
  code,
  onClose,
  className = "",
}: {
  step: number;
  total: number;
  paused: boolean;
  code: string;
  onClose: () => void;
  className?: string;
}) {
  return (
    <div className={`flex-col gap-3 ${className}`}>
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/15"
          >
            <span
              key={i === step ? `on-${step}` : i}
              className={`block h-full rounded-full bg-white ${i < step ? "w-full" : i === step ? (DWELL[i] ? "ob-seg" : "w-full") : "w-0"}`}
              style={
                i === step && DWELL[i]
                  ? ({
                      animationDuration: `${DWELL[i]}ms`,
                      animationPlayState: paused ? "paused" : "running",
                    } as CSSProperties)
                  : undefined
              }
            />
          </span>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-white/60">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-neon font-display text-[14px] font-extrabold text-ink">
            F
          </span>
          <span className="truncate">
            {tt("Tu envío")} ·{" "}
            <span className="font-mono tracking-wide text-white/80">
              {code}
            </span>
          </span>
        </span>
        <button
          onClick={onClose}
          aria-label={tt("Cerrar")}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[0.08] text-white ring-1 ring-white/10 transition hover:bg-white/15"
        >
          <X size={18} weight="bold" />
        </button>
      </div>
    </div>
  );
}

function RouteLine({
  color,
  from,
  to,
  km,
}: {
  color: string;
  from: string;
  to: string;
  km: number;
}) {
  return (
    <span className="grid grid-cols-[14px_1fr_auto] items-center gap-x-3 gap-y-1 text-[14px]">
      <span className="mx-auto h-2.5 w-2.5 rounded-full ring-2 ring-white/70" />
      <span className="truncate text-white/80">{from}</span>
      <span className="row-span-3 self-center rounded-full bg-white/[0.08] px-2.5 py-1 text-[12px] font-bold tabular-nums text-white/80">
        {tt(
          "{0} km",
          km.toLocaleString(undefined, { maximumFractionDigits: 1 }),
        )}
      </span>
      <span className="mx-auto h-3 w-px" style={{ background: color }} />
      <span />
      <span
        className="mx-auto h-2.5 w-2.5 rounded-full"
        style={{ background: color }}
      />
      <span className="truncate font-semibold text-white">{to}</span>
    </span>
  );
}
