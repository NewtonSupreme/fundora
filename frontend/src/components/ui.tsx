import { type PlanStatus } from "fundora-off-chain";
import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";

import { useFundora } from "../lib/store";
import { Doodle, type DoodleName } from "./Art";
import { Check, FastForward, FlaskConical, Info, Loader2, LogOut, RotateCcw, X } from "./icons";
import { tt } from "../i18n";

/** The body of a page, under its header. */
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`px-4 pb-14 pt-1 md:px-7 ${className}`}>{children}</section>;
}

export function PageHeader({ title, subtitle, children, doodle }: { title: string; subtitle?: string; children?: ReactNode; doodle?: DoodleName }) {
  return (
    <div className="relative flex flex-wrap items-end justify-between gap-3 px-4 pb-4 pt-1.5 md:gap-4 md:px-7 md:pb-6 md:pt-2">
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-[26px] font-bold leading-tight tracking-tight text-ink md:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-slate md:mt-1.5 md:text-[15px]">{subtitle}</p>}
      </div>
      {children}
      {doodle && (
        // The page's mascot, standing on a mint mark: decoration, hidden from assistive tech.
        <div className="pointer-events-none relative -mb-6 hidden h-[118px] w-[150px] shrink-0 md:block" aria-hidden>
          <span className="absolute bottom-3 left-1/2 h-5 w-[78%] -translate-x-1/2 rounded-[50%] bg-neon/35 blur-[1px]" />
          <Doodle name={doodle} className="float relative h-full w-full" />
        </div>
      )}
    </div>
  );
}

export function SectionTitle({ title, action, onAction, className = "mb-3.5" }: { title: string; action?: string; onAction?: () => void; className?: string }) {
  return (
    <div className={`flex items-end justify-between gap-3 ${className}`}>
      <h2 className="font-display text-[20px] font-bold leading-tight tracking-tight md:text-[22px]">{title}</h2>
      {action && (
        <button onClick={onAction} className="link shrink-0 text-[14px]">
          {action}
        </button>
      )}
    </div>
  );
}

const STATUS: Record<PlanStatus, { label: string; cls: string }> = {
  current: { label: tt("Al día"), cls: "bg-mint text-moss" },
  grace: { label: tt("En gracia"), cls: "bg-amber-100 text-amber-800" },
  late: { label: tt("Atrasado"), cls: "bg-orange-100 text-orange-800" },
  default: { label: tt("En mora"), cls: "bg-red-100 text-red-700" },
  closed: { label: tt("Pagado"), cls: "bg-fog text-slate" },
};

export function StatusChip({ status }: { status: PlanStatus }) {
  const s = STATUS[status];
  return <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${s.cls}`}>{s.label}</span>;
}

export function Progress({ value, className = "", tone = "bg-neon" }: { value: number; className?: string; tone?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-mist ${className}`} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${tone} transition-[width] duration-700`} style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

/** An empty state: a hand-drawn illustration, a title and the way forward. */
export function Empty({
  doodle = "reading",
  title,
  body,
  action,
  onAction,
  secondary,
  compact = false,
}: {
  doodle?: DoodleName;
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
  secondary?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? "px-4 py-6" : "px-6 py-10"}`}>
      <Doodle name={doodle} className={compact ? "h-28 w-36" : "h-40 w-52 md:h-48 md:w-64"} />
      <p className="mt-4 font-display text-[19px] font-bold tracking-tight">{title}</p>
      {body && <p className="mt-1.5 max-w-sm text-[14.5px] leading-relaxed text-slate">{body}</p>}
      {(action || secondary) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          {action && (
            <button onClick={onAction} className="btn-ink h-11 px-6 text-[14px]">
              {action}
            </button>
          )}
          {secondary}
        </div>
      )}
    </div>
  );
}

