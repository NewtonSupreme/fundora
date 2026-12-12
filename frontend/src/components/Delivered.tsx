import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { tt } from "../i18n";
import { courierOf, routeOf, type Shipment, stageTime, updateShipment, VEHICLES } from "../lib/delivery";
import { Doodle, ProductPhoto } from "./Art";
import { Check, IconStar, X } from "./icons";

// ---------------------------------------------------------------------------
// The moment the package arrives: a full-screen card with the mascot opening
// the box, when it was left, the delivery code confirmed and a quick rating.
// ---------------------------------------------------------------------------

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** A few paper flecks falling once, in the brand colours. Decoration only. */
function Confetti() {
  const [bits] = useState(() =>
    Array.from({ length: 18 }, (_, i) => ({
      left: 4 + ((i * 53) % 92),
      delay: (i % 6) * 0.09,
      dur: 1.6 + ((i * 7) % 5) * 0.18,
      rot: (i * 47) % 360,
      color: ["#1ee38a", "#0e1311", "#ffc93c", "#7dffc4", "#2f6bff"][i % 5],
      w: i % 3 === 0 ? 6 : 9,
    })),
  );
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-[70%] overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <span
          key={i}
          className="dl-bit absolute top-0 rounded-[2px]"
          style={{ left: `${b.left}%`, width: b.w, height: b.w * 0.45, background: b.color, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, ["--r" as string]: `${b.rot}deg` } as CSSProperties}
        />
      ))}
    </div>
  );
}

export function DeliveredSheet({ s, owner, onClose, onAction, action }: { s: Shipment; owner?: string; onClose: () => void; onAction?: () => void; action?: string }) {
  const v = VEHICLES[s.vehicle];
  const courier = courierOf(s);
  const route = routeOf(s);
  const [rating, setRating] = useState(s.rating ?? 0);
  const [hover, setHover] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const shown = hover || rating;

  useEffect(() => {
    root.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const rate = (n: number) => {
    setRating(n);
    if (owner) updateShipment(owner, s.id, { rating: n });
  };

  return createPortal(
    <div
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={tt("¡Entregado!")}
      className="ob-in fixed inset-0 z-[70] flex h-[100dvh] flex-col bg-[#f3f4f2] text-ink outline-none md:items-center md:justify-center md:bg-ink/70 md:p-6 md:backdrop-blur-sm"
    >
      <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-y-auto bg-[#f3f4f2] md:max-w-[460px] md:flex-none md:overflow-hidden md:rounded-[2.25rem] md:shadow-2xl">
        <Confetti />
        <div className="relative flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),14px)] md:pt-5">
          <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-slate">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-ink font-display text-[14px] font-extrabold text-neon">F</span>
            <span className="truncate">
              {tt("Tu envío")} · <span className="font-mono tracking-wide text-ink">{s.id}</span>
            </span>
          </span>
          <button onClick={onClose} aria-label={tt("Cerrar")} className="grid h-10 w-10 place-items-center rounded-full bg-white shadow-sm ring-1 ring-black/5 transition hover:bg-fog">
            <X size={17} weight="bold" />
          </button>
        </div>

        {/* The mascot with the box, on a soft disc, and the stamp. */}
        <div className="relative mx-auto mt-2 grid h-[250px] w-[250px] shrink-0 place-items-center">
          <span className="dl-disc absolute inset-4 rounded-full" style={{ background: v.accentSoft }} />
          <span className="dl-ring absolute inset-0 rounded-full border-2 border-dashed" style={{ borderColor: `${v.accent}66` }} />
          <Doodle name="unboxing" accent={v.accent} className="dl-hero relative h-[210px] w-[210px]" />
          <span className="dl-stamp absolute bottom-6 right-2 grid h-16 w-16 place-items-center rounded-full bg-neon text-ink shadow-[0_14px_30px_-10px_rgba(14,19,17,0.55)] ring-[6px] ring-[#f3f4f2]">
            <Check size={30} weight="bold" />
          </span>
        </div>

        <div className="dl-text relative px-6 text-center">
          <p className="text-[11.5px] font-extrabold uppercase tracking-[0.18em] text-[#0b9e5c]">{tt("Entregado a las {0}", clock(stageTime(s, 1)))}</p>
          <h2 className="mt-1.5 font-display text-[44px] font-extrabold leading-[1] tracking-[-0.04em]">{tt("¡Entregado!")}</h2>
          <p className="mx-auto mt-2.5 max-w-[32ch] text-[15px] leading-relaxed text-slate">{tt("{0} lo dejó en tu puerta.", courier.name)} <span className="whitespace-nowrap font-semibold text-ink">{route.to}</span></p>
        </div>

        <div className="relative mx-5 mt-5 rounded-[1.6rem] bg-white p-3.5 shadow-[0_24px_50px_-30px_rgba(14,19,17,0.5)] ring-1 ring-black/[0.04]">
          <div className="flex items-center gap-3">
            <ProductPhoto image={s.image} className="h-12 w-12 shrink-0 rounded-xl" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14.5px] font-bold">{s.name}</span>
              <span className="mt-0.5 block text-[12.5px] text-slate">{tt("Código de entrega {0} confirmado", s.pin)}</span>
            </span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-neon/20 text-[#0b9e5c]">
              <Check size={16} weight="bold" />
            </span>
          </div>
          <div className="mt-3 border-t border-dashed border-mist pt-3">
            <p className="text-[12.5px] font-semibold text-slate">{tt("¿Cómo te atendió {0}?", courier.name.split(" ")[0])}</p>
            <div className="mt-1.5 flex gap-1" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onMouseEnter={() => setHover(n)}
                  onClick={() => rate(n)}
                  aria-label={tt("{0} estrellas", n)}
                  aria-pressed={rating === n}
                  className="grid h-11 w-11 place-items-center rounded-xl transition hover:scale-110 active:scale-95"
                >
                  <IconStar size={27} weight={n <= shown ? "fill" : "regular"} style={{ color: n <= shown ? "#f5b400" : "#c6ccc9" }} />
                </button>
              ))}
            </div>
            {rating > 0 && <p className="dl-text mt-1 text-[12.5px] text-slate">{tt("¡Gracias! Le diste {0} estrellas a {1}.", rating, courier.name)}</p>}
          </div>
        </div>

        <div className="relative mt-auto flex flex-col gap-2 px-5 pb-[max(env(safe-area-inset-bottom),18px)] pt-5 md:pb-6">
          <button onClick={onClose} className="btn-ink h-[52px] shrink-0 text-[15px]">
            {tt("Listo")}
          </button>
          {onAction && action && (
            <button onClick={onAction} className="btn-ghost h-12 shrink-0 text-[15px]">
              {action}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** True once, at the moment a shipment that was on the road while watched has arrived. */
export function useArrival(done: boolean) {
  const was = useRef(done);
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    if (done && !was.current) setArrived(true);
    was.current = done;
  }, [done]);
  return [arrived, () => setArrived(false)] as const;
}
