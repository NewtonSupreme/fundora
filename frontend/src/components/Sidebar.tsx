import {
  Activity,
  CalendarClock,
  Compass,
  Crown,
  FileText,
  HelpCircle,
  Home,
  PiggyBank,
  Settings,
  Store,
  Wallet,
} from "lucide-react";

import type { Nav, Page } from "../App";
import { Logo } from "./Logo";

const ITEMS: { id: Page; label: string; icon: typeof Home }[] = [
  { id: "inicio", label: "Inicio", icon: Home },
  { id: "financiacion", label: "Mi financiación", icon: FileText },
  { id: "explorar", label: "Explorar", icon: Compass },
  { id: "cuotas", label: "Mis cuotas", icon: CalendarClock },
  { id: "comercios", label: "Comercios", icon: Store },
  { id: "club", label: "Fundora Club", icon: Crown },
  { id: "invertir", label: "Invertir", icon: PiggyBank },
  { id: "actividad", label: "Actividad", icon: Activity },
  { id: "wallet", label: "Wallet", icon: Wallet },
  { id: "configuracion", label: "Configuración", icon: Settings },
  { id: "soporte", label: "Soporte", icon: HelpCircle },
];

export function Sidebar({ page, nav }: { page: Page; nav: Nav }) {
  return (
    <aside className="scroll-thin hidden w-[236px] shrink-0 flex-col overflow-y-auto bg-ink px-4 pb-5 pt-9 lg:flex">
      <button onClick={() => nav.go("inicio")} className="px-3 text-left">
        <Logo />
      </button>
      <nav className="mt-9 flex flex-col gap-1.5">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const active = page === id;
          return (
            <button
              key={id}
              onClick={() => nav.go(id)}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center gap-4 rounded-xl px-4 py-3 text-[15.5px] font-medium transition ${
                active
                  ? "glow bg-gradient-to-r from-neon-2 to-[#0fa362] text-white"
                  : "text-white/80 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon size={21} strokeWidth={1.8} className={active ? "" : "text-white/75 group-hover:text-neon"} />
              {label}
            </button>
          );
        })}
      </nav>
      <div className="relative mt-8 overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-ink-2 to-ink px-4 pb-32 pt-6 text-center">
        <CardanoDots />
        <p className="mt-3 text-[15px] font-semibold text-neon">Powered by</p>
        <p className="text-lg font-extrabold leading-tight text-white">Cardano</p>
        <p className="relative mt-3 text-[12.5px] leading-snug text-white/75">
          Transparencia.
          <br />
          Confianza. Futuro.
        </p>
        <img src="/img/waves.jpg" alt="" className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full object-cover object-bottom opacity-90 [mask-image:linear-gradient(180deg,transparent,black_35%)]" />
      </div>
    </aside>
  );
}

/** The Cardano mark, drawn as rings of dots. */
export function CardanoDots({ size = 44 }: { size?: number }) {
  const rings = [
    { r: 0, n: 1, d: 3.2 },
    { r: 7, n: 6, d: 2.6 },
    { r: 13.5, n: 12, d: 2.2 },
    { r: 19.5, n: 18, d: 1.6 },
  ];
  return (
    <svg width={size} height={size} viewBox="-22 -22 44 44" className="mx-auto" aria-hidden>
      {rings.flatMap(({ r, n, d }) =>
        Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2;
          return <circle key={`${r}-${i}`} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={d} fill="#1ee38a" />;
        }),
      )}
    </svg>
  );
}
