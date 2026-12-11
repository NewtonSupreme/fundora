import { type PlanStatus } from "fundora-off-chain";
import { ArrowRight, Loader2, Wallet, X } from "lucide-react";
import type { ReactNode } from "react";

import { useFundora } from "../lib/store";

/** The light content panel that sits under the dark header, as in the design. */
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`min-h-[calc(100vh-5rem)] rounded-tl-[2.2rem] bg-paper px-5 pb-10 pt-6 md:px-7 ${className}`}>
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 px-5 pb-7 pt-2 md:px-7">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[15px] text-white/65">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-[19px] font-extrabold tracking-tight">{title}</h2>
      {action && (
        <button onClick={onAction} className="flex items-center gap-1 text-[13px] font-semibold text-moss hover:underline">
          {action} <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
}

const STATUS: Record<PlanStatus, { label: string; cls: string }> = {
  current: { label: "Al día", cls: "bg-emerald-100 text-emerald-800" },
  grace: { label: "En gracia", cls: "bg-amber-100 text-amber-800" },
  late: { label: "Atrasado", cls: "bg-orange-100 text-orange-800" },
  default: { label: "En mora", cls: "bg-red-100 text-red-700" },
  closed: { label: "Pagado", cls: "bg-slate-100 text-slate-600" },
};

export function StatusChip({ status }: { status: PlanStatus }) {
  const s = STATUS[status];
  return <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${s.cls}`}>{s.label}</span>;
}

export function Progress({ value, className = "" }: { value: number; className?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-mist ${className}`}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-neon-2 to-neon transition-[width] duration-700"
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }}
      />
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function Empty({ icon, title, body, action, onAction }: { icon: ReactNode; title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#d5dfdb] px-6 py-10 text-center">
      <div className="mb-1 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-moss">{icon}</div>
      <p className="font-bold">{title}</p>
      {body && <p className="max-w-sm text-sm text-slate">{body}</p>}
      {action && (
        <button onClick={onAction} className="btn-moss mt-2 px-4 py-2 text-sm">
          {action}
        </button>
      )}
    </div>
  );
}

export function ConnectPrompt({ onConnect, title = "Conecta tu wallet", body }: { onConnect: () => void; title?: string; body?: string }) {
  return (
    <Empty
      icon={<Wallet size={22} />}
      title={title}
      body={body ?? "Usa una wallet Cardano (Lace, Eternl, Nami…) en la red preprod para ver tu crédito y tus cuotas."}
      action="Conectar wallet"
      onAction={onConnect}
    />
  );
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/55 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`rise max-h-[92vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl scroll-thin ${wide ? "max-w-3xl" : "max-w-md"}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-mist bg-white/95 px-6 py-4 backdrop-blur">
          <h3 className="text-lg font-extrabold">{title}</h3>
          <button aria-label="Cerrar" onClick={onClose} className="rounded-lg p-1.5 text-slate hover:bg-mist">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

/** A button that runs a transaction and shows the wallet's progress. */
export function TxButton({
  label,
  busyKey,
  onClick,
  className = "btn-moss px-4 py-2 text-[13px]",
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
      {mine ? "Firmando…" : label}
    </button>
  );
}

export function Sparkline({ points, className = "" }: { points: number[]; className?: string }) {
  const w = 240;
  const h = 64;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const xy = points.map((p, i) => [(i / (points.length - 1)) * w, h - 6 - ((p - min) / (max - min || 1)) * (h - 14)] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1ee38a" stopOpacity="0.45" />
          <stop offset="1" stopColor="#1ee38a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill="url(#spark)" />
      <path d={line} fill="none" stroke="#1ee38a" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function NotDeployed() {
  return (
    <div className="mx-5 mb-5 rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100 md:mx-7">
      Fundora aún no está desplegado en esta red. Ejecuta <code className="font-mono">just deploy</code> para crear el protocolo
      (ver README).
    </div>
  );
}
