// The Fundora marketing site (#/conoce): a full-bleed page outside the app
// shell. Its signature is the store receipt that tears into installment stubs.
import { downPaymentBps, installments, LEVELS, quote } from "fundora-off-chain";
import { lazy, Suspense, type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";

import type { Nav } from "../App";
import { Doodle, type DoodleName, LevelBadge, ProductPhoto } from "../components/Art";
import { Lockup, Wordmark } from "../components/Logo";
import {
  type AppIcon,
  ArrowRight,
  BadgeCheck,
  FileSignature,
  Github,
  IconBasket,
  IconCoins,
  IconFire,
  IconGift,
  IconGrad,
  IconHealth,
  IconHome,
  IconLaptop,
  IconShield,
  IconShirt,
  IconSoccer,
  IconUsers,
  Lock,
  Menu,
  ShieldCheck,
  X,
} from "../components/icons";
import { LanguagePicker } from "../components/LanguagePicker";
import { CardanoDots } from "../components/Sidebar";
import { intlLocale, type Locale, LOCALES, locale, setLocale, tt } from "../i18n";
import { MERCHANT_NAMES, PRODUCTS } from "../lib/catalog";
import { usd } from "../lib/format";
import { projectPurchase, purchaseEconomics } from "../lib/rewards";
import { useFundora } from "../lib/store";
import "../components/map/latamVision.css";
import "./landingJourney.css";

const DAY = 24 * 3600 * 1000;
const LatamVisionMap = lazy(() => import("../components/map/LatamVisionMap"));
const HERO_PRODUCTS = ["iphone-15-pro", "ps5", "sofa", "airpods-pro"].map((id) => PRODUCTS.find((p) => p.id === id)!).filter(Boolean);
const shortDate = new Intl.DateTimeFormat(intlLocale, { day: "2-digit", month: "short" });
const longDate = new Intl.DateTimeFormat(intlLocale, { day: "2-digit", month: "2-digit", year: "numeric" });

/** Adds `.in` to every [data-reveal] element the first time it scrolls into view. */
function useReveal(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const els = [...(root.current?.querySelectorAll<HTMLElement>("[data-reveal]") ?? [])];
    if (typeof IntersectionObserver === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.18, rootMargin: "0px 0px -6% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [root]);
}

export function LandingPage({ nav }: { nav: Nav }) {
  const root = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useReveal(root);
  const { enterDemo, demo } = useFundora();
  const tryDemo = () => {
    if (!demo) enterDemo();
    nav.go("inicio");
  };
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    block: "start",
  });

  return (
    <div ref={root} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 12)} className="scroll-thin h-full overflow-y-auto overflow-x-hidden bg-paper text-ink">
      <LandingNav scrolled={scrolled} jump={jump} nav={nav} />
      <main>
        <Hero tryDemo={tryDemo} nav={nav} />
        <CategoryBand />
        <Steps tryDemo={tryDemo} />
        <NetworkVision />
        <Levels />
        <Benefits nav={nav} />
        <Audiences nav={nav} />
        <Trust nav={nav} />
        <Languages />
        <FinalCta tryDemo={tryDemo} nav={nav} />
      </main>
      <Footer nav={nav} />
    </div>
  );
}

// ---------------------------------------------------------------- nav