/** "Try the demo": the whole app with simulated data, no wallet needed. */
export function DemoButton({ className = "link text-[14px]", label = tt("Probar demo sin wallet") }: { className?: string; label?: string }) {
  const { enterDemo, demo } = useFundora();
  if (demo) return null;
  return (
    <button onClick={enterDemo} className={`${className} inline-flex items-center gap-2`}>
      {label}
    </button>
  );
}

export function ConnectPrompt({ onConnect, title = tt("Conecta tu wallet"), body }: { onConnect: () => void; title?: string; body?: string }) {
  return (
    <Empty
      doodle="selfie"
      title={title}
      body={body ?? tt("Usa una wallet Cardano (Lace, Eternl, Nami…) en la red preprod para ver tu crédito y tus cuotas.")}
      action={tt("Conectar wallet")}
      onAction={onConnect}
      secondary={<DemoButton />}
    />
  );
}

/** A dialog: a bottom sheet on phones, a centred card on larger screens. */
export function Modal({ title, onClose, children, footer, wide = false }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean | "xl" }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  // Portalled to <body> so a modal opened from inside a page covers the whole app.
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/55 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`sheet scroll-thin max-h-[94dvh] w-full overflow-y-auto rounded-t-[1.75rem] bg-white shadow-2xl sm:rounded-[1.75rem] ${wide === "xl" ? "sm:max-w-5xl" : wide ? "sm:max-w-3xl" : "sm:max-w-md"}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 px-5 pb-3 pt-2.5 backdrop-blur sm:px-6 sm:pt-4">
          <span className="mx-auto mb-2.5 block h-1.5 w-10 rounded-full bg-mist sm:hidden" aria-hidden />
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-[19px] font-bold tracking-tight">{title}</h3>
            <button aria-label={tt("Cerrar")} onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-fog text-ink transition hover:bg-mist">
              <X size={18} weight="bold" />
            </button>
          </div>
        </div>
        <div className={`px-5 pt-1 sm:px-6 ${footer ? "pb-4" : "pb-[max(env(safe-area-inset-bottom),20px)] sm:pb-6"}`}>{children}</div>
        {footer && <div className="sticky bottom-0 z-10 border-t border-mist bg-white px-5 pt-3 pb-[max(env(safe-area-inset-bottom),12px)] sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** A button that runs a transaction and shows the wallet's progress. */
export function TxButton({
  label,
  busyKey,
  onClick,
  className = "btn-ink h-10 px-4 text-[13px]",
  disabled,
}: {
  label: ReactNode;
  busyKey: string;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
}) {
  const { busy } = useFundora();
  const mine = busy === busyKey;
  return (
    <button onClick={onClick} disabled={disabled || busy !== null} className={`${className} inline-flex items-center justify-center gap-2`}>
      {mine && <Loader2 size={15} className="animate-spin" />}
      {mine ? tt("Firmando…") : label}
    </button>
  );
}

export function Sparkline({
  points,
  className = "",
  color = "#1ee38a",
  gradId = "spark",
}: {
  points: number[];
  className?: string;
  color?: string;
  gradId?: string;
}) {
  const w = 240;
  const h = 64;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const xy = points.map((p, i) => [(i / (points.length - 1)) * w, h - 6 - ((p - min) / (max - min || 1)) * (h - 14)] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.42" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${gradId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** A pastel notice, as used for "verify your number" prompts. */
export function Notice({ title, children, action, tone = "sky" }: { title: string; children?: ReactNode; action?: ReactNode; tone?: "sky" | "lav" | "mint" }) {
  const t = {
    sky: { box: "bg-sky-soft", icon: "text-sky-ink", link: "text-sky-ink" },
    lav: { box: "bg-lav-soft", icon: "text-lav-ink", link: "text-lav-ink" },
    mint: { box: "bg-mint", icon: "text-moss", link: "text-moss" },
  }[tone];
  return (
    <div className={`flex gap-3.5 rounded-[1.375rem] px-5 py-4 ${t.box}`}>
      <Info size={22} className={`mt-0.5 ${t.icon}`} />
      <div className="min-w-0 flex-1">
        <p className="font-bold leading-snug">{title}</p>
        {children && <div className="mt-1 text-[14px] leading-relaxed text-ink/80">{children}</div>}
        {action && <div className={`mt-2.5 ${t.link}`}>{action}</div>}
      </div>
    </div>
  );
}

export function NotDeployed() {
  return (
    <div className="px-4 pb-5 md:px-7">
      <Notice title={tt("Fundora aún no está desplegado en esta red")} action={<DemoButton className="link text-[14px]" label={tt("Abrir modo demo")} />}>{tt("Ejecuta")}{" "}<code className="rounded bg-white/70 px-1 font-mono text-[13px]">{tt("just deploy")}</code>{" "}{tt("para crear el protocolo (ver README), o recorre la app completa en modo demo.")}</Notice>
    </div>
  );
}

/** Shown on every page while demo mode is on: what it is and its controls. */
export function DemoBar() {
  const { demo, demoAdvance, demoReset, exitDemo, busy } = useFundora();
  if (!demo) return null;
  const btn =
    "inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-bold sm:h-9 sm:px-3.5 text-ink ring-1 ring-lav-line transition hover:ring-lav-ink disabled:opacity-50";
  return (
    <div className="px-4 pb-5 md:px-7">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 rounded-[1.375rem] bg-lav-soft px-3 py-2.5 sm:gap-x-4 sm:px-5 sm:py-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-lav-ink px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
          <FlaskConical size={13} weight="bold" /> <span className="hidden sm:inline">{tt("Modo demo")}</span><span className="sm:hidden">{tt("demo")}</span></span>
        <p className="hidden min-w-0 flex-1 text-[13.5px] leading-snug text-ink/80 sm:block">{tt("Datos de ejemplo, simulados en tu navegador con las mismas reglas del contrato.")}</p>
        <div className="ml-auto flex gap-2">
          <button className={btn} disabled={busy !== null} onClick={() => demoAdvance(7)} title={tt("Adelanta el reloj 7 días")}>
            <FastForward size={15} weight="bold" />{" "}{tt("+7 días")}</button>
          <button className={btn} disabled={busy !== null} onClick={demoReset} aria-label={tt("Reiniciar demo")} title={tt("Reiniciar demo")}>
            <RotateCcw size={15} weight="bold" /> <span className="hidden sm:inline">{tt("Reiniciar")}</span>
          </button>
          <button className={btn} onClick={exitDemo}>
            <LogOut size={15} weight="bold" />{" "}{tt("Salir")}</button>
        </div>
      </div>
    </div>
  );
}

/** The steps of a guided flow, as a segmented progress bar. Earlier steps can be revisited. */
export function FlowSteps({ steps, at, onJump }: { steps: string[]; at: number; onJump?: (i: number) => void }) {
  return (
    <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={tt("Pasos")}>
      {steps.map((label, i) => (
        <li key={label} className="min-w-0">
          <button
            type="button"
            disabled={!onJump || i >= at}
            onClick={() => onJump?.(i)}
            aria-current={i === at ? "step" : undefined}
            className="group block w-full text-left disabled:cursor-default"
          >
            <span className="block h-1.5 overflow-hidden rounded-full bg-mist">
              <span className={`block h-full rounded-full transition-all duration-500 ${i < at ? "w-full bg-ink" : i === at ? "w-full bg-neon" : "w-0"}`} />
            </span>
            <span className={`mt-1.5 flex items-center gap-1 text-[12px] font-bold ${i === at ? "text-ink" : i < at ? "text-moss group-hover:underline" : "text-slate/80"}`}>
              {i < at ? <Check size={12} weight="bold" className="shrink-0" /> : <span className="tabular-nums">{i + 1}</span>}
              <span className="truncate">{label}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** A footer that stays at the bottom of a modal while its content scrolls. */
export function StickyFooter({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 mt-6 border-t border-mist bg-white/95 px-5 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      {children}
    </div>
  );
}
