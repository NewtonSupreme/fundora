import { useEffect, useRef } from "react";
import type { Nav, Page } from "../App";
import { asset } from "../lib/catalog";
import {
  Activity,
  type AppIcon,
  BadgeCheck,
  CalendarClock,
  Compass,
  Crown,
  FileText,
  HelpCircle,
  Home,
  IconCalendar,
  IconExchange,
  IconGift,
  IconScales,
  IconTruck,
  IconUser,
  Lock,
  PiggyBank,
  QrCode,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Wallet,
} from "./icons";
import { Logo } from "./Logo";
import { tt } from "../i18n";

type Item = { id: Page; label: string; icon: AppIcon };
const GROUPS: { title?: string; items: Item[]; small?: boolean }[] = [
  {
    items: [
      { id: "inicio", label: tt("Inicio"), icon: Home },
      { id: "explorar", label: tt("Explorar"), icon: Compass },
      { id: "comercios", label: tt("Comercios"), icon: Store },
      { id: "seguros", label: tt("Seguros"), icon: ShieldCheck },
    ],
  },
  {
    title: tt("Mis compras"),
    items: [
      { id: "financiacion", label: tt("Mi financiación"), icon: FileText },
      { id: "cuotas", label: tt("Mis cuotas"), icon: CalendarClock },
      { id: "envios", label: tt("Mis envíos"), icon: IconTruck },
      { id: "pagos", label: tt("Pagos y tasas"), icon: IconExchange },
      { id: "actividad", label: tt("Actividad"), icon: Activity },
    ],
  },
  {
    title: tt("Beneficios"),
    items: [
      { id: "club", label: "Fundora Club", icon: Crown },
      { id: "recompensas", label: tt("Recompensas"), icon: IconGift },
      { id: "invertir", label: tt("Invertir"), icon: PiggyBank },
      { id: "prestamos", label: tt("Préstamos"), icon: QrCode },
    ],
  },
  {
    title: tt("Cuenta"),
    items: [
      { id: "wallet", label: tt("Wallet"), icon: Wallet },
      { id: "verificacion", label: tt("Verificación"), icon: BadgeCheck },
      { id: "configuracion", label: tt("Configuración"), icon: Settings },
    ],
  },
  {
    title: tt("Ayuda"),
    small: true,
    items: [
      { id: "modalidades", label: tt("Cómo funciona"), icon: IconScales },
      { id: "soporte", label: tt("Soporte"), icon: HelpCircle },
      { id: "legal", label: tt("Centro de confianza"), icon: Lock },
    ],
  },
];

