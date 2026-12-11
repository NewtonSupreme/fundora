import { asset } from "../lib/catalog";
import { levelInfo, lineLimit, parseUnits } from "fundora-off-chain";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CircleCheck,
  FileSignature,
  Heart,
  ShieldCheck,
  ShoppingBag,
  Store,
  TrendingUp,
  Zap,
} from "lucide-react";

import type { Nav } from "../App";
import { Avatar } from "../components/Avatar";
import { Emblem } from "../components/Art";
import { Featured, HeroCarousel, LinesAndNext, ProductRail, QuickActions, StoresStrip } from "../components/HomeSections";
import { PlanRow } from "../components/PlanRow";
import { DemoButton, Empty, Panel, SectionTitle, Skeleton, Sparkline, TxButton } from "../components/ui";
import type { Activity } from "../lib/activity";
import { CATEGORIES } from "../lib/catalog";
import { ago, usd } from "../lib/format";
import { useFundora } from "../lib/store";

export function HomePage({ nav }: { nav: Nav }) {
  const { plans, profile, loading, wallet } = useFundora();
  return (
    <>
      <div className="grid grid-cols-1 gap-5 px-4 md:px-7 xl:grid-cols-[minmax(0,1fr)_300px]">
        <HeroCarousel first={<Hero nav={nav} />} nav={nav} />
        <ProfileCard nav={nav} />
      </div>
      <Panel className="mt-5">
        <Stats nav={nav} />
        <LinesAndNext nav={nav} />
        <QuickActions nav={nav} />
        <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_200px]">
          <div className="flex flex-col gap-5">
            <div className="card px-5 pb-2 pt-4">
              <SectionTitle title="Mis financiaciones" action="Ver todas" onAction={() => nav.go("financiacion")} />
              <div className="divide-y divide-mist border-t border-mist">
                {loading && wallet ? (
                  <div className="flex flex-col gap-3 py-4">
                    <Skeleton className="h-20" />
                    <Skeleton className="h-20" />
                  </div>
                ) : plans.length > 0 ? (
                  plans.slice(0, 3).map((p) => <PlanRow key={p.plan.planId} located={p} compact />)
                ) : (
                  <div className="py-5">
                    <Empty
                      icon={<ShoppingBag size={22} />}
                      art="shopping_bags"
                      title={wallet ? "Aún no tienes financiaciones" : "Conecta tu wallet para ver tus financiaciones"}
                      body={
                        wallet
                          ? profile
                            ? "Elige un producto, paga la inicial y lleva el resto en cuotas sin intereses."
                            : "Abre tu perfil Fundora gratis y empieza en el nivel Semilla."
                          : "Compra hoy y paga en cuotas, con contratos inteligentes en Cardano."
                      }
                      action={wallet ? "Explorar ofertas" : "Conectar wallet"}
                      onAction={() => (wallet ? nav.go("explorar") : nav.openWallet())}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="card px-5 pb-5 pt-4">
              <SectionTitle title="Explora categorías" action="Ver todas" onAction={() => nav.go("explorar")} />
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {CATEGORIES.filter((c) => c.id !== "daily").map((c) => (
                  <button
                    key={c.id}
                    onClick={() => nav.go("explorar", `cat:${c.id}`)}
                    className="group flex flex-col items-center gap-2 rounded-xl border border-mist bg-white px-2 pb-2.5 pt-3 transition hover:-translate-y-0.5 hover:border-neon hover:shadow-md"
                  >
                    <Emblem icon={c.icon} size={52} className="art-float" />
                    <span className="text-[12.5px] font-semibold">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <div className="card-dark relative min-h-[228px] overflow-hidden p-6">
              <img src={asset("img/coin.jpg")} alt="" className="absolute bottom-0 right-0 h-full w-[52%] object-cover [mask-image:linear-gradient(90deg,transparent,black_30%)]" />
              <div className="relative max-w-[60%]">
                <h3 className="text-[21px] font-extrabold">Financia tus sueños</h3>
                <p className="mt-2 text-[15px] leading-snug text-white/85">
                  Desde tecnología hasta proyectos, en la blockchain de Cardano.
                </p>
                <button onClick={() => nav.go("explorar")} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-[14px] font-bold text-ink transition hover:bg-emerald-50">
                  Crear solicitud <ArrowRight size={16} />
                </button>
              </div>
            </div>
            <RecentActivity nav={nav} />
          </div>

          <div className="card-dark relative flex min-h-[420px] flex-col items-center justify-end overflow-hidden px-4 pb-5 text-center">
            <img src={asset("img/coin-tower.jpg")} alt="" className="absolute inset-x-0 top-0 h-[64%] w-full object-cover [mask-image:linear-gradient(180deg,black_70%,transparent)]" />
            <div className="relative">
              <p className="text-[22px] font-extrabold tracking-wide">FUNDORA</p>
              <p className="mt-1 text-[15px] leading-snug text-white/85">Construyendo un ecosistema financiero más libre.</p>
              <button onClick={() => nav.go("soporte")} className="btn-neon mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-[14px]">
                Con Cardano <Heart size={15} />
              </button>
            </div>
          </div>
        </div>
        <ProductRail nav={nav} />
        <StoresStrip nav={nav} />
        <Featured nav={nav} />
      </Panel>
    </>
  );
}

function Hero({ nav }: { nav: Nav }) {
  const { wallet } = useFundora();
  return (
    <div className="relative min-h-[335px] overflow-hidden rounded-[1.5rem] border border-neon/35 bg-gradient-to-br from-[#0b2a1f] via-ink-2 to-ink">
      <img
        src={asset("img/hero.jpg")}
        alt="Compradora feliz con Fundora"
        className="absolute right-0 top-0 hidden h-full w-[55%] object-cover object-left md:block [mask-image:linear-gradient(90deg,transparent_0%,black_18%)]"
      />
      <div className="relative z-10 max-w-[480px] px-7 py-8 md:px-9">
        <h1 className="text-[34px] font-extrabold leading-[1.02] tracking-tight text-white sm:text-[40px] 2xl:text-[50px]">
          Tu próximo paso,
          <br />
          <span className="text-gradient">financiado.</span>
        </h1>
        <p className="mt-4 text-[17px] leading-snug text-white/90">
          Compra hoy, paga en cuotas con Cardano de forma segura, transparente y sin complicaciones.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button onClick={() => nav.go("explorar")} className="btn-neon inline-flex items-center gap-2 px-7 py-3.5 text-[16px]">
            Explorar ofertas <ArrowRight size={18} />
          </button>
          {!wallet && <DemoButton className="rounded-xl border border-white/25 px-5 py-3.5 text-[15px] font-semibold text-white transition hover:border-neon hover:bg-white/5" label="Probar demo" />}
        </div>
        <div className="mt-6 flex flex-wrap gap-5 text-[12.5px] leading-tight text-white/80">
          {[
            [CircleCheck, "Financiación", "flexible"],
            [FileSignature, "Contratos", "inteligentes"],
            [ShieldCheck, "Pagos", "seguros"],
          ].map(([Icon, a, b]) => {
            const I = Icon as typeof CircleCheck;
            return (
              <span key={a as string} className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full border border-neon/50 text-neon">
                  <I size={16} />
                </span>
                <span>
                  {a as string}
                  <br />
                  {b as string}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ProfileCard({ nav }: { nav: Nav }) {
  const { wallet, profile, balance, stableUnit, keyHash, activity, run } = useFundora();
  const level = profile?.profile.level ?? 1;
  const info = levelInfo(level);
  const fusd = balance[stableUnit] ?? 0n;
  const spark = [3, 4, 3.6, 4.4, 4.1, 5.2, 4.8, 5.9, 5.4, 6.8, 6.3, 7.6, 8.1, 7.7, 9.2];
  return (
    <div className="card-dark flex flex-col p-5">
      <div className="flex items-center justify-between">
        <p className="text-[17px] font-semibold">Tu perfil</p>
        <button onClick={() => (wallet ? nav.go("club") : nav.openWallet())} className="flex items-center gap-1 text-[13px] font-semibold text-neon underline-offset-2 hover:underline">
          Ver perfil <ArrowRight size={14} />
        </button>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <Avatar seed={keyHash} size={78} />
        <div className="min-w-0">
          <p className="truncate text-[18px] font-bold">{wallet ? (profile ? `Nivel ${level} · ${info.name}` : "Sin perfil aún") : "Invitado"}</p>
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-moss px-2 py-1 text-[12px] font-semibold">
            <BadgeCheck size={13} />
            {wallet ? (profile ? `Usuario ${info.name}` : wallet.name) : "Conecta tu wallet"}
          </span>
        </div>
      </div>
      <div className="relative mt-5 flex-1 overflow-hidden rounded-2xl border border-neon/25 bg-gradient-to-br from-[#0f3a2a] to-ink p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-semibold">Tu wallet</p>
            <p className="mt-2 text-[23px] font-extrabold">{wallet ? usd(fusd) : "—"}</p>
            <p className="text-[11px] text-white/55">fUSD · stablecoin de prueba</p>
          </div>
          {wallet ? (
            <TxButton
              label="Recargar"
              busyKey="faucet"
              className="btn-neon px-3.5 py-2 text-[13px]"
              onClick={() =>
                void run("faucet", (c) => c.faucet(parseUnits("1000")), {
                  kind: "faucet",
                  title: "Recarga de fUSD de prueba",
                  amount: "$1,000.00",
                  success: "fUSD en camino a tu wallet",
                })
              }
            />
          ) : (
            <button onClick={nav.openWallet} className="btn-neon px-3.5 py-2 text-[13px]">
              Conectar
            </button>
          )}
        </div>
        <Sparkline points={spark} className="absolute inset-x-0 bottom-0 h-16 w-full" />
      </div>
      {activity.length === 0 && wallet && <p className="mt-3 text-[11.5px] text-white/50">Tip: recarga fUSD gratis para probar tu primera compra.</p>}
    </div>
  );
}

function Stats({ nav }: { nav: Nav }) {
  const { wallet, profile, plans } = useFundora();
  const p = profile?.profile;
  const pending = plans.reduce((n, { plan }) => n + plan.remaining, 0n);
  const available = p ? lineLimit("main", p.level) - p.usedMain : lineLimit("main", 1);
  const cards = [
    { icon: ShoppingBag, tone: "bg-emerald-100 text-emerald-700", label: "Mis acuerdos activos", value: wallet ? String(p?.activePlans ?? 0n) : "—", link: "Ver detalles", go: "financiacion" },
    { icon: CalendarDays, tone: "bg-sky-100 text-sky-600", label: "Cuotas pendientes", value: wallet ? usd(pending) : "—", link: "Ver calendario", go: "cuotas" },
    { icon: TrendingUp, tone: "bg-violet-100 text-violet-600", label: "Límite disponible", value: usd(available, 0), link: "Solicitar más", go: "club" },
    {
      icon: ShieldCheck,
      tone: "bg-orange-100 text-orange-500",
      label: "Historial verificado",
      value: !p ? "—" : p.latePayments === 0n ? "100%" : `${p.latePayments} atraso${p.latePayments === 1n ? "" : "s"}`,
      link: "Ver actividad",
      go: "actividad",
    },
  ] as const;
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {cards.map(({ icon: Icon, tone, label, value, link, go }) => (
        <div key={label} className="card flex flex-col items-start gap-2 px-3.5 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-4 sm:py-4">
          <span className={`grid h-11 w-11 shrink-0 sm:h-16 sm:w-16 [&_svg]:h-6 [&_svg]:w-6 sm:[&_svg]:h-[30px] sm:[&_svg]:w-[30px] place-items-center rounded-2xl ${tone}`}>
            <Icon size={30} strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-medium">{label}</p>
            <p className="tabular text-[21px] font-extrabold leading-tight sm:text-[26px]">{value}</p>
            <button onClick={() => nav.go(go)} className="flex items-center gap-1 text-[12.5px] font-semibold text-moss hover:underline">
              {link} <ArrowRight size={13} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

const KIND_ICON: Record<Activity["kind"], { icon: typeof Zap; cls: string }> = {
  payment: { icon: CircleCheck, cls: "bg-emerald-50 text-emerald-600" },
  purchase: { icon: Zap, cls: "bg-sky-50 text-sky-600" },
  profile: { icon: BadgeCheck, cls: "bg-violet-50 text-violet-600" },
  deposit: { icon: TrendingUp, cls: "bg-emerald-50 text-emerald-600" },
  withdraw: { icon: TrendingUp, cls: "bg-orange-50 text-orange-500" },
  faucet: { icon: Store, cls: "bg-violet-50 text-violet-600" },
};

export function ActivityItem({ a }: { a: Activity }) {
  const { icon: Icon, cls } = KIND_ICON[a.kind];
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${cls}`}>
        <Icon size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold">{a.title}</p>
        <p className="text-[11.5px] text-slate">
          {ago(a.at)}
          {a.detail ? ` · ${a.detail}` : ""}
        </p>
      </div>
      {a.amount && <span className={`text-[14px] font-extrabold ${a.kind === "payment" ? "text-moss" : ""}`}>{a.amount}</span>}
    </div>
  );
}

function RecentActivity({ nav }: { nav: Nav }) {
  const { activity, wallet } = useFundora();
  return (
    <div className="card px-5 pb-3 pt-4">
      <SectionTitle title="Actividad reciente" action="Ver todas" onAction={() => nav.go("actividad")} />
      <div className="divide-y divide-mist">
        {activity.slice(0, 3).map((a) => (
          <ActivityItem key={a.txHash} a={a} />
        ))}
        {activity.length === 0 && (
          <p className="py-4 text-sm text-slate">{wallet ? "Tus transacciones aparecerán aquí." : "Conecta tu wallet para ver tu actividad."}</p>
        )}
      </div>
    </div>
  );
}
