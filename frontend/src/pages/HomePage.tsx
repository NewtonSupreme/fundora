import { lineLimit } from "fundora-off-chain";

import type { Nav } from "../App";
import {
  CategoryChips,
  CategoryTiles,
  Featured,
  HeroPromo,
  InsuranceStrip,
  PayMethodsStrip,
  Lines,
  NextPayment,
  ProductRail,
  ProductsPromo,
  ProfileCard,
  PromoCard,
  PromoCarousel,
  QuickActions,
  StoresStrip,
} from "../components/HomeSections";
import {
  type AppIcon,
  ArrowRight,
  IconCalendar,
  IconChart,
  IconCoins,
  IconGift,
  IconHandCoins,
  IconPackage,
  IconStar,
  IconStore,
  ShieldCheck,
  ShoppingBag,
} from "../components/icons";
import { FirstSteps } from "../components/Onboarding";
import { PlanRow } from "../components/PlanRow";
import { Empty, SectionTitle, Skeleton } from "../components/ui";
import type { Activity } from "../lib/activity";
import { asset } from "../lib/catalog";
import { ago, usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";
import { RewardsStrip } from "../components/RewardsStrip";
import { LiveShipmentCard } from "../components/Delivery";
import { progressOf, useShipments } from "../lib/delivery";

export function HomePage({ nav }: { nav: Nav }) {
  return (
    <div className="flex flex-col gap-8 px-4 pb-14 md:px-7">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <PromoCarousel
          slides={[
            { key: "hero", node: <HeroPromo nav={nav} /> },
            {
              key: "deal",
              node: (
                <PromoCard
                  bg="#fde9e7"
                  kicker={tt("Solo esta semana")}
                  title={tt("Hasta 6 cuotas y 50% de inicial en TechStore.")}
                  body={tt("Del 11 al 14 de diciembre.")}
                  cta={tt("Ver ofertas")}
                  doodle="dancing"
                  onClick={() => nav.go("explorar", "TechStore")}
                />
              ),
            },
            {
              key: "insurance",
              node: (
                <PromoCard
                  bg="#e6edff"
                  kicker={tt("Fundora Seguros")}
                  title={tt("Tu póliza de carro, en cuotas sin intereses.")}
                  body={tt("RCV, pérdida total o cobertura amplia. También salud, vida y hogar.")}
                  cta={tt("Cotizar seguro")}
                  doodle="levitate"
                  onClick={() => nav.go("seguros")}
                />
              ),
            },
            { key: "tech", node: <ProductsPromo nav={nav} /> },
            {
              key: "earn",
              node: (
                <PromoCard
                  bg="#dcfbec"
                  kicker="Fundora Earn"
                  title={tt("Tu dinero financia compras reales.")}
                  body={tt("Deposita fUSD en el pool y gana con la comisión de cada comercio.")}
                  cta={tt("Invertir en el pool")}
                  doodle="plant"
                  onClick={() => nav.go("invertir")}
                />
              ),
            },
            {
              key: "merchants",
              node: (
                <PromoCard
                  bg="#e3f1fd"
                  kicker={tt("Para comercios")}
                  title={tt("Cobra hoy, nosotros cobramos las cuotas.")}
                  body={tt("Un QR o un enlace de cobro, sin riesgo de impago.")}
                  cta={tt("Crear un cobro")}
                  doodle="strolling"
                  onClick={() => nav.go("comercios")}
                />
              ),
            },
          ]}
        />
        <div className="hidden xl:block">
          <ProfileCard nav={nav} />
        </div>
      </div>

      <LiveShipment nav={nav} />

      <FirstSteps nav={nav} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end">
        <Lines nav={nav} />
        <NextPayment nav={nav} />
      </div>

      <QuickActions nav={nav} />

      <Stats nav={nav} />

      <div className="flex flex-col gap-4">
        <CategoryChips nav={nav} />
        <ProductRail nav={nav} />
      </div>

      <RewardsStrip nav={nav} />
      <InsuranceStrip nav={nav} />
      <PayMethodsStrip nav={nav} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Financings nav={nav} />
        <div className="flex flex-col gap-5">
          <RecentActivity nav={nav} />
          <DreamsCard nav={nav} />
        </div>
      </div>

      <StoresStrip nav={nav} />

      <section>
        <SectionTitle title={tt("Explora categorías")} action={tt("Ver todas")} onAction={() => nav.go("explorar")} />
        <CategoryTiles nav={nav} />
      </section>

      <Featured nav={nav} />

      <InviteCard nav={nav} />
    </div>
  );
}

/** The package on the road, if any: a live strip that opens the tracker. */
function LiveShipment({ nav }: { nav: Nav }) {
  const { keyHash } = useFundora();
  const { list, now } = useShipments(keyHash);
  const s = list.find((x) => progressOf(x, now) < 1);
  if (!s) return null;
  return <LiveShipmentCard s={s} now={now} onOpen={() => nav.go("envios", s.id)} />;
}

function Financings({ nav }: { nav: Nav }) {
  const { plans, profile, loading, wallet } = useFundora();
  return (
    <div className="card px-5 pb-2 pt-5">
      <SectionTitle title={tt("Mis financiaciones")} action={tt("Ver todas")} onAction={() => nav.go("financiacion")} />
      <div className="divide-y divide-mist">
        {loading && wallet ? (
          <div className="flex flex-col gap-3 py-4">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : plans.length > 0 ? (
          plans.slice(0, 3).map((p) => <PlanRow key={p.plan.planId} located={p} compact />)
        ) : (
          <Empty
            compact
            doodle="unboxing"
            title={wallet ? tt("Aún no tienes financiaciones") : tt("Tus compras, en cuotas")}
            body={
              wallet
                ? profile
                  ? tt("Elige un producto, paga la inicial y lleva el resto en cuotas sin intereses.")
                  : tt("Abre tu perfil Fundora gratis y empieza en el nivel Semilla.")
                : tt("Conecta tu wallet para ver tus financiaciones y su calendario.")
            }
            action={wallet ? tt("Explorar ofertas") : tt("Conectar wallet")}
            onAction={() => (wallet ? nav.go("explorar") : nav.openWallet())}
          />
        )}
      </div>
    </div>
  );
}

function DreamsCard({ nav }: { nav: Nav }) {
  return (
    <button onClick={() => nav.go("invertir")} className="on-dark group relative min-h-[200px] overflow-hidden rounded-[1.375rem] bg-ink p-6 text-left text-white">
      <img src={asset("img/coin.jpg")} alt="" className="absolute bottom-0 right-0 h-full w-[52%] object-cover transition duration-700 group-hover:scale-105 [mask-image:linear-gradient(90deg,transparent,black_35%)]" />
      <div className="relative max-w-[62%]">
        <h3 className="font-display text-[21px] font-bold leading-tight">{tt("Financia tus sueños")}</h3>
        <p className="mt-2 text-[14.5px] leading-snug text-white/80">{tt("Desde tecnología hasta proyectos, en la blockchain de Cardano.")}</p>
        <span className="btn-neon mt-5 inline-flex h-10 items-center gap-2 px-5 text-[14px]">
          Fundora Earn <ArrowRight size={16} weight="bold" />
        </span>
      </div>
    </button>
  );
}

function InviteCard({ nav }: { nav: Nav }) {
  return (
    <button
      onClick={() => nav.go("club")}
      className="on-dark group relative flex min-h-[132px] items-center overflow-hidden rounded-[1.375rem] bg-[radial-gradient(120%_160%_at_0%_100%,#173a2c_0%,#0e1311_55%)] px-6 py-5 text-left text-white md:px-8"
    >
      <div className="relative z-10 max-w-[64%]">
        <p className="font-display text-[20px] font-bold leading-tight md:text-[24px]">{tt("Paga a tiempo y sube de nivel")}</p>
        <p className="mt-1 inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-white/85">{tt("Más línea, más cuotas y menos inicial")}{" "}<ArrowRight size={16} weight="bold" className="transition group-hover:translate-x-0.5" />
        </p>
      </div>
      <IconGift duo size={64} className="absolute right-[24%] top-1/2 hidden -translate-y-1/2 rotate-[-10deg] text-white md:block" />
      <IconStar duo size={84} className="duo-sun absolute -right-1 top-1/2 -translate-y-1/2 rotate-12 text-white md:right-8" />
    </button>
  );
}

function Stats({ nav }: { nav: Nav }) {
  const { wallet, profile, plans } = useFundora();
  const p = profile?.profile;
  const pending = plans.reduce((n, { plan }) => n + plan.remaining, 0n);
  const available = p ? lineLimit("main", p.level) - p.usedMain : lineLimit("main", 1);
  const cards: { icon: AppIcon; tone: string; label: string; value: string; link: string; go: Parameters<Nav["go"]>[0] }[] = [
    { icon: ShoppingBag, tone: "bg-mint", label: tt("Acuerdos activos"), value: wallet ? String(p?.activePlans ?? 0n) : "—", link: tt("Ver detalles"), go: "financiacion" },
    { icon: IconCalendar, tone: "bg-sky-soft", label: tt("Cuotas pendientes"), value: wallet ? usd(pending) : "—", link: tt("Ver calendario"), go: "cuotas" },
    { icon: IconChart, tone: "bg-lav-soft", label: tt("Límite disponible"), value: usd(available, 0), link: tt("Solicitar más"), go: "club" },
    {
      icon: ShieldCheck,
      tone: "bg-[#fff3d6]",
      label: tt("Historial verificado"),
      value: !p ? "—" : p.latePayments === 0n ? "100%" : `${p.latePayments} atraso${p.latePayments === 1n ? "" : "s"}`,
      link: tt("Ver actividad"),
      go: "actividad",
    },
  ];
  return (
    <div className="hidden grid-cols-2 gap-4 md:grid xl:grid-cols-4">
      {cards.map(({ icon: Icon, tone, label, value, link, go }) => (
        <button key={label} onClick={() => nav.go(go)} className="card card-hover group flex items-center gap-4 p-4 text-left">
          <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${tone}`}>
            <Icon duo size={30} />
          </span>
          <span className="min-w-0">
            <span className="block text-[14px] text-slate">{label}</span>
            <span className="tabular block font-display text-[24px] font-bold leading-tight">{value}</span>
            <span className="link text-[12.5px]">{link}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

const KIND_ICON: Record<Activity["kind"], { icon: AppIcon; cls: string }> = {
  payment: { icon: IconCoins, cls: "bg-mint" },
  purchase: { icon: IconPackage, cls: "bg-sky-soft" },
  profile: { icon: IconStar, cls: "bg-lav-soft" },
  deposit: { icon: IconHandCoins, cls: "bg-mint" },
  withdraw: { icon: IconHandCoins, cls: "bg-[#fff3d6]" },
  faucet: { icon: IconStore, cls: "bg-lav-soft" },
};

export function ActivityItem({ a }: { a: Activity }) {
  const { icon: Icon, cls } = KIND_ICON[a.kind];
  return (
    <div className="flex items-center gap-3.5 py-3">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${cls}`}>
        <Icon duo size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-semibold">{a.title}</p>
        <p className="text-[12.5px] text-slate">
          {ago(a.at)}
          {a.detail ? ` · ${a.detail}` : ""}
        </p>
      </div>
      {a.amount && <span className={`tabular text-[15px] font-bold ${a.kind === "payment" ? "text-deal" : ""}`}>{a.amount}</span>}
    </div>
  );
}

function RecentActivity({ nav }: { nav: Nav }) {
  const { activity, wallet } = useFundora();
  return (
    <div className="card px-5 pb-3 pt-5">
      <SectionTitle title={tt("Actividad reciente")} action={tt("Ver todas")} onAction={() => nav.go("actividad")} className="mb-1" />
      <div className="divide-y divide-mist">
        {activity.slice(0, 3).map((a) => (
          <ActivityItem key={a.txHash} a={a} />
        ))}
        {activity.length === 0 && <p className="py-4 text-[14px] text-slate">{wallet ? tt("Tus transacciones aparecerán aquí.") : tt("Conecta tu wallet para ver tu actividad.")}</p>}
      </div>
    </div>
  );
}
