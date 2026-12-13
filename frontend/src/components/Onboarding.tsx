// First-run onboarding: a welcome tour, then a "first steps"
// checklist on the home page that follows the person to their first on-time
// installment. Both are local only (localStorage), and both can be reopened.

import { LEVELS, quote } from "fundora-off-chain";
import { type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { Nav } from "../App";
import { intlLocale, LOCALES, locale, tt } from "../i18n";
import { usd } from "../lib/format";
import { CASHBACK_BPS } from "../lib/rewards";
import { useFundora } from "../lib/store";
import { orderLink } from "../lib/storeOrders";
import { useKyc } from "../lib/useKyc";
import { Doodle, type DoodleName, LevelBadge } from "./Art";
import { Lockup, WithLockup } from "./Logo";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, IconCoins, Lock, ShieldCheck, Sparkles, Wallet, X } from "./icons";
import { LanguagePicker } from "./LanguagePicker";
import { QrTile } from "./QrTile";

const TOUR_KEY = "fundora.onboarded.v1";
const TOUR_EVENT = "fundora:tour";
const RELOAD_KEY = "fundora.reloads.v1";
const RELOAD_WINDOW_MS = 2 * 60 * 1000;
const RELOAD_THRESHOLD = 3;

export const tourSeen = () => {
  try {
    return localStorage.getItem(TOUR_KEY) === "1";
  } catch {
    return true;
  }
};
const markSeen = () => {
  try {
    localStorage.setItem(TOUR_KEY, "1");
  } catch {
    /* private mode: show again next time */
  }
};
const checkRepeatedReloads = () => {
  try {
    const now = Date.now();
    const raw = sessionStorage.getItem(RELOAD_KEY);
    const prev: number[] = raw ? JSON.parse(raw) : [];
    const recent = prev.filter((t) => typeof t === "number" && now - t <= RELOAD_WINDOW_MS);
    recent.push(now);
    if (recent.length >= RELOAD_THRESHOLD) {
      sessionStorage.removeItem(RELOAD_KEY);
      return true;
    }
    sessionStorage.setItem(RELOAD_KEY, JSON.stringify(recent));
    return false;
  } catch {
    return false;
  }
};
/** Reopens the tour from anywhere (settings, profile). */
export const openTour = () => window.dispatchEvent(new Event(TOUR_EVENT));

/** Shows the tour on the first visit, after repeated reloads, and whenever openTour() is called. */
export function useTour(showOnFirstVisit = true) {
  const [state, setState] = useState<{ open: boolean; lostHint: boolean }>(() => {
    if (!showOnFirstVisit) return { open: false, lostHint: false };
    if (!tourSeen()) return { open: true, lostHint: false };
    if (checkRepeatedReloads()) return { open: true, lostHint: true };
    return { open: false, lostHint: false };
  });
  useEffect(() => {
    const show = () => setState({ open: true, lostHint: false });
    window.addEventListener(TOUR_EVENT, show);
    return () => window.removeEventListener(TOUR_EVENT, show);
  }, []);
  return { open: state.open, lostHint: state.lostHint, close: () => (markSeen(), setState({ open: false, lostHint: false })) };
}

type Slide = { id: string; doodle: DoodleName; kicker: ReactNode; title: string; body: string; visual: ReactNode; tint: string };