export function Sidebar({ page, nav }: { page: Page; nav: Nav }) {
  const ref = useRef<HTMLElement>(null);
  // Keep the current page's item in view when the sidebar is taller than the window.
  useEffect(() => {
    const aside = ref.current;
    const item = aside?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!aside || !item) return;
    const top = item.offsetTop - aside.offsetTop;
    if (top < aside.scrollTop || top + item.offsetHeight > aside.scrollTop + aside.clientHeight) {
      aside.scrollTo({ top: Math.max(0, top - aside.clientHeight / 2), behavior: "smooth" });
    }
  }, [page]);
  return (
    <aside ref={ref} className="on-dark scroll-thin hidden w-[244px] shrink-0 flex-col overflow-y-auto bg-ink px-4 pb-5 pt-8 lg:flex">
      <button onClick={() => nav.go("inicio")} className="px-3 text-left" aria-label={tt("Fundora, inicio")}>
        <Logo />
      </button>
      <nav className="mt-7 flex flex-col gap-4" aria-label={tt("Principal")}>
        {GROUPS.map((g, n) => (
          <div key={n} className="flex flex-col gap-0.5">
            {g.title && <p className="mb-1 px-4 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/40">{g.title}</p>}
            {g.items.map(({ id, label, icon: Icon }) => {
              const active = page === id || (id === "club" && page === "perfil");
              return (
                <button
                  key={id}
                  onClick={() => nav.go(id)}
                  aria-current={active ? "page" : undefined}
                  className={`group flex shrink-0 items-center gap-3.5 rounded-full px-4 text-left font-semibold transition ${g.small ? "h-9 text-[14px]" : "h-10 text-[15px]"} ${
                    active ? "bg-neon text-ink" : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  <Icon size={g.small ? 19 : 21} weight={active ? "fill" : "regular"} className={`shrink-0 ${active ? "" : "text-white/70 group-hover:text-neon"}`} />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="relative mt-8 overflow-hidden rounded-[1.375rem] border border-line bg-gradient-to-b from-ink-2 to-ink px-4 pb-32 pt-6 text-center">
        <CardanoDots />
        <p className="mt-3 text-[14px] font-semibold text-neon">{tt("Powered by")}</p>
        <p className="font-display text-lg font-bold leading-tight text-white">{tt("Cardano")}</p>
        <p className="relative mt-3 text-[12.5px] leading-snug text-white/70">{tt("Transparencia.")}<br />{tt("Confianza. Futuro.")}</p>
        <button onClick={() => nav.go("conoce")} className="btn-neon relative mt-4 px-4 py-2 text-[13px]">{tt("Conoce Fundora")}</button>
        <img src={asset("img/waves.jpg")} alt="" className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full object-cover object-bottom opacity-90 [mask-image:linear-gradient(180deg,transparent,black_35%)]" />
      </div>
    </aside>
  );
}

/** The Cardano mark, drawn as rings of dots. */
export function CardanoDots({ size = 44, color = "#1ee38a" }: { size?: number; color?: string }) {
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
          return <circle key={`${r}-${i}`} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={d} fill={color} />;
        }),
      )}
    </svg>
  );
}

const TABS: { id: Page; label: string; icon: AppIcon; also?: Page[] }[] = [
  { id: "inicio", label: tt("Inicio"), icon: Home },
  { id: "explorar", label: tt("Comprar"), icon: ShoppingBag, also: ["comercios", "seguros", "envios"] },
  { id: "cuotas", label: tt("Pagos"), icon: IconCalendar, also: ["financiacion"] },
  { id: "perfil", label: tt("Perfil"), icon: IconUser, also: ["club", "wallet", "configuracion", "soporte", "actividad", "invertir", "modalidades", "pagos", "recompensas", "verificacion", "legal"] },
];

/** Mobile tab bar, as in a shopping app, with the in-store QR payment in the middle. */
export function BottomNav({ page, nav }: { page: Page; nav: Nav }) {
  const tab = ({ id, label, icon: Icon, also = [] }: (typeof TABS)[number]) => {
    const active = page === id || also.includes(page);
    return (
      <button
        key={id}
        onClick={() => nav.go(id)}
        aria-current={active ? "page" : undefined}
        className={`relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 text-[12px] font-semibold transition ${active ? "text-ink" : "text-slate/80"}`}
      >
        <span className={`absolute -top-[7px] h-[3px] w-14 rounded-full transition ${active ? "bg-neon" : "bg-transparent"}`} aria-hidden />
        <Icon size={25} weight={active ? "fill" : "regular"} />
        {label}
      </button>
    );
  };
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-mist bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),4px)] pt-1.5 shadow-[0_-8px_24px_-18px_rgba(14,19,17,0.35)] backdrop-blur lg:hidden"
      aria-label={tt("Principal")}
    >
      <div className="mx-auto flex max-w-lg items-end">
        {TABS.slice(0, 2).map(tab)}
        <div className="flex flex-1 flex-col items-center">
          <button
            onClick={nav.payInStore}
            aria-label={tt("Pagar en tienda con QR")}
            className="-mt-8 grid h-[64px] w-[64px] place-items-center rounded-full border-[3.5px] border-neon bg-white text-ink shadow-[0_10px_22px_-10px_rgba(14,19,17,0.45)] transition active:scale-95"
          >
            <QrCode size={30} weight="bold" />
          </button>
          <span className="mt-0.5 text-[12px] font-semibold text-slate/80">QR</span>
        </div>
        {TABS.slice(2).map(tab)}
      </div>
    </nav>
  );
}
