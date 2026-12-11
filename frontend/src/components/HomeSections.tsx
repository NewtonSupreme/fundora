import { installments, LEVEL_NAMES, lineLimit, minDownPayment, nextDueAmount, planStatus, UNIT } from "fundora-off-chain";
import { ArrowRight, ChevronLeft, ChevronRight, Store } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import type { Nav } from "../App";
import { MERCHANT_BRAND, MERCHANT_NAMES, type Product, PRODUCTS } from "../lib/catalog";
import { usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { Emblem, ProductArt } from "./Art";
import { planLabel, usePay } from "./PlanRow";
import { MerchantLogo, useMerchantIds } from "./StoreModal";
import { TxButton } from "./ui";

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

// ------------------------------------------------------------------ hero

/** The home banner: the design's hero first, then two more stories, rotating. */
export function HeroCarousel({ first, nav }: { first: ReactNode; nav: Nav }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const slides = [
    first,
    <Slide
      key="invest"
      tone="from-[#0b2a1f] via-[#0c3326] to-ink"
      kicker="Fundora Earn"
      title={
        <>
          Tu dinero financia
          <br />
          <span className="text-gradient">compras reales.</span>
        </>
      }
      body="Deposita fUSD en el pool de crédito y gana con la comisión que paga cada comercio. Retira cuando quieras."
      cta="Invertir en el pool"
      onCta={() => nav.go("invertir")}
      art={["money_bag", "chart_increasing", "coin"]}
    />,
    <Slide
      key="merchants"
      tone="from-[#0b1e3f] via-[#0c2a3a] to-ink"
      kicker="Para comercios"
      title={
        <>
          Cobra hoy.
          <br />
          <span className="text-gradient">Nosotros cobramos las cuotas.</span>
        </>
      }
      body="Recibe el precio al instante menos tu comisión, con un QR o un enlace de cobro. Sin riesgo de impago."
      cta="Crear un cobro con QR"
      onCta={() => nav.go("comercios")}
      art={["department_store", "credit_card", "shopping_bags"]}
    />,
  ];
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setI((n) => (n + 1) % slides.length), 7000);
    return () => clearTimeout(t);
  }, [i, paused, slides.length]);
  return (
    <div className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div key={i} className="fade-slide">
        {slides[i]}
      </div>
      <div className="absolute bottom-4 right-5 z-20 flex items-center gap-2">
        <button aria-label="Anterior" onClick={() => setI((n) => (n + slides.length - 1) % slides.length)} className="grid h-8 w-8 place-items-center rounded-full bg-black/30 text-white backdrop-blur transition hover:bg-black/50">
          <ChevronLeft size={16} />
        </button>
        {slides.map((_, n) => (
          <button key={n} aria-label={`Ir al banner ${n + 1}`} onClick={() => setI(n)} className={`h-2 rounded-full transition-all ${n === i ? "w-7 bg-neon" : "w-2 bg-white/40"}`} />
        ))}
        <button aria-label="Siguiente" onClick={() => setI((n) => (n + 1) % slides.length)} className="grid h-8 w-8 place-items-center rounded-full bg-black/30 text-white backdrop-blur transition hover:bg-black/50">
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

function Slide({ tone, kicker, title, body, cta, onCta, art }: { tone: string; kicker: string; title: ReactNode; body: string; cta: string; onCta: () => void; art: string[] }) {
  return (
    <div className={`relative min-h-[335px] overflow-hidden rounded-[1.5rem] border border-neon/35 bg-gradient-to-br ${tone}`}>
      <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-neon/15 blur-3xl" />
      <div className="absolute right-6 top-1/2 hidden h-[260px] w-[42%] -translate-y-1/2 md:block">
        <Emblem icon={art[0]!} size={190} className="bob absolute right-[22%] top-6 drop-shadow-[0_24px_30px_rgba(0,0,0,0.45)]" />
        <Emblem icon={art[1]!} size={96} className="bob absolute right-0 top-0 [animation-delay:-1.3s] drop-shadow-[0_14px_20px_rgba(0,0,0,0.4)]" />
        <Emblem icon={art[2]!} size={84} className="bob absolute bottom-0 left-[6%] [animation-delay:-2.4s] drop-shadow-[0_14px_20px_rgba(0,0,0,0.4)]" />
      </div>
      <div className="relative z-10 max-w-[520px] px-7 py-8 md:px-9">
        <span className="inline-block rounded-full border border-neon/40 bg-neon/10 px-3 py-1 text-[12px] font-bold uppercase tracking-wider text-neon">{kicker}</span>
        <h2 className="mt-4 text-[32px] font-extrabold leading-[1.05] tracking-tight text-white sm:text-[38px]">{title}</h2>
        <p className="mt-3 max-w-md text-[16px] leading-snug text-white/80">{body}</p>
        <button onClick={onCta} className="btn-neon mt-6 inline-flex items-center gap-2 px-6 py-3 text-[15px]">
          {cta} <ArrowRight size={17} />
        </button>
      </div>
    </div>
  );
}

// --------------------------------------------------- lines & next payment

export function LinesAndNext({ nav }: { nav: Nav }) {
  const { profile, plans, wallet } = useFundora();
  const p = profile?.profile;
  const level = p?.level ?? 1;
  const lines = [
    { id: "main" as const, name: "Principal", used: p?.usedMain ?? 0n },
    { id: "daily" as const, name: "Cotidiana", used: p?.usedDaily ?? 0n },
  ];
  return (
    <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[19px] font-extrabold tracking-tight">Tus líneas</h2>
          <button onClick={nav.simulate} className="text-[13.5px] font-bold text-ink underline decoration-neon decoration-2 underline-offset-4 hover:text-moss">
            Simula tu compra
          </button>
        </div>
        <button onClick={() => nav.go("comercios")} className="mb-3 flex w-full items-center gap-3 rounded-2xl bg-sky-50 px-4 py-3 text-left transition hover:bg-sky-100">
          <Emblem icon="convenience_store" size={42} />
          <span className="text-[14px]">
            Desde {installments(level)} cuotas con la Principal.
            <span className="block font-bold">¿Dónde uso mis líneas?</span>
          </span>
          <ChevronRight size={18} className="ml-auto shrink-0 text-slate" />
        </button>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {lines.map((l) => {
            const limit = lineLimit(l.id, level);
            const available = limit > l.used ? limit - l.used : 0n;
            const share = limit === 0n ? 0 : Number((available * 1000n) / limit) / 10;
            return (
              <button key={l.id} onClick={() => nav.go(wallet ? "financiacion" : "club")} className="group rounded-2xl border border-mist p-4 text-left transition hover:border-neon hover:shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-[17px] font-semibold">{l.name}</span>
                  <ChevronRight size={18} className="text-slate transition group-hover:translate-x-0.5" />
                </div>
                <p className="tabular mt-1 text-[26px] font-extrabold leading-tight">
                  {usd(available).split(".")[0]}
                  <sup className="ml-0.5 text-[13px]">{usd(available).split(".")[1]}</sup>
                </p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-mist">
                  <div className="h-full rounded-full bg-gradient-to-r from-neon-2 to-neon transition-[width] duration-700" style={{ width: `${share}%` }} />
                </div>
                <p className="mt-1.5 text-[12px] text-slate">
                  {wallet ? `Disponible de ${usd(limit, 0)}` : `Línea inicial de ${usd(limit, 0)}`}
                </p>
              </button>
            );
          })}
        </div>
      </div>
      <NextPayment nav={nav} plans={plans} />
    </div>
  );
}

function NextPayment({ nav, plans }: { nav: Nav; plans: ReturnType<typeof useFundora>["plans"] }) {
  const { merchants, wallet } = useFundora();
  const pay = usePay();
  const now = useNow(20_000);
  const next = [...plans].sort((a, b) => Number(a.plan.nextDue - b.plan.nextDue))[0];

  if (!next) {
    return (
      <div className="card flex items-center gap-5 overflow-hidden p-6">
        <Emblem icon="spiral_calendar" size={96} className="bob shrink-0" />
        <div>
          <p className="text-[19px] font-extrabold tracking-tight">{wallet ? "No tienes pagos pendientes" : "Tus pagos, en un vistazo"}</p>
          <p className="mt-1 text-sm text-slate">{wallet ? "Cuando financies una compra verás aquí tu próxima cuota y cuánto falta." : "Conecta tu wallet o prueba el modo demo para ver tu calendario de cuotas."}</p>
          <button onClick={() => (wallet ? nav.go("explorar") : nav.openWallet())} className="mt-3 text-sm font-bold text-ink underline decoration-neon decoration-2 underline-offset-4">
            {wallet ? "Ir a comprar" : "Conectar wallet"}
          </button>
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
  const late = status !== "current";
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="ticket flex min-h-[220px] overflow-hidden rounded-[1.4rem] shadow-[0_12px_30px_-18px_rgba(6,17,13,0.5)]">
      <div className="flex flex-[1.25] flex-col justify-between bg-gradient-to-br from-[#2af29a] to-[#14c477] p-5 pl-7 text-ink">
        <div>
          <p className="text-[13px] font-semibold opacity-75">Próxima cuota · {label.title}</p>
          <p className="tabular mt-1 text-[38px] font-extrabold leading-none tracking-tight">{usd(nextDueAmount(next.plan))}</p>
          <p className="mt-1 text-[13px] font-medium opacity-75">
            Cuota {next.plan.installmentsPaid + 1} de {next.plan.installmentsTotal} · {label.merchant}
          </p>
        </div>
        <TxButton
          label={late ? "Pagar ahora (con recargo)" : "Pagar ahora"}
          busyKey={`pay-${next.plan.planId}`}
          onClick={() => void pay(next)}
          className="mt-4 w-fit rounded-full border-2 border-ink px-5 py-2 text-[14px] font-bold transition hover:bg-ink hover:text-neon"
        />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center bg-ink px-4 py-5 text-white">
        <Emblem icon={late ? "alarm_clock" : "hourglass_not_done"} size={50} className="bob" />
        <p className="mt-2 text-[13px] text-white/70">{late ? "Venció hace" : "Vence en"}</p>
        {late ? (
          <p className="tabular mt-1 text-2xl font-extrabold text-red-300">{Math.max(1, Math.round((now - due) / DAY))} días</p>
        ) : (
          <div className="tabular mt-1 flex items-start gap-1.5 text-center">
            {[
              [pad(d), "Días"],
              [pad(h), "Hs"],
              [pad(m), "Min"],
            ].map(([v, u], k) => (
              <div key={u} className="flex items-start gap-1.5">
                {k > 0 && <span className="text-xl font-bold text-white/40">:</span>}
                <div>
                  <p className="text-[26px] font-extrabold leading-none">{v}</p>
                  <p className="mt-1 text-[11px] text-white/55">{u}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------- quick actions

export function QuickActions({ nav }: { nav: Nav }) {
  const actions: { icon: string; label: string; onClick: () => void }[] = [
    { icon: "mobile_phone", label: "Pagar en tienda", onClick: nav.payInStore },
    { icon: "credit_card", label: "Simular compra", onClick: nav.simulate },
    { icon: "tear_off_calendar", label: "Pagar cuotas", onClick: () => nav.go("cuotas") },
    { icon: "money_bag", label: "Invertir", onClick: () => nav.go("invertir") },
    { icon: "crown", label: "Fundora Club", onClick: () => nav.go("club") },
    { icon: "department_store", label: "Comercios", onClick: () => nav.go("comercios") },
  ];
  return (
    <div className="mt-5 flex snap-x gap-3 overflow-x-auto pb-1 [scrollbar-width:none] sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-6">
      {actions.map((a) => (
        <button key={a.label} onClick={a.onClick} className="card group flex w-[112px] shrink-0 snap-start flex-col items-center gap-2 px-3 py-4 text-center transition hover:-translate-y-1 hover:border-neon hover:shadow-lg sm:w-auto">
          <Emblem icon={a.icon} size={48} className="art-float" />
          <span className="text-[13.5px] font-bold leading-tight">{a.label}</span>
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------ product sections

function terms(p: Product, level: number) {
  const down = minDownPayment(level, p.price);
  const count = installments(level);
  return { down, count, each: (p.price - down) / BigInt(count) };
}

export function ProductRail({ nav }: { nav: Nav }) {
  const { profile } = useFundora();
  const level = profile?.profile.level ?? 1;
  const items = [...PRODUCTS].sort((a, b) => Number(b.price - a.price)).slice(0, 10);
  return (
    <section className="mt-8">
      <RailTitle title="Productos en más cuotas" onMore={() => nav.go("explorar")} />
      <div className="rail">
        {items.map((p) => {
          const t = terms(p, Math.max(level, 5));
          return (
            <button key={p.id} onClick={() => nav.buy(p)} className="card group flex w-[300px] items-stretch overflow-hidden text-left transition hover:-translate-y-1 hover:shadow-xl">
              <div className="relative w-[44%] shrink-0">
                <ProductArt icon={p.icon} tint={p.tint} className="h-full min-h-[150px] w-full" size="70%" />
                <span className="absolute left-2 top-2 rounded-full bg-violet-100 px-2.5 py-0.5 text-[12px] font-bold text-violet-700">{t.count} cuotas</span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
                <div>
                  <p className="line-clamp-2 text-[14px] font-semibold uppercase leading-snug tracking-wide text-ink/80">{p.name}</p>
                  <p className="tabular mt-1.5 text-[22px] font-extrabold">{usd(p.price, 0)}</p>
                </div>
                <p className="text-[12px] text-slate">
                  Desde nivel {LEVEL_NAMES[4]}: {usd(t.down, 0)} hoy + {t.count}×{usd((t.each / UNIT) * UNIT, 0)}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function StoresStrip({ nav }: { nav: Nav }) {
  const ids = useMerchantIds();
  return (
    <section className="card mt-8 p-5">
      <button onClick={() => nav.go("comercios")} className="mb-4 flex w-full items-center justify-between text-left">
        <span className="flex items-center gap-2 text-[17px] font-bold">
          <Store size={18} className="text-moss" /> Tiendas con Fundora
        </span>
        <ChevronRight size={20} />
      </button>
      <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]">
        <div className="marquee flex w-max gap-4">
          {[...ids, ...ids].map((id, k) => (
            <button key={`${id}-${k}`} onClick={() => nav.go("explorar", MERCHANT_NAMES[id] ?? id)} className="group flex w-[112px] flex-col items-center gap-2" aria-label={MERCHANT_NAMES[id]}>
              <MerchantLogo id={id} />
              <span className="text-[12.5px] font-bold">{MERCHANT_NAMES[id] ?? id}</span>
              <span className="-mt-1.5 text-[11px] text-slate">{MERCHANT_BRAND[id]?.tagline}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Featured({ nav }: { nav: Nav }) {
  const { profile } = useFundora();
  const level = profile?.profile.level ?? 1;
  const items = PRODUCTS.filter((p) => p.was || p.featured).slice(0, 8);
  return (
    <section className="mt-8">
      <RailTitle title="Destacados de la semana" onMore={() => nav.go("explorar")} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {items.map((p) => {
          const t = terms(p, level);
          const off = p.was ? Math.round(Number(((p.was - p.price) * 100n) / p.was)) : 0;
          return (
            <button key={p.id} onClick={() => nav.buy(p)} className="card group flex flex-col overflow-hidden text-left transition hover:-translate-y-1 hover:shadow-xl">
              <div className="relative">
                <ProductArt icon={p.icon} tint={p.tint} className="aspect-square w-full" />
                {off > 0 && <span className="absolute left-3 top-3 rounded-full bg-red-500 px-2.5 py-0.5 text-[12px] font-extrabold text-white">-{off}%</span>}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="line-clamp-2 text-[14.5px] font-semibold leading-snug">{p.name}</p>
                <p className="text-[12px] text-slate">{MERCHANT_NAMES[p.merchantId]}</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="tabular text-[22px] font-extrabold">{usd(p.price, 0)}</span>
                  {p.was !== undefined && <span className="tabular text-[13px] text-slate line-through">{usd(p.was, 2)}</span>}
                </div>
                <p className="mt-auto pt-2 text-[12px] font-semibold text-moss">
                  {usd(t.down, 0)} hoy + {t.count} cuotas
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function RailTitle({ title, onMore }: { title: string; onMore: () => void }) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <h2 className="text-[22px] font-extrabold tracking-tight md:text-[24px]">{title}</h2>
      <button onClick={onMore} className="inline-flex items-center gap-1 text-[14px] font-bold text-ink underline decoration-neon decoration-2 underline-offset-4 hover:text-moss">
        Explorar <ArrowRight size={15} />
      </button>
    </div>
  );
}