function LandingNav({ scrolled, jump, nav }: { scrolled: boolean; jump: (id: string) => void; nav: Nav }) {
  const [open, setOpen] = useState(false);
  const links: [string, string][] = [
    ["como", tt("Cómo funciona")],
    ["vision", tt("Visión LATAM")],
    ["niveles", tt("Niveles")],
    ["beneficios", tt("Beneficios")],
    ["comercios", tt("Comercios")],
    ["confianza", tt("Seguridad")],
  ];
  return (
    <header className={`sticky top-0 z-40 transition-[background,box-shadow] duration-300 ${scrolled || open ? "bg-paper/90 shadow-[0_1px_0_#e4e9e6] backdrop-blur-md" : ""}`}>
      <div className="mx-auto flex h-[68px] max-w-[1240px] items-center gap-4 px-5 md:px-8">
        <button onClick={() => jump("top")} className="flex items-center gap-2.5" aria-label={tt("Fundora, inicio")}>
          <span className="mark h-8 w-12" aria-hidden />
          <Wordmark className="h-[19px] text-ink" />
        </button>
        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label={tt("Secciones")}>
          {links.map(([id, label]) => (
            <button key={id} onClick={() => jump(id)} className="rounded-full px-3.5 py-2 text-[14.5px] font-semibold text-ink/70 transition hover:bg-white hover:text-ink">
              {label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LanguagePicker compact />
          <button onClick={() => nav.go("inicio")} className="btn-ink hidden px-5 py-2.5 text-[14px] sm:inline-flex">{tt("Abrir la app")}</button>
          <button onClick={() => setOpen((o) => !o)} className="grid h-10 w-10 place-items-center rounded-full bg-white ring-1 ring-mist lg:hidden" aria-expanded={open} aria-label={tt("Menú")}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="rise border-t border-mist px-5 pb-5 pt-2 lg:hidden" aria-label={tt("Secciones")}>
          {links.map(([id, label]) => (
            <button key={id} onClick={() => (setOpen(false), jump(id))} className="block w-full border-b border-mist py-3.5 text-left text-[16px] font-semibold">
              {label}
            </button>
          ))}
          <button onClick={() => nav.go("inicio")} className="btn-ink mt-4 w-full py-3 text-[15px]">{tt("Abrir la app")}</button>
        </nav>
      )}
    </header>
  );
}

// ---------------------------------------------------------------- hero

function Hero({ tryDemo, nav }: { tryDemo: () => void; nav: Nav }) {
  return (
    <section id="top" className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(65%_80%_at_76%_55%,#cbf5db_0%,rgb(244_246_245/0)_75%)]" aria-hidden />
      <span className="mark pointer-events-none absolute right-[-7rem] top-1/2 h-[52vw] max-h-[610px] w-[65vw] max-w-[780px] -translate-y-1/2 opacity-[.13] max-lg:top-auto max-lg:bottom-[-8%] max-lg:translate-y-0" aria-hidden />
      <div className="relative mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-12 px-5 pb-16 pt-8 md:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:pb-24 lg:pt-14">
        <div>
          <h1 className="font-display text-[clamp(41px,5.6vw,80px)] font-extrabold leading-[0.99] tracking-[-0.045em]">
            <span className="rise block">{tt("Lo quieres hoy.")}</span>
            <span className="rise block [animation-delay:120ms]">
              <span className="highlight px-1">{tt("Lo pagas en cuotas.")}</span>
            </span>
          </h1>
          <p className="rise mt-7 max-w-[34rem] text-[18px] leading-relaxed text-ink/75 [animation-delay:220ms]">
            {tt("Paga una inicial y el resto cada 15 días, con 0% de interés. Cada cuota a tiempo sube tu línea y te devuelve cashback.")}
          </p>
          <div className="rise mt-8 flex flex-wrap gap-3 [animation-delay:300ms]">
            <button onClick={tryDemo} className="btn-neon inline-flex items-center gap-2 px-7 py-4 text-[16px]">
              {tt("Probar la demo")}
              <ArrowRight size={18} />
            </button>
            <button onClick={() => nav.go("inicio")} className="btn-ghost px-7 py-4 text-[16px]">{tt("Abrir la app")}</button>
          </div>
          <p className="rise mt-7 inline-flex items-center gap-2 border-t border-ink/15 pt-4 text-[13px] font-semibold text-ink/75 [animation-delay:380ms]">
            <CardanoDots size={16} color="#087345" />{tt("Compra ahora, paga después · en Cardano")}
          </p>
        </div>
        <Receipt />
      </div>
    </section>
  );
}

/** The signature: a till receipt that prints, then tears into today's stub and one stub per installment. */
function Receipt() {
  const [productId, setProductId] = useState(HERO_PRODUCTS[0]!.id);
  const [level, setLevel] = useState(3);
  const product = HERO_PRODUCTS.find((p) => p.id === productId)!;
  const q = useMemo(() => quote(level, product.price, 400), [level, product.price]);
  const count = installments(level);
  // Shown in whole cents: the last stub carries the leftover cents so the stubs add up to the price.
  const shown = (q.installment / 10_000n) * 10_000n;
  const last = q.principal - shown * BigInt(count - 1);
  const price = Number(product.price) / 1e6;
  const cashback = projectPurchase({ price, downPct: Number(downPaymentBps(level)) / 100, count, level, merchantId: product.merchantId }).cashback;
  const now = Date.now();
  const ticketNo = String(1000 + ((product.id.length * 7919 + level * 131) % 9000)).padStart(6, "0");
  const stubKey = `${productId}-${level}`;

  return (
    <div className="relative mx-auto w-full max-w-[440px] lg:ml-auto">
      <div className="float pointer-events-none absolute -right-2 -top-16 z-10 h-24 w-24 md:-right-16 md:-top-12 md:h-36 md:w-36" aria-hidden>
        <ProductPhoto key={product.id} image={product.image} className="pop h-full w-full rounded-full bg-transparent" eager />
      </div>
      <div className="relative drop-shadow-[0_28px_40px_rgba(14,19,17,0.18)]">
        <Doodle name="sprinting" className="receipt-mascot pointer-events-none absolute -left-3 -top-14 z-10 h-20 w-24 sm:-left-5 sm:h-24 sm:w-28 xl:-left-28 xl:top-auto xl:bottom-16 xl:h-36 xl:w-36" />
        <div className="receipt print px-6 pb-8 pt-8 font-mono text-[13px] text-ink" aria-label={tt("Ticket de ejemplo")}>
          <div className="text-center">
            <Lockup className="mx-auto h-[20px] sm:h-[22px]" />
            <p className="mt-2 text-[12.5px] font-bold tracking-[0.2em]">{MERCHANT_NAMES[product.merchantId]?.toUpperCase()}</p>
            <p className="mt-1 text-[11.5px] text-slate">
              {tt("Ticket N.º {0}", ticketNo)} · {longDate.format(now)}
            </p>
          </div>
          <Rule />
          <div className="flex justify-between gap-3">
            <span className="truncate">{product.name}</span>
            <span className="tabular shrink-0">{usd(product.price)}</span>
          </div>
          <div className="mt-1 flex justify-between text-[11.5px] text-slate">
            <span>{tt("Nivel {0} · {1}", level, LEVELS[level - 1]!.name)}</span>
            <span>{tt("Inicial {0}%", Number(downPaymentBps(level)) / 100)}</span>
          </div>
          <Rule />
          <div key={stubKey}>
            <Stub n={0} label={tt("HOY · inicial")} amount={usd(q.downPayment)} strong />
            {Array.from({ length: count }, (_, i) => (
              <Stub key={i} n={i + 1} label={shortDate.format(now + 15 * DAY * (i + 1)).toUpperCase()} amount={usd(i === count - 1 ? last : shown)} />
            ))}
          </div>
          <Rule />
          <div className="space-y-1">
            <Row k={tt("Intereses")} v="$0.00" />
            <Row k={tt("Cashback pagando a tiempo")} v={`+$${cashback.toFixed(2)}`} accent />
            <Row k={tt("Total")} v={usd(product.price)} strong />
          </div>
          <p className="mt-5 text-center text-[11px] tracking-[0.18em] text-slate">*** {tt("GRACIAS POR PAGAR A TIEMPO")} ***</p>
        </div>
      </div>
      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={tt("Producto")}>
          {HERO_PRODUCTS.map((p) => (
            <button
              key={p.id}
              role="radio"
              aria-checked={p.id === productId}
              onClick={() => setProductId(p.id)}
              className={`rounded-full px-3.5 py-2 text-[13px] font-bold transition ${p.id === productId ? "bg-ink text-white" : "bg-white ring-1 ring-mist hover:ring-ink/30"}`}
            >
              {p.name.replace(/ \d+ GB$/, "").replace(/ \+ DualSense/, "")}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[12px] font-extrabold uppercase tracking-wider text-slate">{tt("Tu nivel")}</span>
          <div className="flex gap-1.5" role="radiogroup" aria-label={tt("Tu nivel")}>
            {LEVELS.map((l) => (
              <button
                key={l.level}
                role="radio"
                aria-checked={l.level === level}
                aria-label={tt("Nivel {0} · {1}", l.level, l.name)}
                title={l.name}
                onClick={() => setLevel(l.level)}
                className={`rounded-full transition ${l.level === level ? "ring-2 ring-ink ring-offset-2 ring-offset-paper" : "opacity-70 hover:opacity-100"}`}
              >
                <LevelBadge level={l.level} size={34} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const Rule = () => <div className="my-3.5 border-t-2 border-dashed border-ink/25" aria-hidden />;

function Row({ k, v, strong, accent }: { k: string; v: string; strong?: boolean; accent?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "text-[15px] font-bold" : ""}`}>
      <span>{k}</span>
      <span className={`tabular ${accent ? "rounded bg-mint px-1.5 font-bold text-moss" : ""}`}>{v}</span>
    </div>
  );
}

function Stub({ n, label, amount, strong }: { n: number; label: string; amount: string; strong?: boolean }) {
  return (
    <div className="tear relative" style={{ animationDelay: `${700 + n * 140}ms` }}>
      {n > 0 && <div className="perf -mx-6 my-2" aria-hidden />}
      <div className={`flex items-center justify-between py-1 ${strong ? "font-bold" : ""}`}>
        <span className="flex items-center gap-2.5">
          <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] ${strong ? "bg-neon text-ink" : "bg-fog"}`}>{n === 0 ? "✓" : n}</span>
          {label}
        </span>
        <span className="tabular">{amount}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- categories

const CATS: [AppIcon, string][] = [
  [IconLaptop, tt("Tecnología")],
  [IconHome, tt("Hogar")],
  [IconShirt, tt("Moda")],
  [IconBasket, tt("Mercado")],
  [IconHealth, tt("Salud")],
  [IconGrad, tt("Educación")],
  [IconSoccer, tt("Deportes")],
  [IconShield, tt("Seguros")],
];

function CategoryBand() {
  const row = [...CATS, ...CATS];
  return (
    <section aria-label={tt("Categorías")} className="overflow-hidden border-y border-line bg-ink py-5 text-white">
      <div className="marquee flex w-max items-center gap-10 pr-10">
        {row.map(([Icon, label], i) => (
          <span key={i} className="flex items-center gap-3 font-display text-[22px] font-bold tracking-tight" aria-hidden={i >= CATS.length}>
            <Icon duo size={28} className="duo" />
            {label}
            <span className="ml-7 text-neon" aria-hidden>
              ✶
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- how it works

function Section({ id, eyebrow, title, body, children, className = "" }: { id?: string; eyebrow: string; title: ReactNode; body?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`scroll-mt-16 ${className}`}>
      <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-8 md:py-28">
        <div data-reveal className="reveal max-w-[46rem]">
          <p className="text-[13px] font-extrabold uppercase tracking-[0.16em] text-moss">{eyebrow}</p>
          <h2 className="mt-3 text-balance font-display text-[clamp(32px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.03em]">{title}</h2>
          {body && <p className="mt-4 text-[17px] leading-relaxed text-ink/70">{body}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

function NetworkVision() {
  const atlas = useRef<HTMLDivElement>(null);
  const [showMap, setShowMap] = useState(false);

  useEffect(() => {
    const element = atlas.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setShowMap(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setShowMap(true);
      observer.disconnect();
    }, { rootMargin: "320px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const placeholder = <div className="vision-atlas vision-atlas-placeholder" aria-hidden="true"><div className="vision-map-frame" /><div className="vision-directory" /></div>;

  return (
    <section id="vision" aria-labelledby="vision-title" className="scroll-mt-16 bg-[#0c1b15] text-[#f3fbf6]">
      <div className="mx-auto max-w-[1240px] px-5 py-14 sm:py-20 md:px-8 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="mark h-6 w-8" aria-hidden />
              <Wordmark className="h-[17px]" />
              <span aria-hidden className="h-5 w-px bg-white/30" />
              <span className="font-mono text-xs font-bold tracking-[.14em] text-[#84efb3]">LATAM</span>
            </div>
            <h2 id="vision-title" className="font-display text-[clamp(35px,5.5vw,65px)] font-extrabold leading-none tracking-[-.05em]">{tt("El futuro de FundOra")}</h2>
          </div>
          <p className="max-w-[22rem] text-[14px] leading-relaxed text-[#bed1c7]">{tt("Ciudades de referencia para una futura expansión de las compras en cuotas en América Latina.")}</p>
        </div>
        <div ref={atlas} className="mt-7 sm:mt-9">
          {showMap ? <Suspense fallback={placeholder}><LatamVisionMap /></Suspense> : placeholder}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-white/15 pt-4 text-[13px]">
          <p className="text-[#bed1c7]">{tt("Cashea y su red de comercios en Venezuela sirven como referencia de mercado.")}</p>
          <a className="inline-flex min-h-10 items-center gap-2 font-bold text-[#84efb3] hover:underline" href="https://www.cashea.app/tiendas" target="_blank" rel="noreferrer">{tt("Ver directorio de Cashea")} <ArrowRight size={16} /></a>
        </div>
      </div>
    </section>
  );
}

const STEPS: { doodle: DoodleName; label: string; title: string; body: string; tone: string; accent: string }[] = [
  { doodle: "unboxing", label: tt("Elige"), title: tt("Elige lo que quieres"), body: tt("En una tienda Fundora, en la web o escaneando el QR de la caja."), tone: "mint", accent: "#1ee38a" },
  { doodle: "strolling", label: tt("Divide"), title: tt("Paga solo la inicial"), body: tt("Desde 20% según tu nivel. El comercio recibe el resto al instante y te llevas tu compra."), tone: "lemon", accent: "#ffc84e" },
  { doodle: "groovy", label: tt("Sube de nivel"), title: tt("Paga a tiempo y sube"), body: tt("Cada cuota a tiempo suma puntos y cashback. Más nivel, menos inicial y más línea."), tone: "lilac", accent: "#aa90ef" },
];

function Steps({ tryDemo }: { tryDemo: () => void }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const step = STEPS[stepIndex]!;
  useEffect(() => {
    if (paused) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setStepIndex((i) => (i + 1) % STEPS.length), 5000);
    return () => window.clearInterval(id);
  }, [paused]);
  return (
    <Section id="como" eyebrow={tt("Cómo funciona")} title={tt("Tres pasos, cero intereses.")}>
      <div
        className="journey mt-7 sm:mt-9"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false); }}
      >
        <ol className="journey-steps" aria-label={tt("Cómo funciona")}>
          {STEPS.map((item, index) => (
            <li key={item.doodle}>
              <button type="button" aria-pressed={stepIndex === index} aria-controls="journey-scene" onClick={() => setStepIndex(index)}>
                <span className="journey-step-number">{index + 1}</span>
                {item.label}
              </button>
            </li>
          ))}
        </ol>
        <div id="journey-scene" className={`journey-scene journey-${step.tone}`}>
          <div className="journey-copy" aria-live="polite" aria-atomic="true">
            <div key={step.title} className="journey-enter">
              <h3 className="font-display text-[clamp(29px,4.4vw,52px)] font-extrabold leading-[1.04] tracking-[-.045em]">{step.title}</h3>
              <p className="mt-3 max-w-[29rem] text-[15px] leading-relaxed text-ink/75 sm:text-[17px]">{step.body}</p>
            </div>
            <button type="button" className="btn-ink mt-6 inline-flex min-h-11 items-center gap-2 px-5 text-[13px]" onClick={() => stepIndex + 1 < STEPS.length ? setStepIndex(stepIndex + 1) : tryDemo()}>
              {stepIndex + 1 < STEPS.length ? tt("Siguiente paso") : tt("Probar la demo")}
              <ArrowRight size={16} aria-hidden />
            </button>
          </div>
          <div className="journey-art" aria-hidden="true">
            <div className="journey-halo" />
            <span className="mark journey-mark" />
            <Doodle key={step.doodle} name={step.doodle} accent={step.accent} className="journey-mascot journey-enter" />
          </div>
        </div>
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- levels

function Levels() {
  return (
    <Section
      id="niveles"
      eyebrow="Fundora Club"
      title={tt("Tu crédito crece contigo.")}
      body={tt("Empiezas en Semilla con una línea de $100. Cada pago a tiempo te acerca al siguiente nivel; un pago tarde te baja uno.")}
      className="bg-white"
    >
      <div data-reveal className="reveal mt-14 grid grid-cols-6 items-end gap-2 md:gap-4">
        {LEVELS.map((l, i) => {
          const line = Number(l.mainLimit) / 1e6;
          return (
            <div key={l.level} className="flex flex-col items-center text-center">
              <LevelBadge level={l.level} size={40} className="mb-3 hidden sm:grid" />
              <div
                className="grow-bar relative w-full rounded-t-2xl bg-ink"
                style={{ height: `${70 + i * 46}px`, ["--d" as string]: `${i * 110}ms` }}
              >
                <span className="absolute inset-x-0 top-0 h-2 rounded-t-2xl bg-neon" aria-hidden />
                <span className="absolute inset-x-0 top-4 font-display text-[clamp(12px,1.7vw,22px)] font-bold text-white">${line.toLocaleString("en-US")}</span>
              </div>
              <p className="mt-3 text-[clamp(11px,1.3vw,15px)] font-bold leading-tight">{l.name}</p>
              <p className="mt-1 hidden text-[13px] leading-snug text-slate sm:block">
                {tt("Inicial {0}%", Number(l.downPaymentBps) / 100)}
                <br />
                {tt("{0} cuotas", l.installments)}
              </p>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- benefits

const PERKS: { icon: AppIcon; big: string; title: string; body: string }[] = [
  { icon: IconCoins, big: "2%", title: tt("Cashback en cada cuota"), body: tt("Desde 0,5% en Semilla hasta 2% en Diamante, por cada cuota que pagas a tiempo.") },
  { icon: IconFire, big: "x2", title: tt("Rachas que multiplican"), body: tt("3, 6 y 12 pagos seguidos a tiempo multiplican tu cashback por 1,2, 1,5 y 2.") },
  { icon: IconGift, big: "+0,5%", title: tt("Bono por pagar con Cardano"), body: tt("Paga la inicial con ADA, USDM o DJED y suma medio punto más.") },
  { icon: IconUsers, big: "$5", title: tt("Invita y ganan los dos"), body: tt("Cuando tu amigo paga su primera cuota a tiempo, cada uno recibe $5.") },
];

function Benefits({ nav }: { nav: Nav }) {
  return (
    <Section id="beneficios" eyebrow={tt("Recompensas")} title={tt("Pagar a tiempo te devuelve dinero.")} body={tt("El cashback lo paga la comisión del comercio, no tú. Lo canjeas como dólares digitales en tu wallet.")}>
      <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PERKS.map((p, i) => {
          const Icon = p.icon;
          return (
            <div key={p.title} data-reveal className="reveal card card-hover flex flex-col p-6" style={{ ["--d" as string]: `${i * 90}ms` }}>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-mint">
                <Icon duo size={26} className="duo" />
              </span>
              <p className="mt-6 font-display text-[44px] font-extrabold leading-none tracking-tight">{p.big}</p>
              <h3 className="mt-3 font-bold">{p.title}</h3>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink/70">{p.body}</p>
            </div>
          );
        })}
      </div>
      <div data-reveal className="reveal mt-8">
        <button onClick={() => nav.go("recompensas")} className="link inline-flex items-center gap-2 text-[16px] font-bold">
          {tt("Ver recompensas")}
          <ArrowRight size={17} />
        </button>
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- merchants and investors

function Audiences({ nav }: { nav: Nav }) {
  const e = purchaseEconomics(600, 400, 3);
  const parts = [
    { k: tt("Pool de liquidez"), v: e.pool, cls: "bg-neon" },
    { k: tt("Cashback del comprador"), v: e.cashback, cls: "bg-sun" },
    { k: tt("Fundora"), v: e.treasury, cls: "bg-white/70" },
  ];
  return (
    <section id="comercios" className="scroll-mt-16">
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-5 px-5 pb-20 md:px-8 md:pb-28 lg:grid-cols-2">
        <div data-reveal className="reveal card relative overflow-hidden p-8 md:p-10">
          <p className="text-[13px] font-extrabold uppercase tracking-[0.16em] text-moss">{tt("Para comercios")}</p>
          <h2 className="mt-3 text-balance font-display text-[clamp(28px,3.2vw,42px)] font-extrabold leading-[1.05] tracking-[-0.02em]">{tt("Vende hoy. Cobra hoy.")}</h2>
          <ul className="mt-6 space-y-3 text-[15.5px] text-ink/80">
            {[
              tt("Recibes el precio completo menos tu comisión, en la misma transacción."),
              tt("Las cuotas las cobra el contrato: la mora la absorbe el pool, no tu negocio."),
              tt("Cobra con un QR o un enlace, en tienda o por chat."),
            ].map((s) => (
              <li key={s} className="flex gap-3"><BadgeCheck size={20} className="mt-0.5 shrink-0 text-moss" />{s}</li>
            ))}
          </ul>
          <button onClick={() => nav.go("comercios")} className="btn-ink mt-8 inline-flex items-center gap-2 px-6 py-3 text-[15px]">
            {tt("Ver comercios")}
            <ArrowRight size={17} />
          </button>
          <Doodle name="coffee" className="pointer-events-none absolute -bottom-4 -right-4 hidden h-40 w-40 opacity-95 sm:block" />
        </div>
        <div id="invierte" data-reveal className="reveal card-dark on-dark relative overflow-hidden p-8 md:p-10" style={{ ["--d" as string]: "120ms" }}>
          <p className="text-[13px] font-extrabold uppercase tracking-[0.16em] text-neon">Fundora Earn</p>
          <h2 className="mt-3 text-balance font-display text-[clamp(28px,3.2vw,42px)] font-extrabold leading-[1.05] tracking-[-0.02em]">{tt("Tu liquidez financia compras reales.")}</h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-white/75">
            {tt("Deposita stablecoins en el pool y gana con la comisión de cada venta. Sin bloqueo: retiras cuando quieras.")}
          </p>
          <div className="mt-7 rounded-2xl bg-white/[0.06] p-5 ring-1 ring-white/10">
            <p className="text-[13px] text-white/70">{tt("Compra de $600 con comisión de 4% = {0} para repartir", `$${e.merchantFee.toFixed(2)}`)}</p>
            <div className="mt-3 flex h-4 overflow-hidden rounded-full">
              {parts.map((p) => <span key={p.k} className={p.cls} style={{ width: `${(p.v / e.merchantFee) * 100}%` }} />)}
            </div>
            <ul className="mt-4 grid grid-cols-3 gap-2 text-[13px]">
              {parts.map((p) => (
                <li key={p.k}>
                  <span className={`mb-1.5 block h-1.5 w-6 rounded-full ${p.cls}`} aria-hidden />
                  <span className="block font-display text-[20px] font-bold text-white">${p.v.toFixed(2)}</span>
                  <span className="text-white/65">{p.k}</span>
                </li>
              ))}
            </ul>
          </div>
          <button onClick={() => nav.go("invertir")} className="btn-neon mt-8 inline-flex items-center gap-2 px-6 py-3 text-[15px]">
            {tt("Ir a Fundora Earn")}
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- trust

const TRUST: { icon: AppIcon; title: string; body: string; go: string }[] = [
  { icon: ShieldCheck, title: tt("Reglas en contratos públicos"), body: tt("Cada compra, cuota y retiro lo valida un contrato Aiken en Cardano, probado con 78 tests."), go: "seguridad" },
  { icon: Lock, title: tt("Tus datos fuera de la cadena"), body: tt("Ningún nombre, documento ni teléfono va a la blockchain. Sin cookies ni rastreadores."), go: "privacidad" },
  { icon: BadgeCheck, title: tt("Verificación por niveles"), body: tt("Más crédito, más controles: correo y teléfono, y luego documento y selfie."), go: "kyc" },
  { icon: FileSignature, title: tt("Términos claros"), body: tt("Sin intereses ni letra pequeña: recargo del 5% solo si pagas tarde."), go: "terminos" },
];

function Trust({ nav }: { nav: Nav }) {
  return (
    <Section id="confianza" eyebrow={tt("Seguridad y privacidad")} title={tt("Tu dinero en tu wallet. Las reglas, a la vista.")} className="bg-white">
      <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-2">
        {TRUST.map((t, i) => {
          const Icon = t.icon;
          return (
            <button
              key={t.title}
              data-reveal
              onClick={() => nav.go("legal", t.go)}
              className="reveal card-hover group flex items-start gap-5 rounded-[1.375rem] border border-mist bg-paper p-6 text-left"
              style={{ ["--d" as string]: `${i * 90}ms` }}
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink text-neon"><Icon size={24} /></span>
              <span className="min-w-0">
                <span className="block font-display text-[19px] font-bold">{t.title}</span>
                <span className="mt-1 block text-[14.5px] leading-relaxed text-ink/70">{t.body}</span>
                <span className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-bold text-moss">
                  {tt("Leer más")}
                  <ArrowRight size={15} className="transition group-hover:translate-x-1" />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- languages

const HELLO: Record<Locale, string> = { es: "Hola", en: "Hello", pt: "Olá", fr: "Bonjour", de: "Hallo", zh: "你好" };

function Languages() {
  return (
    <Section eyebrow={tt("Seis idiomas")} title={tt("Fundora habla tu idioma.")} body={tt("Detectamos tu idioma al entrar, desde la pantalla de carga. Cámbialo cuando quieras.")}>
      <div data-reveal className="reveal mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {LOCALES.map((l) => {
          const on = l.id === locale;
          return (
            <button
              key={l.id}
              lang={l.id}
              onClick={() => !on && setLocale(l.id as Locale)}
              aria-current={on ? "true" : undefined}
              className={`rounded-[1.375rem] p-5 text-left transition ${on ? "bg-ink text-white" : "card card-hover"}`}
            >
              <span className={`block font-display text-[30px] font-extrabold leading-none ${on ? "text-neon" : ""}`}>{HELLO[l.id as Locale]}</span>
              <span className={`mt-3 block text-[14px] font-semibold ${on ? "text-white/75" : "text-slate"}`}>{l.name}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- final call and footer

function FinalCta({ tryDemo, nav }: { tryDemo: () => void; nav: Nav }) {
  return (
    <section className="mx-auto max-w-[1240px] px-5 pb-20 md:px-8 md:pb-28">
      <div data-reveal className="reveal relative isolate overflow-hidden rounded-[2rem] bg-[#b8f5ce] px-7 pt-10 md:px-14 md:py-20">
        <div className="relative z-10 max-w-[40rem]">
          <h2 className="text-balance font-display text-[clamp(36px,5.4vw,72px)] font-extrabold leading-[0.98] tracking-[-0.035em]">{tt("Tu próxima compra, en cuotas.")}</h2>
          <p className="mt-4 text-[17px] text-ink/75">{tt("Pruébalo ahora en modo demo, sin wallet y sin registrarte.")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button onClick={tryDemo} className="btn-ink inline-flex items-center gap-2 px-7 py-4 text-[16px]">
              {tt("Probar la demo")}
              <ArrowRight size={18} />
            </button>
            <button onClick={() => nav.go("inicio")} className="rounded-full border-2 border-ink px-7 py-[14px] text-[16px] font-bold transition hover:bg-ink hover:text-neon">
              {tt("Abrir la app")}
            </button>
          </div>
        </div>
        <div className="closing-mascots pointer-events-none" aria-hidden="true">
          <span className="mark closing-mark" />
          <Doodle name="dancing" accent="#ffffff" className="closing-dance" />
          <Doodle name="loving" accent="#f5ccff" className="closing-love" />
        </div>
      </div>
    </section>
  );
}

function Footer({ nav }: { nav: Nav }) {
  const col = (title: string, items: [string, () => void][]) => (
    <div>
      <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-white/50">{title}</p>
      <ul className="mt-4 space-y-2.5">
        {items.map(([label, go]) => (
          <li key={label}>
            <button onClick={go} className="text-left text-[14.5px] text-white/80 transition hover:text-neon">{label}</button>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer className="on-dark bg-ink text-white">
      <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:px-8">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2.5">
            <span className="mark h-8 w-12" aria-hidden />
            <Wordmark className="h-[19px] text-white" />
          </div>
          <p className="mt-3 max-w-[18rem] text-[14px] leading-relaxed text-white/65">{tt("Compra hoy y paga en cuotas sin intereses, con contratos inteligentes en Cardano.")}</p>
          <a href="https://github.com/NewtonSupreme/fundora" target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-[14px] font-semibold hover:border-neon">
            <Github size={16} />
            GitHub
          </a>
        </div>
        {col(tt("Producto"), [
          [tt("Explorar"), () => nav.go("explorar")],
          [tt("Recompensas"), () => nav.go("recompensas")],
          [tt("Seguros"), () => nav.go("seguros")],
          ["Fundora Earn", () => nav.go("invertir")],
        ])}
        {col(tt("Legal"), [
          [tt("Términos de uso"), () => nav.go("legal", "terminos")],
          [tt("Privacidad"), () => nav.go("legal", "privacidad")],
          [tt("Seguridad"), () => nav.go("legal", "seguridad")],
          [tt("Registro y KYC"), () => nav.go("legal", "kyc")],
        ])}
        <div>
          <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-white/50">{tt("Equipo")}</p>
          <p className="mt-4 text-[14.5px] font-bold">Newton</p>
          <p className="text-[14.5px] text-white/80">Leandro Marquez</p>
          <p className="mt-3 text-[13px] text-white/55">Cardano DevX Hackathon 2026</p>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-[1240px] px-5 py-5 text-[12.5px] text-white/50 md:px-8">
          {tt("Prototipo en la red de prueba preprod de Cardano. fUSD es un token de prueba sin valor. Las tiendas y aseguradoras de la demo son ficticias.")}
        </p>
      </div>
    </footer>
  );
}