export function WelcomeTour({ nav, onClose, lostHint = false }: { nav: Nav; onClose: () => void; lostHint?: boolean }) {
  const { enterDemo } = useFundora();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const panel = useRef<HTMLDivElement>(null);
  const returnTo = useRef<Element | null>(null);

  const slides: Slide[] = useMemo(
    () => [
      { id: "cuotas", doodle: "unboxing", tint: "#dcfbec", kicker: <WelcomeKicker />, title: tt("Lo quieres hoy. Lo pagas en cuotas."), body: tt("Pagas una inicial y el resto cada 15 días. Sin intereses, sin tarjeta y sin papeleo."), visual: <SplitReceipt /> },
      { id: "qr", doodle: "strolling", tint: "#dcfbec", kicker: tt("En la caja"), title: tt("Escanea y abre tu compra."), body: tt("Usa el QR del comercio para revisar el importe y el plan. En Cardano Preprod confirmas con una wallet CIP-30. Puedes empezar con esta orden de demo."), visual: <OnboardingOrderQR /> },
      { id: "niveles", doodle: "levitate", tint: "#fff4c2", kicker: tt("Tu línea crece contigo"), title: tt("Cada pago a tiempo te sube de nivel."), body: tt("Empiezas en Semilla con {0}. En Diamante llegas a {1}, con menos inicial y más cuotas.", usd(LEVELS[0]!.mainLimit, 0), usd(LEVELS[5]!.mainLimit, 0)), visual: <LevelStairs /> },
      { id: "cashback", doodle: "dancing", tint: "#e6edff", kicker: tt("Fundora Rewards"), title: tt("Pagar a tiempo te devuelve dinero."), body: tt("Ganas de {0}% a {1}% de cada cuota en cashback, y el doble con una racha de 12 pagos.", (CASHBACK_BPS[0]! / 100).toLocaleString(intlLocale), (CASHBACK_BPS[5]! / 100).toLocaleString(intlLocale)), visual: <CashbackCoins /> },
      { id: "confianza", doodle: "meditating", tint: "#f1ecff", kicker: tt("Seguro por diseño"), title: tt("Tu dinero no sale de tu wallet."), body: tt("Cada regla es un contrato en Cardano que puedes leer. Te verificas una vez y tus documentos nunca llegan a la blockchain."), visual: <TrustTiles /> },
    ],
    [],
  );
  const total = slides.length + 1;
  const last = i === total - 1;
  const go = (n: number) => {
    const to = Math.max(0, Math.min(total - 1, n));
    if (to === i) return;
    setDir(to > i ? 1 : -1);
    setI(to);
  };

  // Focus in, keys, and focus back to where it was on close.
  useEffect(() => {
    returnTo.current = document.activeElement;
    panel.current?.focus();
    return () => (returnTo.current as HTMLElement | null)?.focus?.();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
      else if (e.key === "Tab" && panel.current) {
        const f = [...panel.current.querySelectorAll<HTMLElement>("button, a[href], select, input")].filter((el) => !el.hasAttribute("disabled"));
        if (!f.length) return;
        const [first, end] = [f[0]!, f[f.length - 1]!];
        if (e.shiftKey && document.activeElement === first) (e.preventDefault(), end.focus());
        else if (!e.shiftKey && document.activeElement === end) (e.preventDefault(), first.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Swipe between screens.
  const start = useRef<number | null>(null);
  const onDown = (e: ReactPointerEvent) => (start.current = e.pointerType === "mouse" ? null : e.clientX);
  const onUp = (e: ReactPointerEvent) => {
    if (start.current === null) return;
    const dx = e.clientX - start.current;
    start.current = null;
    if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1));
  };

  const finish = (then?: () => void) => {
    onClose();
    then?.();
  };
  const s = slides[i];

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-ink/60 backdrop-blur-[3px] sm:items-center sm:p-6">
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={tt("Bienvenida a Fundora")}
        onPointerDown={onDown}
        onPointerUp={onUp}
        className="sheet relative flex w-full flex-col overflow-hidden bg-white outline-none sm:max-h-[min(720px,94dvh)] sm:max-w-[960px] sm:rounded-[2rem] sm:shadow-2xl"
      >
        {/* Progress, story style: one segment per screen. */}
        <div className="flex items-center gap-3 px-5 pt-[max(env(safe-area-inset-top),16px)] sm:px-7 sm:pt-6">
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {Array.from({ length: total }, (_, n) => (
              <button key={n} tabIndex={-1} onClick={() => go(n)} className="h-1.5 flex-1 overflow-hidden rounded-full bg-mist">
                <span className={`block h-full rounded-full bg-ink transition-[width] duration-500 ease-out ${n <= i ? "w-full" : "w-0"}`} />
              </button>
            ))}
          </div>
          <span className="sr-only" aria-live="polite">{tt("Pantalla {0} de {1}", i + 1, total)}</span>
          {!last && (
            <button onClick={() => finish()} className="rounded-full px-3 py-1.5 text-[13.5px] font-bold text-slate hover:bg-fog">
              {tt("Saltar")}
            </button>
          )}
          <button aria-label={tt("Cerrar")} onClick={() => finish()} className="grid h-9 w-9 place-items-center rounded-full bg-fog hover:bg-mist">
            <X size={16} weight="bold" />
          </button>
        </div>

        {lostHint && (
          <div className="mx-5 mt-3 rounded-2xl border border-moss/25 bg-[#dcfbec] px-4 py-2.5 text-[13px] font-semibold text-ink sm:mx-7">
            {tt("¿Estás perdido? Te mostramos el recorrido de nuevo para que ubiques todo rápido.")}
          </div>
        )}
        <div key={i} className={`${dir > 0 ? "tour-in-right" : "tour-in-left"} scroll-thin flex flex-1 flex-col overflow-y-auto`}>
          {s ? (
            <div className="grid flex-1 grid-cols-1 items-center gap-6 px-5 pb-4 pt-5 sm:px-10 md:grid-cols-[1.05fr_1fr] md:gap-10 md:py-8">
              <div className="relative order-1 mx-auto w-full max-w-[420px] md:order-none">
                <div className="relative aspect-[0.92] w-full rounded-[1.75rem] p-5 sm:aspect-[1.1]" style={{ background: s.tint }}>
                  {s.visual}
                </div>
                <Doodle name={s.doodle} className="tour-float absolute -bottom-6 -right-3 h-28 w-28 md:-right-8 md:h-36 md:w-36" />
              </div>
              <div className="order-2 md:order-none">
                <p className="text-[12.5px] font-extrabold uppercase tracking-[0.16em] text-moss">{s.kicker}</p>
                <h2 className="mt-2 text-balance font-display text-[30px] font-extrabold leading-[1.05] tracking-tight md:text-[40px]">{s.title}</h2>
                <p className="mt-4 text-[16px] leading-relaxed text-slate md:text-[17px]">{s.body}</p>
              </div>
            </div>
          ) : (
            <StartChoices
              onDemo={() => finish(() => (enterDemo(), nav.go("inicio")))}
              onWallet={() => finish(nav.openWallet)}
              onLook={() => finish()}
            />
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-mist px-5 py-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:px-7">
          <button onClick={() => go(i - 1)} disabled={i === 0} className="btn-ghost inline-flex h-11 items-center gap-2 px-4 text-sm disabled:invisible">
            <ArrowLeft size={16} />{" "}{tt("Atrás")}
          </button>
          {!last ? (
            <button onClick={() => go(i + 1)} className="btn-neon inline-flex h-11 items-center gap-2 px-6 text-sm">
              {i === total - 2 ? tt("Empezar") : tt("Siguiente")}{" "}<ArrowRight size={16} />
            </button>
          ) : (
            <p className="text-[13px] text-slate">{tt("Puedes volver a ver esto en Configuración.")}</p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function StartChoices({ onDemo, onWallet, onLook }: { onDemo: () => void; onWallet: () => void; onLook: () => void }) {
  const lang = LOCALES.find((l) => l.id === locale);
  const choices = [
    { icon: <Sparkles size={22} />, title: tt("Probar la demo"), body: tt("Todo el flujo con datos de ejemplo. Sin wallet y sin dinero real."), tag: tt("Recomendado"), onClick: onDemo, primary: true },
    { icon: <Wallet size={22} />, title: tt("Conectar mi wallet"), body: tt("Eternl, Lace, Nami o cualquier wallet CIP-30, en la red de prueba preprod."), onClick: onWallet },
    { icon: <ArrowRight size={22} />, title: tt("Solo mirar"), body: tt("Explora la tienda y simula compras. Puedes conectarte cuando quieras."), onClick: onLook },
  ];
  return (
    <div className="flex flex-1 flex-col px-5 pb-6 pt-6 sm:px-10 md:pt-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[12.5px] font-extrabold uppercase tracking-[0.16em] text-moss">{tt("Último paso")}</p>
          <h2 className="mt-2 font-display text-[30px] font-extrabold leading-[1.05] tracking-tight md:text-[40px]">{tt("¿Cómo quieres empezar?")}</h2>
        </div>
        <Doodle name="sprinting" className="tour-float hidden h-28 w-36 shrink-0 md:block" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
        {choices.map((c) => (
          <button
            key={c.title}
            onClick={c.onClick}
            className={`group relative flex flex-col items-start rounded-[1.4rem] border p-5 text-left transition hover:-translate-y-0.5 focus-visible:-translate-y-0.5 ${c.primary ? "border-ink bg-ink text-white" : "border-mist bg-white hover:border-ink"}`}
          >
            {c.tag && <span className="absolute right-4 top-4 rounded-full bg-neon px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-ink">{c.tag}</span>}
            <span className={`grid h-11 w-11 place-items-center rounded-2xl ${c.primary ? "bg-neon text-ink" : "bg-mint text-ink"}`}>{c.icon}</span>
            <span className="mt-4 font-display text-[19px] font-bold">{c.title}</span>
            <span className={`mt-1.5 text-[14px] leading-snug ${c.primary ? "text-white/75" : "text-slate"}`}>{c.body}</span>
          </button>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-fog px-4 py-3 text-[14px]">
        <span>{tt("Idioma detectado: {0}", lang?.name ?? locale)}</span>
        <LanguagePicker compact />
      </div>
    </div>
  );
}

/** "Welcome to Fundora", in ink, with the name drawn as the logo. */
function WelcomeKicker() {
  return (
    <span className="flex flex-wrap items-center text-[15px] font-bold normal-case tracking-normal text-ink md:text-[16px]">
      <WithLockup text={tt("Bienvenido a Fundora")} className="h-[20px] md:h-[22px]" />
    </span>
  );
}

// ---- the animated scenes, one per screen ----

function OnboardingOrderQR() {
  const url = useMemo(() => orderLink("techstore", { amount: "120.00", note: tt("Compra de accesorios"), demo: true }), []);
  return (
    <div className="mx-auto w-full max-w-[16rem] rounded-3xl border border-mist bg-white p-4 text-center shadow-lg">
      <Lockup className="mx-auto mb-4 h-[20px]" />
      <QrTile value={url} label={tt("QR escaneable de la orden demo")} />
      <p className="my-3 text-xs font-bold text-moss">{tt("Demo · TechStore · $120.00")}</p>
      <a href={url} target="_blank" rel="noreferrer" className="btn-ink inline-flex min-h-11 items-center gap-2 px-4 text-sm">
        {tt("Abrir orden demo")}<ArrowRight size={15} aria-hidden />
      </a>
    </div>
  );
}

function SplitReceipt() {
  const q = quote(1, 300_000_000n, 400);
  const stubs = [
    { label: tt("HOY · inicial"), amount: q.downPayment, on: true },
    ...Array.from({ length: q.installments }, (_, n) => ({ label: tt("Día {0}", 15 * (n + 1)), amount: n === q.installments - 1 ? q.lastInstallment : q.installment, on: false })),
  ];
  return (
    <div className="absolute inset-0 flex items-center px-5 sm:px-7">
      <div className="w-[76%] max-w-[300px] -rotate-[1.5deg] drop-shadow-[0_18px_26px_rgba(14,19,17,0.16)]">
        <div className="receipt print px-5 pb-6 pt-6 font-mono text-[12px] text-ink sm:text-[12.5px]" aria-label={tt("Ticket de ejemplo")}>
          <div className="text-center">
            <Lockup className="mx-auto h-[17px]" />
            <p className="mt-0.5 text-[10.5px] text-slate">{tt("Ticket N.º {0}", "000014")}</p>
          </div>
          <div className="my-2.5 border-t-2 border-dashed border-ink/15" aria-hidden />
          <div className="flex justify-between gap-3">
            <span className="truncate">{tt("Audífonos")}</span>
            <span className="tabular shrink-0">{usd(q.price)}</span>
          </div>
          <div className="my-2.5 border-t-2 border-dashed border-ink/15" aria-hidden />
          {stubs.map((st, n) => (
            <div key={n} className="tear" style={{ animationDelay: `${600 + n * 160}ms` }}>
              {n > 0 && <div className="perf -mx-5 my-1" aria-hidden />}
              <div className={`flex items-center justify-between py-0.5 ${st.on ? "font-bold" : ""}`}>
                <span className="flex items-center gap-2">
                  <span className={`grid h-[18px] w-[18px] place-items-center rounded-full text-[9.5px] ${st.on ? "bg-neon" : "bg-fog"}`}>{st.on ? <Check size={10} weight="bold" /> : n}</span>
                  {st.label}
                </span>
                <span className="tabular">{usd(st.amount)}</span>
              </div>
            </div>
          ))}
          <div className="my-2.5 border-t-2 border-dashed border-ink/15" aria-hidden />
          <div className="flex justify-between">
            <span>{tt("Intereses")}</span>
            <span className="tabular rounded bg-mint px-1.5 font-bold text-moss">$0.00</span>
          </div>
          <div className="mt-1 flex justify-between text-[13.5px] font-bold">
            <span>{tt("Total")}</span>
            <span className="tabular">{usd(q.price)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function LevelStairs() {
  return (
    <div className="in absolute inset-5 flex items-end gap-1.5">
      {LEVELS.map((l, n) => (
        <div key={l.level} className="flex flex-1 flex-col items-center">
          <LevelBadge level={l.level} size={26} className="mb-1.5" />
          <div className="grow-bar relative w-full rounded-t-xl bg-ink" style={{ height: `${34 + n * 30}px`, ["--d" as string]: `${n * 90}ms` }}>
            <span className="absolute inset-x-0 top-0 h-1.5 rounded-t-xl bg-neon" aria-hidden />
            <span className="absolute inset-x-0 top-3 text-center font-display text-[11px] font-bold text-white">{usd(l.mainLimit, 0)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function CashbackCoins() {
  const rows = [
    { label: tt("Cuota 1 · a tiempo"), v: "+$0.20" },
    { label: tt("Cuota 2 · a tiempo"), v: "+$0.20" },
    { label: tt("Cuota 3 · racha ×1,2"), v: "+$0.24" },
  ];
  return (
    <div className="absolute inset-5 flex flex-col justify-center gap-2.5">
      {rows.map((r, n) => (
        <div key={r.label} className="tear flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-[0_10px_24px_-18px_rgba(14,19,17,.5)]" style={{ ["--d" as string]: `${200 + n * 220}ms` }}>
          <span className="flex items-center gap-2.5 text-[14px] font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-sun"><IconCoins size={17} /></span>
            {r.label}
          </span>
          <span className="font-display text-[16px] font-bold text-moss">{r.v}</span>
        </div>
      ))}
      <p className="tear mt-1 text-center text-[13px] font-bold text-lav-ink" style={{ ["--d" as string]: "900ms" }}>{tt("Lo canjeas en fUSD cuando quieras")}</p>
    </div>
  );
}

function TrustTiles() {
  const tiles = [
    { icon: <Wallet size={20} />, t: tt("Sin custodia") },
    { icon: <ShieldCheck size={20} />, t: tt("78 pruebas del contrato") },
    { icon: <BadgeCheck size={20} />, t: tt("Verificación una vez") },
    { icon: <Lock size={20} />, t: tt("Sin datos personales on-chain") },
  ];
  return (
    <div className="absolute inset-5 grid grid-cols-2 gap-2.5">
      {tiles.map((x, n) => (
        <div key={x.t} className="tear flex flex-col justify-between rounded-2xl bg-white p-3.5" style={{ ["--d" as string]: `${150 + n * 150}ms` }}>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-neon">{x.icon}</span>
          <span className="text-[13.5px] font-bold leading-tight">{x.t}</span>
        </div>
      ))}
    </div>
  );
}

// ---- "first steps" checklist on the home page ----

const HIDE_KEY = "fundora.firststeps.hidden";

export function FirstSteps({ nav }: { nav: Nav }) {
  const { wallet, demo, profile, plans, activity, run, busy } = useFundora();
  const kyc = useKyc();
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDE_KEY) === "1");
  const steps = [
    { id: "wallet", done: Boolean(wallet || demo), title: tt("Conecta tu wallet"), body: tt("O prueba la demo, sin wallet."), cta: tt("Conectar"), action: nav.openWallet },
    {
      id: "profile",
      done: Boolean(profile),
      title: tt("Abre tu perfil Fundora"),
      body: tt("Gratis y una sola vez. Guarda tu nivel y tu línea."),
      cta: tt("Abrir perfil"),
      action: () => void run("profile", (c) => c.openProfile(), { kind: "profile", title: tt("Perfil Fundora abierto"), detail: tt("Nivel 1 · Semilla"), success: tt("Perfil creado") }),
    },
    { id: "kyc", done: kyc.tier >= 1, title: tt("Verifica tu identidad"), body: tt("Unos 3 minutos. Desbloquea hasta {0}.", "$5,000"), cta: tt("Verificar"), action: () => nav.go("verificacion") },
    { id: "buy", done: plans.length > 0 || activity.some((a) => a.kind === "purchase"), title: tt("Haz tu primera compra"), body: tt("Paga la inicial y llévatelo hoy."), cta: tt("Ir a la tienda"), action: () => nav.go("explorar") },
    { id: "pay", done: activity.some((a) => a.kind === "payment"), title: tt("Paga una cuota a tiempo"), body: tt("Ganas cashback y subes de nivel."), cta: tt("Ver mis cuotas"), action: () => nav.go("cuotas") },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  if (hidden) return null;
  const hide = () => (localStorage.setItem(HIDE_KEY, "1"), setHidden(true));
  const pct = doneCount / steps.length;

  return (
    <section aria-label={tt("Primeros pasos")} className="card relative overflow-hidden">
      <div className="flex flex-col gap-5 p-5 md:flex-row md:items-center md:p-6">
        <div className="flex items-center gap-4 md:w-[300px] md:shrink-0">
          <Ring value={pct} label={`${doneCount}/${steps.length}`} />
          <div className="min-w-0">
            <p className="font-display text-[19px] font-bold leading-tight">{next ? tt("Primeros pasos") : tt("¡Todo listo!")}</p>
            <p className="mt-0.5 text-[13.5px] text-slate">{next ? tt("{0} de {1} completados", doneCount, steps.length) : tt("Ya sabes usar Fundora. Sigue pagando a tiempo para subir de nivel.")}</p>
            <button onClick={openTour} className="link mt-1 text-[13px] font-semibold">{tt("Ver la introducción")}</button>
          </div>
        </div>
        <ol className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-5">
          {steps.map((s, n) => {
            const current = s === next;
            return (
              <li key={s.id} className={`relative flex rounded-2xl border transition ${current ? "flex-col border-ink bg-ink p-3.5 text-white" : `flex-row items-center gap-3 px-3.5 py-2.5 sm:flex-col sm:items-start sm:gap-0 sm:py-3.5 ${s.done ? "border-transparent bg-mint/60" : "border-mist bg-white"}`}`}>
                <span className={`grid h-7 w-7 place-items-center rounded-full text-[12px] font-extrabold ${s.done ? "bg-moss text-white" : current ? "bg-neon text-ink" : "bg-fog text-slate"}`}>
                  {s.done ? <Check size={14} weight="bold" /> : n + 1}
                </span>
                <span className={`text-[14px] font-bold leading-tight ${current ? "mt-2.5" : "sm:mt-2.5"} ${s.done ? "text-ink/70 line-through decoration-moss/50" : ""}`}>{s.title}</span>
                {current && (
                  <>
                    <span className="mt-1 text-[12.5px] leading-snug text-white/70">{s.body}</span>
                    <button onClick={s.action} disabled={busy !== null} className="btn-neon mt-3 h-9 w-full px-3 text-[13px] disabled:opacity-50">
                      {s.cta}
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ol>
        <button onClick={hide} aria-label={tt("Ocultar primeros pasos")} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-slate hover:bg-fog md:static md:self-start">
          <X size={15} />
        </button>
      </div>
    </section>
  );
}

function Ring({ value, label }: { value: number; label: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid h-16 w-16 shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" stroke="#e4e9e6" strokeWidth="7" />
        <circle cx="32" cy="32" r={r} fill="none" stroke="#1ee38a" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value)} className="transition-[stroke-dashoffset] duration-700 ease-out" />
      </svg>
      <span className="font-display text-[15px] font-bold tabular-nums">{label}</span>
    </div>
  );
}
