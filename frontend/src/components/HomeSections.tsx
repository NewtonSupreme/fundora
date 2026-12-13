import { formatUnits, Fundora, installments, levelInfo, LEVELS, lineLimit, minDownPayment, nextDueAmount, parseUnits, planStatus } from "fundora-off-chain";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import type { Nav } from "../App";
import { asset, CATEGORIES, MERCHANT_BRAND, MERCHANT_NAMES, photo, type Product, PRODUCTS } from "../lib/catalog";
import { ada, usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { CATEGORY_ICON, Doodle, type DoodleName, LevelBadge, MerchantLogo, ProductPhoto } from "./Art";
import { Avatar } from "./Avatar";
import { useUserAvatar } from "../lib/userAvatar";
import {
  type AppIcon,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  IconCalendar,
  IconCar,
  IconCrown,
  IconHandCoins,
  IconHeartbeat,
  IconHouse,
  IconLifebuoy,
  IconLotus,
  IconMoto,
  IconReceipt,
  IconScan,
  IconShield,
  IconStore,
  IconUmbrella,
  ShieldCheck,
  Sparkles,
} from "./icons";
import { INSURANCE_LINES, type InsuranceKind, usdUnits } from "../lib/insurance";
import { planLabel, usePay } from "./PlanRow";
import { PayInstallmentModal } from "./PayCurrencyPicker";
import { useMerchantIds } from "./StoreModal";
import { Sparkline, TxButton } from "./ui";
import { PayMarkRow } from "./PayMarks";
import { METHODS } from "../lib/payments";
import { useRates } from "../lib/rates";
import { tt } from "../i18n";

const DAY = 86_400_000;

/** The current time, ticking every `ms`. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** "$1,234" with the cents raised, as price tags print them. */
export function Money({ value, className = "", whole = false }: { value: bigint; className?: string; whole?: boolean }) {
  const [int, cents] = usd(value).split(".");
  return (
    <span className={`tabular whitespace-nowrap ${className}`}>
      {int}
      {!whole && <sup className="ml-[1px] align-[0.55em] text-[0.48em] font-bold">{cents}</sup>}
    </span>
  );
}

// ---------------------------------------------------------------- promos

type Promo = { key: string; node: ReactNode };

/** A swipeable row of promo cards; the next card peeks in on phones. */
export function PromoCarousel({ slides }: { slides: Promo[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const go = (n: number) => {
    const el = rail.current;
    const child = el?.children[n] as HTMLElement | undefined;
    if (el && child) el.scrollTo({ left: child.offsetLeft - el.offsetLeft, behavior: "smooth" });
  };
  useEffect(() => {
    if (hold || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => go((i + 1) % slides.length), 7000);
    return () => clearTimeout(t);
  }, [i, hold, slides.length]);
  const onScroll = () => {
    const el = rail.current;
    if (!el || !el.children[0]) return;
    const w = (el.children[0] as HTMLElement).offsetWidth + 14;
    setI(Math.min(slides.length - 1, Math.round(el.scrollLeft / w)));
  };
  return (
    <section
      aria-roledescription="carrusel"
      aria-label={tt("Promociones")}
      className="group/c relative min-w-0"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onTouchStart={() => setHold(true)}
      onFocus={() => setHold(true)}
    >
      <div ref={rail} onScroll={onScroll} className="rail !gap-3.5 -mx-4 scroll-px-4 px-4 md:mx-0 md:scroll-px-0 md:px-0">
        {slides.map((s, n) => (
          <div key={s.key} className="w-[88%] md:w-full" aria-hidden={n !== i} role="group" aria-label={tt("{0} de {1}", n + 1, slides.length)}>
            {s.node}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-center gap-1.5">
        {slides.map((s, n) => (
          <button
            key={s.key}
            aria-label={tt("Ver promoción {0}", n + 1)}
            aria-current={n === i}
            onClick={() => go(n)}
            className={`h-2 rounded-full transition-all duration-300 ${n === i ? "w-7 bg-ink" : "w-2 bg-ink/20 hover:bg-ink/40"}`}
          />
        ))}
      </div>
      <button
        aria-label={tt("Anterior")}
        onClick={() => go((i + slides.length - 1) % slides.length)}
        className="absolute left-3 top-[calc(50%-14px)] hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md opacity-0 transition group-hover/c:opacity-100 md:grid"
      >
        <ChevronLeft size={18} weight="bold" />
      </button>
      <button
        aria-label={tt("Siguiente")}
        onClick={() => go((i + 1) % slides.length)}
        className="absolute right-3 top-[calc(50%-14px)] hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md opacity-0 transition group-hover/c:opacity-100 md:grid"
      >
        <ChevronRight size={18} weight="bold" />
      </button>
    </section>
  );
}

/** A pastel promo card: a bold headline and a hand-drawn illustration. */
export function PromoCard({
  bg,
  kicker,
  title,
  body,
  cta,
  onClick,
  doodle,
  dark = false,
}: {
  bg: string;
  kicker?: string;
  title: ReactNode;
  body: string;
  cta: string;
  onClick: () => void;
  doodle: DoodleName;
  dark?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`group relative flex h-full min-h-[208px] w-full items-center overflow-hidden rounded-[1.6rem] px-5 py-6 text-left ring-1 ring-black/[0.04] md:min-h-[340px] md:px-10 ${dark ? "on-dark text-white" : "text-ink"}`}
      style={{ background: bg }}
    >
      <div className="relative z-10 max-w-[60%] md:max-w-[52%]">
        {kicker && <p className={`text-[12.5px] font-bold uppercase tracking-wider md:text-[13px] ${dark ? "text-neon" : "opacity-60"}`}>{kicker}</p>}
        <h2 className="mt-1 font-display text-[22px] font-bold leading-[1.1] tracking-tight md:mt-2 md:text-[42px] md:leading-[1.05]">{title}</h2>
        <p className={`mt-2 text-[14px] leading-snug md:mt-3 md:text-[17px] ${dark ? "text-white/80" : "text-ink/75"}`}>{body}</p>
        <span className={`mt-6 hidden h-12 items-center gap-2 rounded-full px-6 text-[15px] font-bold md:inline-flex ${dark ? "bg-neon text-ink" : "bg-ink text-white"}`}>
          {cta} <ArrowRight size={17} weight="bold" className="transition group-hover:translate-x-0.5" />
        </span>
      </div>
      <Doodle
        name={doodle}
        ink={dark ? "#ffffff" : "#0e1311"}
        className="pointer-events-none absolute -bottom-2 right-0 h-[78%] w-[52%] transition duration-500 group-hover:scale-[1.03] md:right-6 md:h-[88%] md:w-[46%]"
      />
      <ChevronRight size={22} weight="bold" className="absolute right-3.5 top-1/2 -translate-y-1/2 opacity-60 md:hidden" />
    </button>
  );
}

/** The design's hero: the brand story with its photo. */
export function HeroPromo({ nav }: { nav: Nav }) {
  return (
    <div className="on-dark relative flex h-full min-h-[208px] overflow-hidden rounded-[1.6rem] bg-ink md:min-h-[340px]">
      <img
        src={asset("img/hero-photo.webp")}
        alt=""
        className="absolute inset-y-0 right-0 h-full w-[62%] object-cover object-[40%_20%] [mask-image:linear-gradient(90deg,transparent_0%,black_32%)] md:w-[50%] md:object-[50%_18%]"
      />
      <div className="relative z-10 flex max-w-[64%] flex-col justify-center px-5 py-6 md:max-w-[50%] md:px-10">
        <h1 className="font-display text-[24px] font-bold leading-[1.05] tracking-tight text-white md:text-[46px]">{tt("Tu próximo paso,")}{" "}<span className="text-neon">{tt("financiado.")}</span>
        </h1>
        <p className="mt-2 text-[14px] leading-snug text-white/80 md:mt-4 md:text-[17px]">
          <span className="md:hidden">{tt("Compra hoy y paga en cuotas, sin intereses.")}</span>
          <span className="hidden md:inline">{tt("Compra hoy y paga en cuotas sin intereses, con contratos inteligentes en Cardano.")}</span>
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3 md:mt-7">
          <button onClick={() => nav.go("explorar")} className="btn-neon inline-flex h-11 items-center gap-2 whitespace-nowrap px-5 text-[14px] md:h-12 md:px-6 md:text-[15px]">
            <span className="md:hidden">{tt("Ver ofertas")}</span>
            <span className="hidden md:inline">{tt("Explorar ofertas")}</span>
            <ArrowRight size={17} weight="bold" />
          </button>
        </div>
        <div className="mt-6 hidden flex-wrap gap-5 text-[13px] text-white/75 md:flex">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck size={18} className="text-neon" />{" "}{tt("0% interés")}</span>
          <span className="inline-flex items-center gap-2">
            <Sparkles size={18} className="text-neon" />{" "}{tt("Aprobación al instante")}</span>
        </div>
      </div>
    </div>
  );
}

/** A deep-blue product promo, with three product photos fanned out. */
export function ProductsPromo({ nav }: { nav: Nav }) {
  const pics = ["console", "headphones", "watch"];
  return (
    <button onClick={() => nav.go("explorar", "cat:tech")} className="on-dark group relative flex h-full min-h-[208px] w-full overflow-hidden rounded-[1.6rem] bg-[#22397a] text-left text-white md:min-h-[340px]">
      <div className="relative z-10 max-w-[58%] px-5 py-6 md:max-w-[46%] md:px-10 md:py-10">
        <p className="text-[12.5px] font-bold uppercase tracking-wider text-[#a9c4ff]">{tt("TechStore · hasta 6 cuotas")}</p>
        <h2 className="mt-1 font-display text-[22px] font-bold leading-[1.1] tracking-tight md:mt-2 md:text-[42px] md:leading-[1.05]">{tt("Regalos inolvidables")}</h2>
        <p className="mt-2 text-[14px] leading-snug text-white/80 md:mt-3 md:text-[17px]">{tt("Consolas, audio y relojes que sí caben en tu línea.")}</p>
        <span className="mt-6 hidden h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-bold text-ink md:inline-flex">{tt("Ver tecnología")}{" "}<ArrowRight size={17} weight="bold" />
        </span>
      </div>
      <div className="pointer-events-none absolute -right-4 bottom-0 top-0 w-[50%] md:right-6 md:w-[48%]">
        <div className="absolute bottom-[14%] left-[48%] h-[46%] w-[46%] -translate-x-1/2 rounded-full bg-[#ff8f6b]/60 blur-2xl" />
        {pics.map((p, k) => (
          <img
            key={p}
            src={photo(p)}
            alt=""
            className="absolute aspect-[4/5] rounded-2xl object-cover shadow-[0_18px_40px_-14px_rgba(0,0,0,0.6)] ring-4 ring-white/90 transition duration-500 group-hover:-translate-y-1"
            style={{
              width: "50%",
              left: `${[2, 26, 50][k]}%`,
              top: `${[22, 10, 26][k]}%`,
              transform: `rotate(${[-8, 2, 9][k]}deg)`,
              zIndex: k === 1 ? 2 : 1,
            }}
          />
        ))}
      </div>
    </button>
  );
}

// ---------------------------------------------------------- profile card

/** Desktop side card: who you are, your level and your wallet. */
function decodeAssetLabel(unit: string): string {
  if (unit.length <= 56) return unit.slice(0, 10).toUpperCase();
  const hex = unit.slice(56);
  try {
    const bytes = new Uint8Array((hex.match(/.{1,2}/g) ?? []).map((b) => parseInt(b, 16)));
    const text = new TextDecoder().decode(bytes).replace(/[^\x20-\x7E]/g, "").trim();
    if (text.length >= 2) return text.slice(0, 14);
  } catch {
    // ignore malformed hex
  }
  return `${unit.slice(0, 6)}…${unit.slice(-4)}`;
}

function WalletBalanceCarousel({ nav }: { nav: Nav }) {
  const { wallet, balance, stableUnit, lpUnit, pool, run } = useFundora();
  const { rates } = useRates();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [deltaLabel, setDeltaLabel] = useState<string | null>(null);
  const dragStartX = useRef<number | null>(null);
  const prevFusd = useRef<bigint | null>(null);

  const fusd = balance[stableUnit] ?? 0n;
  const lovelace = balance.lovelace ?? 0n;
  const lp = balance[lpUnit] ?? 0n;
  const lpFusd = pool && lp > 0n ? Fundora.redeemValue(pool, lp) : lp;

  useEffect(() => {
    if (!wallet) {
      prevFusd.current = null;
      return;
    }
    if (prevFusd.current !== null && prevFusd.current !== fusd) {
      const diff = fusd - prevFusd.current;
      const sign = diff > 0n ? "+" : "-";
      const abs = diff > 0n ? diff : -diff;
      setDeltaLabel(`${sign}${usd(abs)}`);
      setIndex(0);
      const t = window.setTimeout(() => setDeltaLabel(null), 3200);
      prevFusd.current = fusd;
      return () => window.clearTimeout(t);
    }
    prevFusd.current = fusd;
  }, [wallet, fusd]);

  const slides = useMemo(() => {
    const fusdNum = Number(fusd) / 1_000_000;
    const adaNum = Number(lovelace) / 1_000_000;
    const lpUsdNum = Number(lpFusd) / 1_000_000;
    const adaUsd = adaNum * rates.usdPerAda;
    const totalUsd = fusdNum + lpUsdNum + adaUsd;
    const fmtVes = (dollars: number) =>
      `Bs. ${(dollars * rates.vesPerUsd).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
    const fmtUsd = (dollars: number) =>
      `${dollars.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const base: Array<{
      id: string;
      badge: string;
      title: string;
      amount: ReactNode;
      sub: string;
      color: string;
      glow: string;
      points: number[];
      action: ReactNode;
    }> = [
      {
        id: "fusd",
        badge: "fUSD",
        title: tt("Tu wallet · fUSD"),
        amount: wallet ? <Money value={fusd} /> : "—",
        sub: wallet ? `≈ ${fmtVes(fusdNum)} · ${tt("Saldo disponible")}` : tt("Conecta tu wallet para ver tus saldos"),
        color: "#1ee38a",
        glow: "from-neon/20 via-transparent to-transparent",
        points: [3.2, 4.0, 3.7, 4.5, 4.3, 5.1, 4.9, 5.8, 5.5, 6.6, 6.4, 7.5, 8.1, Math.max(4, Math.min(10, 6.5 + fusdNum / 1000))],
        action: wallet ? (
          <TxButton
            label={tt("Recargar")}
            busyKey="faucet"
            className="btn-neon h-8 px-3 text-[12.5px]"
            onClick={() =>
              void run("faucet", (c) => c.faucet(parseUnits("1000")), {
                kind: "faucet",
                title: tt("Recarga de fUSD de prueba"),
                amount: "$1,000.00",
                success: tt("fUSD en camino a tu wallet"),
              })
            }
          />
        ) : (
          <button onClick={nav.openWallet} className="btn-neon h-8 px-3 text-[12.5px]">
            {tt("Conectar")}
          </button>
        ),
      },
      {
        id: "ada",
        badge: "ADA",
        title: tt("Tu wallet · ADA"),
        amount: wallet ? <span className="tabular">{ada(lovelace)}</span> : "—",
        sub: wallet ? `≈ ${fmtUsd(adaUsd)} · Cardano Preprod` : tt("Comisiones y saldo en Cardano"),
        color: "#38bdf8",
        glow: "from-sky-400/20 via-transparent to-transparent",
        points: [5.4, 5.1, 5.6, 5.8, 5.5, 6.0, 6.3, 6.1, 6.5, 6.4, 6.8, 6.7, 7.1, 7.0],
        action: (
          <button
            type="button"
            onClick={() => (wallet ? nav.go("wallet") : nav.openWallet())}
            className="rounded-full bg-white/12 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-white/20"
          >
            {tt("Wallet")}
          </button>
        ),
      },
      {
        id: "flp",
        badge: "fLP",
        title: tt("Pool Earn · fLP"),
        amount: wallet ? <span className="tabular">{formatUnits(lp, 2)} fLP</span> : "—",
        sub: wallet ? `≈ ${fmtUsd(lpUsdNum)} · ${tt("Rendimiento activo")}` : tt("Participación en el pool de liquidez"),
        color: "#a78bfa",
        glow: "from-violet-400/20 via-transparent to-transparent",
        points: [2.8, 3.0, 3.3, 3.5, 3.9, 4.2, 4.6, 5.0, 5.4, 5.9, 6.5, 7.0, 7.6, 8.3],
        action: (
          <button
            type="button"
            onClick={() => nav.go("invertir")}
            className="rounded-full bg-white/12 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-white/20"
          >
            {tt("Invertir")}
          </button>
        ),
      },
      {
        id: "portfolio",
        badge: "TOTAL",
        title: tt("Balance total"),
        amount: wallet ? <span className="tabular">{fmtUsd(totalUsd)}</span> : "—",
        sub: wallet ? `≈ ${fmtVes(totalUsd)} · fUSD + ADA + fLP` : tt("Todas tus monedas en un lugar"),
        color: "#fbbf24",
        glow: "from-amber-400/20 via-transparent to-transparent",
        points: [4.2, 4.5, 4.4, 5.0, 5.3, 5.6, 6.1, 6.0, 6.7, 7.1, 7.4, 7.9, 8.4, 8.9],
        action: (
          <button
            type="button"
            onClick={() => nav.go("prestamos")}
            className="rounded-full bg-white/12 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-white/20"
          >
            {tt("Préstamos QR")}
          </button>
        ),
      },
    ];

    if (wallet) {
      const extras = Object.entries(balance)
        .filter(([u, v]) => u !== "lovelace" && u !== stableUnit && u !== lpUnit && v > 0n)
        .slice(0, 4);
      for (const [unit, qty] of extras) {
        const label = decodeAssetLabel(unit);
        base.push({
          id: `asset-${unit.slice(0, 12)}`,
          badge: label.slice(0, 6),
          title: `${tt("Token")} · ${label}`,
          amount: <span className="tabular">{qty.toLocaleString("en-US")}</span>,
          sub: tt("Activo nativo en tu wallet Cardano"),
          color: "#2dd4bf",
          glow: "from-teal-400/20 via-transparent to-transparent",
          points: [4, 4.3, 4.1, 4.8, 5.0, 4.9, 5.4, 5.7, 5.6, 6.1, 6.4, 6.8],
          action: (
            <button
              type="button"
              onClick={() => nav.go("wallet")}
              className="rounded-full bg-white/12 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-white/20"
            >
              {tt("Ver")}
            </button>
          ),
        });
      }
    }

    return base;
  }, [wallet, fusd, lovelace, lp, lpFusd, balance, stableUnit, lpUnit, rates.usdPerAda, rates.vesPerUsd, run, nav]);

  const count = slides.length;
  const safeIndex = index % count;

  useEffect(() => {
    if (paused || count <= 1) return;
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const t = window.setInterval(() => {
      setIndex((i) => (i + 1) % count);
    }, 5200);
    return () => window.clearInterval(t);
  }, [paused, count]);

  const step = (dir: -1 | 1) => setIndex((i) => (i + dir + count) % count);

  return (
    <div
      className="on-dark group relative overflow-hidden rounded-[1.15rem] bg-ink text-white select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onPointerDown={(e) => {
        dragStartX.current = e.clientX;
        setPaused(true);
      }}
      onPointerUp={(e) => {
        if (dragStartX.current !== null) {
          const dx = e.clientX - dragStartX.current;
          if (Math.abs(dx) > 36) step(dx < 0 ? 1 : -1);
          dragStartX.current = null;
        }
        setPaused(false);
      }}
      aria-roledescription="carousel"
      aria-label={tt("Balances de tu wallet")}
    >
      <div
        className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        style={{ transform: `translate3d(-${safeIndex * 100}%, 0, 0)` }}
      >
        {slides.map((slide) => (
          <div key={slide.id} className={`relative w-full shrink-0 bg-gradient-to-br ${slide.glow} p-4 pb-3`}>
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: slide.color }} />
                  <p className="truncate text-[12.5px] font-medium text-white/70">{slide.title}</p>
                  {slide.id === "fusd" && deltaLabel && (
                    <span className="rounded-full bg-neon/20 px-1.5 py-0.5 text-[10.5px] font-bold text-neon">
                      {deltaLabel}
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate font-display text-[23px] font-bold leading-none">{slide.amount}</p>
                <p className="mt-1 truncate text-[11.5px] text-white/55">{slide.sub}</p>
              </div>
              <div className="shrink-0">{slide.action}</div>
            </div>
            <Sparkline points={slide.points} color={slide.color} gradId={`spark-${slide.id}`} className="mt-2.5 h-10 w-full" />
          </div>
        ))}
      </div>

      {/* Carousel navigation footer */}
      <div className="flex items-center justify-between border-t border-white/10 bg-black/20 px-3.5 py-2">
        <div className="flex items-center gap-1.5" role="tablist" aria-label={tt("Seleccionar moneda")}>
          {slides.map((slide, i) => {
            const active = i === safeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={slide.badge}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  active ? "w-5 bg-neon" : "w-1.5 bg-white/30 hover:bg-white/55"
                }`}
              />
            );
          })}
        </div>
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[10.5px] font-semibold uppercase tracking-wider text-white/50">
            {slides[safeIndex]?.badge}
          </span>
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label={tt("Moneda anterior")}
            className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
          >
            <ChevronLeft size={13} weight="bold" />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label={tt("Siguiente moneda")}
            className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
          >
            <ChevronRight size={13} weight="bold" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProfileCard({ nav }: { nav: Nav }) {
  const { wallet, profile, keyHash, demo } = useFundora();
  const { displayName } = useUserAvatar();
  const p = profile?.profile;
  const level = p?.level ?? 1;
  const info = levelInfo(level);
  const next = LEVELS.find((l) => l.level === level + 1);
  const points = Number(p?.points ?? 0n);
  const progress = next ? (points - info.threshold) / (next.threshold - info.threshold) : 1;
  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex items-center gap-3">
        <button onClick={() => nav.go("configuracion")} aria-label={tt("Cambiar foto de perfil")} className="shrink-0 rounded-full transition hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-neon/40">
          <Avatar seed={keyHash} size={52} />
        </button>
        <div className="min-w-0">
          <p className="text-[13px] text-slate">{tt("Hola")}</p>
          <p className="truncate font-display text-[19px] font-bold leading-tight">{displayName || (wallet ? (demo ? "Carlos" : wallet.name) : tt("Bienvenido"))}</p>
        </div>
      </div>
      <div className="rounded-[1.1rem] border border-mist p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-display text-[22px] font-bold leading-none">{tt("Nivel {0}", level)}</p>
            <p className="mt-1.5 inline-flex items-center gap-1 text-[13.5px] text-slate">
              <LevelBadge level={level} size={22} /> {wallet && p ? tt("{0} puntos", points) : info.name}
            </p>
          </div>
          <button onClick={() => (wallet ? nav.go("club") : nav.openWallet())} className="btn-neon h-10 px-4 text-[13.5px]">
            Fundora Club
          </button>
        </div>
        {wallet && p && next && (
          <>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-mist">
              <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(4, Math.min(100, progress * 100))}%` }} />
            </div>
            <p className="mt-1.5 text-[12px] text-slate">{tt("Te faltan")}{" "}{next.threshold - points}{" "}{tt("puntos para {0}", next.name)}</p>
          </>
        )}
      </div>
      <WalletBalanceCarousel nav={nav} />
    </div>
  );
}

// --------------------------------------------------- lines & next payment

export function Lines({ nav }: { nav: Nav }) {
  const { profile, wallet } = useFundora();
  const p = profile?.profile;
  const level = p?.level ?? 1;
  const lines = [
    { id: "main" as const, name: tt("Principal"), used: p?.usedMain ?? 0n },
    { id: "daily" as const, name: tt("Cotidiana"), used: p?.usedDaily ?? 0n },
  ];
  return (
    <section>
      <div className="mb-3.5 flex items-end justify-between gap-3">
        <h2 className="font-display text-[22px] font-bold tracking-tight md:text-[24px]">{tt("Tus líneas")}</h2>
        <button onClick={nav.simulate} className="link text-[14.5px]">{tt("Simula tu compra")}</button>
      </div>
      <button onClick={() => nav.go("comercios")} className="flex w-full items-center gap-4 rounded-[1.375rem] bg-sky-soft px-4 py-3.5 text-left transition hover:brightness-[0.98]">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/70">
          <IconStore duo size={30} className="duo-sky" />
        </span>
        <span className="min-w-0 text-[14.5px] leading-snug">{tt("Desde {0} cuotas con la Principal.", installments(level))}<span className="block font-bold">{tt("¿Dónde uso mis líneas?")}</span>
        </span>
        <ChevronRight size={18} weight="bold" className="ml-auto text-ink/60" />
      </button>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {lines.map((l) => {
          const limit = lineLimit(l.id, level);
          const available = limit > l.used ? limit - l.used : 0n;
          const share = limit === 0n ? 0 : Number((available * 1000n) / limit) / 10;
          return (
            <button
              key={l.id}
              onClick={() => (wallet ? nav.go("financiacion") : nav.simulate())}
              className="card card-hover group flex flex-col px-4 pb-4 pt-3.5 text-left md:px-5"
              aria-label={tt("Línea {0}: {1} disponibles de {2}", l.name, usd(available), usd(limit, 0))}
            >
              <span className="flex w-full items-center justify-between">
                <span className="text-[16px] font-semibold md:text-[17px]">{l.name}</span>
                <ChevronRight size={18} weight="bold" className="transition group-hover:translate-x-0.5" />
              </span>
              <Money value={available} className="mt-1 font-display text-[24px] font-bold leading-tight md:text-[28px]" />
              <span className="mt-2.5 block h-2 w-full overflow-hidden rounded-full bg-mist">
                <span className="block h-full rounded-full bg-neon transition-[width] duration-700" style={{ width: `${share}%` }} />
              </span>
              <span className="mt-2 text-[12px] text-slate">{wallet ? tt("Disponible de {0}", usd(limit, 0)) : tt("Línea inicial de {0}", usd(limit, 0))}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** The next installment as a coupon: amount on the left, countdown on the right. */
export function NextPayment({ nav }: { nav: Nav }) {
  const { merchants, wallet, plans } = useFundora();
  const pay = usePay();
  const now = useNow(1_000);
  const [paying, setPaying] = useState(false);
  const next = [...plans].sort((a, b) => Number(a.plan.nextDue - b.plan.nextDue))[0];

  if (!next) {
    return (
      <div className="ticket flex min-h-[196px] overflow-hidden rounded-[1.6rem]">
        <div className="flex min-w-0 flex-[1.3] flex-col justify-center bg-mint px-6 py-5 pl-8">
          <p className="text-[13.5px] text-ink/70">{wallet ? tt("¡Estás al día!") : tt("Tus pagos, en un vistazo")}</p>
          <p className="mt-1 font-display text-[22px] font-bold leading-tight md:text-[26px]">{wallet ? tt("No tienes pagos pendientes") : tt("Compra hoy, paga en cuotas")}</p>
          <button onClick={() => (wallet ? nav.go("explorar") : nav.openWallet())} className="btn-ghost mt-4 h-11 w-fit px-6 text-[14.5px]">
            {wallet ? tt("Ir a comprar") : tt("Conectar wallet")}
          </button>
        </div>
        <div className="on-dark flex flex-1 items-center justify-center bg-ink px-3">
          <Doodle name="meditating" ink="#ffffff" className="h-32 w-36" />
        </div>
      </div>
    );
  }

  const name = merchants.find((m) => m.merchant.merchantId === next.plan.merchantId)?.merchant.name;
  const label = planLabel(next.plan, name);
  const due = Number(next.plan.nextDue);
  const status = planStatus(next.plan, now);
  const left = Math.max(0, due - now);
  const d = Math.floor(left / DAY);
  const h = Math.floor((left % DAY) / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  const sec = Math.floor((left % 60_000) / 1_000);
  const late = status !== "current";
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <>
      <div className="ticket flex min-h-[196px] overflow-hidden rounded-[1.6rem]">
        <div className={`flex min-w-0 flex-[1.35] flex-col justify-between px-5 py-5 pl-7 text-ink md:pl-8 ${late ? "bg-[#ffd9cc]" : "bg-neon"}`}>
          <div>
            <p className="truncate text-[13.5px] font-medium text-ink/75">{late ? tt("¡Ponte al día!") : tt("Tu próxima cuota")} · {label.title}</p>
            <Money value={nextDueAmount(next.plan)} className="mt-1 block font-display text-[38px] font-bold leading-none tracking-tight md:text-[44px]" />
            <p className="mt-1.5 text-[13px] text-ink/75">{tt("Cuota {0} de {1} · {2}", next.plan.installmentsPaid + 1, next.plan.installmentsTotal, label.merchant)}</p>
          </div>
          <TxButton
            label={late ? tt("Pagar con recargo") : tt("Pagar cuota")}
            busyKey={`pay-${next.plan.planId}`}
            onClick={() => setPaying(true)}
            className="btn-ghost mt-4 h-11 w-fit px-6 text-[14.5px]"
          />
        </div>
        <div className="on-dark flex w-[44%] max-w-[290px] shrink-0 flex-col items-center justify-center bg-ink px-2.5 py-5 text-white sm:flex-1">
          <Doodle name={late ? "levitate" : "coffee"} ink="#ffffff" className="h-16 w-24" />
          <p className="mt-2 flex items-center gap-1.5 text-[13.5px] text-white/80">
            {!late && <span className="h-2 w-2 rounded-full bg-neon animate-pulse" aria-hidden />}
            {late ? tt("Venció hace") : tt("Vence en")}
          </p>
          {late ? (
            <p className="tabular mt-1 font-display text-[26px] font-bold text-[#ffb59c]">{tt("{0} días", Math.max(1, Math.round((now - due) / DAY)))}</p>
          ) : (
            <div className="tabular mt-1.5 flex items-start gap-1 text-center md:gap-1.5" aria-label={tt("{0} días, {1} horas y {2} minutos", d, h, m)}>
              {[
                { v: pad(d), u: tt("Días"), live: false },
                { v: pad(h), u: tt("Hs"), live: false },
                { v: pad(m), u: tt("Min"), live: false },
                { v: pad(sec), u: tt("Seg"), live: true },
              ].map(({ v, u, live }, k) => (
                <div key={u} className="flex items-start gap-1 md:gap-1.5">
                  {k > 0 && (
                    <span className="pt-1 text-base font-bold text-neon/70 animate-pulse" aria-hidden>
                      :
                    </span>
                  )}
                  <div className="flex flex-col items-center">
                    <span
                      key={live ? v : u}
                      className={`inline-flex min-w-[32px] items-center justify-center rounded-lg px-1.5 py-1 font-display text-[19px] font-bold leading-none transition-all duration-300 sm:min-w-[36px] sm:text-[21px] md:min-w-[40px] md:text-[24px] ${
                        live ? "bg-neon/15 text-neon ring-1 ring-neon/35" : "bg-white/[0.08] text-white"
                      }`}
                    >
                      {v}
                    </span>
                    <p className="mt-1 text-[10.5px] text-white/60">{u}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {paying && (
        <PayInstallmentModal
          located={next}
          title={label.title}
          merchant={label.merchant}
          onPay={(opts) => pay(next, opts)}
          onClose={() => setPaying(false)}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------- quick actions

export function QuickActions({ nav }: { nav: Nav }) {
  const actions: { icon: AppIcon; label: string; onClick: () => void; wide?: boolean }[] = [
    { icon: IconScan, label: tt("Pagar en tienda"), onClick: nav.payInStore },
    { icon: IconShield, label: tt("Seguros"), onClick: () => nav.go("seguros") },
    { icon: IconCalendar, label: tt("Pagar cuotas"), onClick: () => nav.go("cuotas") },
    { icon: IconReceipt, label: tt("Simular compra"), onClick: nav.simulate },
    { icon: IconHandCoins, label: tt("Invertir y ganar"), onClick: () => nav.go("invertir"), wide: true },
    { icon: IconCrown, label: "Fundora Club", onClick: () => nav.go("club"), wide: true },
    { icon: IconStore, label: tt("Comercios"), onClick: () => nav.go("comercios"), wide: true },
  ];
  return (
    <div className="grid grid-cols-4 gap-2.5 md:gap-3 lg:grid-cols-7">
      {actions.map(({ icon: Icon, label, onClick, wide }) => (
        <button key={label} onClick={onClick} className={`card card-hover flex-col items-center gap-2 px-1.5 pb-3.5 pt-4 text-center ${wide ? "hidden lg:flex" : "flex"}`}>
          <Icon duo size={36} />
          <span className="text-[13px] font-medium leading-tight md:text-[14px]">{label}</span>
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------ insurance

const LINE_ICON: Record<InsuranceKind, AppIcon> = {
  auto: IconCar,
  moto: IconMoto,
  salud: IconHeartbeat,
  vida: IconUmbrella,
  accidentes: IconLifebuoy,
  funerario: IconLotus,
  hogar: IconHouse,
};

/** "Protege lo que más quieres": the insurance lines, financed like any purchase. */
export function InsuranceStrip({ nav }: { nav: Nav }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-5 p-5 md:p-6 xl:flex-row xl:items-center">
        <div className="xl:w-[300px] xl:shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-2.5 py-1 text-[12px] font-bold uppercase tracking-wider text-deal">
            <ShieldCheck size={14} weight="bold" />{" "}{tt("Fundora Seguros")}</span>
          <h2 className="mt-2.5 font-display text-[22px] font-bold leading-tight tracking-tight md:text-[24px]">{tt("Protege lo que más quieres")}</h2>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate">{tt("Tu póliza en cuotas sin intereses, vigente desde hoy.")}</p>
          <button onClick={() => nav.go("seguros")} className="btn-ink mt-4 inline-flex h-11 items-center gap-2 px-5 text-[14.5px]">{tt("Cotizar ahora")}{" "}<ArrowRight size={16} weight="bold" />
          </button>
        </div>
        <div className="rail -mx-5 min-w-0 flex-1 !gap-3 px-5 md:-mx-6 md:px-6 xl:mx-0 xl:px-0">
          {INSURANCE_LINES.map((l) => {
            const Icon = LINE_ICON[l.kind];
            return (
              <button key={l.kind} onClick={() => nav.go("seguros")} className="flex w-[148px] shrink-0 flex-col rounded-2xl bg-fog p-4 text-left transition hover:bg-mint">
                <Icon duo size={36} />
                <span className="mt-3 text-[15px] font-semibold leading-tight">{l.name}</span>
                <span className="tabular mt-1 text-[12.5px] text-slate">{tt("desde {0}/año", usd(usdUnits(l.from), 0))}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------ product sections

export function terms(p: Product, level: number) {
  const down = minDownPayment(level, p.price);
  const count = installments(level);
  return { down, count, each: (p.price - down) / BigInt(count) };
}

/** Wide card: photo, "N cuotas" badge, name, price and "0% interés". */
export function ProductWideCard({ p, onClick, count }: { p: Product; onClick: () => void; count: number }) {
  return (
    <button onClick={onClick} className="card card-hover group flex w-[300px] items-stretch overflow-hidden text-left md:w-[330px]">
      <div className="relative w-[46%] shrink-0 p-2.5">
        <ProductPhoto image={p.image} className="h-full min-h-[142px] w-full rounded-[0.9rem]" />
        <span className="absolute left-4 top-4 rounded-full border border-lav-line bg-lav-soft px-2.5 py-0.5 text-[12.5px] font-semibold text-lav-ink">{tt("{0} cuotas", count)}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between py-4 pr-4">
        <div>
          <p className="line-clamp-2 text-[14.5px] font-semibold leading-snug text-ink">{p.name}</p>
          <Money value={p.price} whole className="mt-1.5 block font-display text-[24px] font-bold" />
        </div>
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-deal">
          <span className="mark h-4 w-6 shrink-0" aria-hidden />{" "}{tt("0% interés")}</p>
      </div>
    </button>
  );
}

/** Tall card: photo, name, list price struck through and the discount. */
export function ProductTallCard({ p, onClick, level }: { p: Product; onClick: () => void; level: number }) {
  const t = terms(p, level);
  const off = p.was ? Math.round(Number(((p.was - p.price) * 100n) / p.was)) : 0;
  return (
    <button onClick={onClick} className="card card-hover group flex h-full flex-col overflow-hidden text-left">
      <ProductPhoto image={p.image} className="aspect-square w-full" />
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
        <p className="line-clamp-2 text-[15px] leading-snug">{p.name}</p>
        <p className="mt-0.5 text-[12.5px] text-slate">{MERCHANT_NAMES[p.merchantId]}</p>
        <div className="mt-auto pt-2">
          {p.was !== undefined && <p className="tabular text-[13.5px] text-slate line-through">{usd(p.was)}</p>}
          <p className="flex items-baseline gap-2">
            <Money value={p.price} whole className="font-display text-[24px] font-bold" />
            {off > 0 && <span className="text-[15px] font-bold text-deal">-{off}%</span>}
          </p>
          <p className="mt-1 text-[12.5px] text-slate">
            {tt("{0} hoy + {1} cuotas", usd(t.down, 0), t.count)}</p>
        </div>
      </div>
    </button>
  );
}

export function ProductRail({ nav }: { nav: Nav }) {
  const { profile } = useFundora();
  const level = profile?.profile.level ?? 1;
  const items = [...PRODUCTS].sort((a, b) => Number(b.price - a.price)).slice(0, 10);
  return (
    <section>
      <RailTitle title={tt("Productos en más cuotas")} onMore={() => nav.go("explorar")} />
      <div className="rail -mx-4 scroll-px-4 px-4 md:mx-0 md:scroll-px-0 md:px-0">
        {items.map((p) => (
          <ProductWideCard key={p.id} p={p} onClick={() => nav.details(p)} count={installments(Math.max(level, 5))} />
        ))}
      </div>
    </section>
  );
}

export function CategoryChips({ nav }: { nav: Nav }) {
  return (
    <div className="rail -mx-4 !gap-2.5 scroll-px-4 px-4 md:mx-0 md:px-0">
      {CATEGORIES.map((c) => {
        const Icon = CATEGORY_ICON[c.id];
        return (
          <button key={c.id} onClick={() => (c.id === "insurance" ? nav.go("seguros") : nav.go("explorar", `cat:${c.id}`))} className="chip h-12 px-5 text-[15px]">
            <Icon duo size={22} /> {c.label}
          </button>
        );
      })}
    </div>
  );
}

export function StoresStrip({ nav }: { nav: Nav }) {
  const ids = useMerchantIds();
  return (
    <section className="card px-5 pb-5 pt-4">
      <button onClick={() => nav.go("comercios")} className="mb-4 flex w-full items-center justify-between text-left">
        <span className="text-[17px] font-semibold">{tt("Tiendas con Fundora")}</span>
        <ChevronRight size={20} weight="bold" />
      </button>
      <div className="rail !gap-3">
        {ids.map((id) => (
          <button key={id} onClick={() => nav.go("explorar", MERCHANT_NAMES[id] ?? id)} className="flex w-[84px] flex-col items-center gap-1.5 transition hover:-translate-y-0.5" aria-label={MERCHANT_NAMES[id]}>
            <MerchantLogo id={id} size="lg" className="!h-[84px] !w-[84px]" />
            <span className="w-full truncate text-center text-[12px] text-slate">{MERCHANT_BRAND[id]?.tagline}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Featured({ nav }: { nav: Nav }) {
  const { profile } = useFundora();
  const level = profile?.profile.level ?? 1;
  const items = PRODUCTS.filter((p) => p.was || p.featured).slice(0, 8);
  return (
    <section>
      <RailTitle title={tt("Destacados de la semana")} onMore={() => nav.go("explorar")} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
        {items.map((p) => (
          <ProductTallCard key={p.id} p={p} level={level} onClick={() => nav.details(p)} />
        ))}
      </div>
    </section>
  );
}

/** A photo tile per category. */
export function CategoryTiles({ nav }: { nav: Nav }) {
  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-2.5 xl:grid-cols-8">
      {CATEGORIES.map((c) => (
        <button key={c.id} onClick={() => (c.id === "insurance" ? nav.go("seguros") : nav.go("explorar", `cat:${c.id}`))} className="group relative aspect-[3/4] overflow-hidden rounded-2xl text-left">
          <ProductPhoto image={c.photo} className="absolute inset-0" />
          <span className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
          <span className="absolute inset-x-2 bottom-2 text-[12.5px] font-bold leading-tight text-white sm:text-[13.5px]">{c.label}</span>
        </button>
      ))}
    </div>
  );
}

function RailTitle({ title, onMore }: { title: string; onMore: () => void }) {
  return (
    <div className="mb-3.5 flex items-end justify-between gap-3">
      <h2 className="font-display text-[22px] font-bold tracking-tight md:text-[24px]">{title}</h2>
      <button onClick={onMore} className="link shrink-0 text-[14.5px]">{tt("Explorar")}</button>
    </div>
  );
}

/** Payment methods and today's rates, linking to "Pagos y tasas". */
export function PayMethodsStrip({ nav }: { nav: Nav }) {
  const { rates } = useRates();
  const rate = (v: number, d = 2) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  return (
    <section className="card mt-7 flex flex-col gap-4 p-5 md:flex-row md:items-center md:gap-6 md:p-6">
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-bold uppercase tracking-wider text-moss">{tt("Paga como quieras")}</p>
        <h2 className="mt-1 font-display text-[20px] font-bold leading-tight tracking-tight md:text-[22px]">{tt("Cripto, bolívares, tarjeta o efectivo")}</h2>
        <PayMarkRow ids={METHODS.map((m) => m.id)} size={34} className="mt-3" />
      </div>
      <div className="grid grid-cols-2 gap-2 md:w-[360px]">
        <div className="rounded-2xl bg-fog p-3.5">
          <p className="text-[12px] font-semibold text-slate">{tt("Dólar BCV")}</p>
          <p className="tabular font-display text-[19px] font-bold">{tt("Bs {0}", rate(rates.vesPerUsd))}</p>
        </div>
        <div className="rounded-2xl bg-fog p-3.5">
          <p className="text-[12px] font-semibold text-slate">ADA / USD</p>
          <p className="tabular font-display text-[19px] font-bold">${rate(rates.usdPerAda, 4)}</p>
        </div>
      </div>
      <button onClick={() => nav.go("pagos")} className="btn-ink inline-flex h-11 shrink-0 items-center justify-center gap-2 px-5 text-[14px]">{tt("Ver tasas")}{" "}<ArrowRight size={16} />
      </button>
    </section>
  );
}
