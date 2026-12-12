import { type ReactNode, useState } from "react";

import type { Nav } from "../App";
import { LevelBadge, MerchantLogo } from "../components/Art";
import { ArrowRight, Check, Copy, ExternalLink, IconCoins, IconFire, IconGift, IconPercent, IconShare, IconUsers, Zap } from "../components/icons";
import { PayMark } from "../components/PayMarks";
import { DemoButton, Empty, PageHeader, Panel, SectionTitle, TxButton } from "../components/ui";
import { intlLocale, tt } from "../i18n";
import { MERCHANT_NAMES } from "../lib/catalog";
import { explorerTx } from "../lib/chain";
import { MERCHANT_FEES } from "../lib/demo";
import { dateTime, shortHash } from "../lib/format";
import {
  BOOSTS,
  bpsLabel,
  CARDANO_BONUS_BPS,
  cardInterest,
  CASHBACK_BPS,
  cashbackRate,
  EARLY_BONUS_BPS,
  kindLabel,
  MAX_CASHBACK_BPS,
  MIN_REDEEM_USD,
  minDownPct,
  nextStreakStep,
  projectPurchase,
  purchaseEconomics,
  REFERRAL_USD,
  referralCode,
  STREAK_STEPS,
} from "../lib/rewards";
import { useFundora } from "../lib/store";
import { useRewards } from "../lib/useRewards";
import { installments, LEVELS } from "fundora-off-chain";

const $ = (v: number, d = 2) => `$${v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const CARD_APR = 0.24;

export function RewardsPage({ nav }: { nav: Nav }) {
  const { wallet, demo, profile } = useFundora();
  const r = useRewards();
  const level = profile?.profile.level ?? 1;
  const connected = Boolean(wallet || demo);
  const rate = cashbackRate({ level, streak: r.streak });
  const next = nextStreakStep(r.streak);

  return (
    <>
      <PageHeader doodle="dancing" title={tt("Recompensas")} subtitle={tt("Cashback por pagar a tiempo, bonos por usar Cardano y beneficios por invitar. Lo financia la comisión del comercio, no tú.")} />
      <Panel>
        {/* balance */}
        <section className="card-dark on-dark relative overflow-hidden px-5 py-6 md:px-10 md:py-9">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-neon/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-10 h-60 w-60 rounded-full bg-[#4f8cff]/20 blur-3xl" />
          <div className="relative z-10 grid gap-7 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-bold uppercase tracking-wider text-neon">
                <IconGift size={15} /> {tt("Fundora Rewards")}
              </span>
              <p className="mt-4 text-[14px] font-semibold text-white/65">{tt("Tu cashback disponible")}</p>
              <p className="tabular font-display text-[46px] font-bold leading-none tracking-tight md:text-[60px]">{$(connected ? r.balance : 0)}</p>
              <p className="mt-2 text-[14px] text-white/70">
                {tt("Ganado en total: {0}", $(connected ? r.lifetime : 0))} · {tt("Tu tasa hoy: {0}", bpsLabel(rate.totalBps))}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {connected ? (
                  <TxButton
                    label={
                      <>
                        <IconCoins size={18} /> {tt("Canjear a fUSD")}
                      </>
                    }
                    busyKey="redeem"
                    disabled={r.balance < MIN_REDEEM_USD}
                    onClick={() => void r.redeem()}
                    className="btn-neon h-12 px-6 text-[15px] disabled:opacity-50"
                  />
                ) : (
                  <button onClick={nav.openWallet} className="btn-neon inline-flex h-12 items-center gap-2 px-6 text-[15px]">
                    {tt("Conectar wallet")} <ArrowRight size={17} />
                  </button>
                )}
                {!connected && <DemoButton className="text-[14px] font-semibold text-white underline-offset-4 hover:underline" />}
                {connected && r.balance < MIN_REDEEM_USD && <span className="text-[13px] text-white/60">{tt("Canjeas desde {0}.", $(MIN_REDEEM_USD))}</span>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
                <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white/60">
                  <IconFire size={16} className="text-[#ff9f43]" /> {tt("Racha")}
                </p>
                <p className="tabular mt-1 font-display text-[30px] font-bold leading-none">{connected ? r.streak : 0}</p>
                <p className="mt-1.5 text-[12.5px] leading-snug text-white/65">
                  {next ? tt("{0} pagos a tiempo más para x{1}", next.left, next.multiplier) : tt("Multiplicador máximo")}
                </p>
              </div>
              <div className="rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
                <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white/60">
                  <Zap size={16} className="text-neon" /> {tt("Multiplicador")}
                </p>
                <p className="tabular mt-1 font-display text-[30px] font-bold leading-none">x{rate.multiplier}</p>
                <p className="mt-1.5 text-[12.5px] leading-snug text-white/65">{tt("Mejor racha: {0}", connected ? r.best : 0)}</p>
              </div>
              <div className="col-span-2 flex items-center gap-3 rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
                <LevelBadge level={level} size={40} />
                <div className="min-w-0">
                  <p className="text-[14px] font-bold">{tt("Nivel {0} · {1}", level, LEVELS[level - 1]!.name)}</p>
                  <p className="text-[12.5px] text-white/65">{tt("{0} de cashback en cada cuota a tiempo", bpsLabel(CASHBACK_BPS[level - 1]!))}</p>
                </div>
                <button onClick={() => nav.go("club")} className="ml-auto shrink-0 text-[13px] font-semibold text-neon hover:underline">
                  {tt("Subir de nivel")}
                </button>
              </div>
            </div>
          </div>
        </section>

        <Ways />

        <Boosts nav={nav} />

        <Calculator level={level} streak={connected ? r.streak : 0} />

        <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <Referral owner={r.owner} />
          <History entries={connected ? r.entries : []} demo={demo} />
        </div>

        <p className="mt-6 text-[12.5px] leading-relaxed text-slate">
          {tt("Cómo funciona en esta versión: el cashback se calcula con las reglas de arriba y se registra en este navegador; al canjearlo, una transacción real en preprod acuña fUSD de prueba en tu wallet (en modo demo, simulada). En mainnet lo paga una tesorería de recompensas que se financia con la comisión de los comercios.")}
        </p>
      </Panel>
    </>
  );
}

function Ways() {
  const items = [
    { icon: IconPercent, title: tt("Paga a tiempo"), value: `${bpsLabel(CASHBACK_BPS[0]!)}–${bpsLabel(CASHBACK_BPS[5]!)}`, body: tt("De cada cuota que pagas antes del vencimiento o en los días de gracia, según tu nivel.") },
    { icon: Zap, title: tt("Adelanta tu cuota"), value: `+${bpsLabel(EARLY_BONUS_BPS)}`, body: tt("Si pagas 3 días o más antes de la fecha.") },
    { icon: IconFire, title: tt("Racha de pagos"), value: STREAK_STEPS.map((s) => `x${s.multiplier}`).reverse().join(" · "), body: tt("Con 3, 6 y 12 cuotas seguidas a tiempo. Un pago tarde la reinicia.") },
    { icon: IconGift, title: tt("Comercios Boost"), value: tt("hasta +{0}", bpsLabel(Math.max(...Object.values(BOOSTS).map((b) => b.bps)))), body: tt("Comercios aliados pagan cashback extra por tiempo limitado.") },
    { icon: IconCoins, title: tt("Paga con Cardano"), value: `+${bpsLabel(CARDANO_BONUS_BPS)}`, body: tt("De la inicial, si la pagas con ADA, USDM o DJED.") },
    { icon: IconUsers, title: tt("Invita amigos"), value: `$${REFERRAL_USD} + $${REFERRAL_USD}`, body: tt("Para ti y para tu amigo cuando pague su primera cuota a tiempo.") },
  ];
  return (
    <div className="mt-7">
      <SectionTitle title={tt("Cómo ganas")} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ icon: Icon, title, value, body }) => (
          <div key={title} className="card flex gap-4 p-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-mint">
              <Icon size={26} duo />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-bold">{title}</p>
              <p className="tabular font-display text-[20px] font-bold leading-tight text-deal">{value}</p>
              <p className="mt-1 text-[13px] leading-snug text-slate">{body}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-mist bg-white">
        <table className="w-full min-w-[560px] text-[13.5px]">
          <thead>
            <tr className="text-left text-[12px] font-semibold uppercase tracking-wider text-slate">
              <th className="px-4 py-3">{tt("Nivel")}</th>
              {LEVELS.map((l) => (
                <th key={l.level} className="px-3 py-3">
                  <span className="inline-flex items-center gap-1.5 normal-case tracking-normal text-ink">
                    <LevelBadge level={l.level} size={22} /> {l.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-mist">
              <td className="px-4 py-3 text-slate">{tt("Cashback por cuota")}</td>
              {CASHBACK_BPS.map((b, i) => (
                <td key={i} className="tabular px-3 py-3 font-bold">
                  {bpsLabel(b)}
                </td>
              ))}
            </tr>
            <tr className="border-t border-mist">
              <td className="px-4 py-3 text-slate">{tt("Con racha x2 y adelanto")}</td>
              {CASHBACK_BPS.map((b, i) => (
                <td key={i} className="tabular px-3 py-3 font-semibold text-deal">
                  {bpsLabel(Math.min((b + EARLY_BONUS_BPS) * 2, MAX_CASHBACK_BPS))}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Boosts({ nav }: { nav: Nav }) {
  return (
    <div className="mt-7">
      <SectionTitle title={tt("Comercios Boost esta semana")} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {Object.entries(BOOSTS).map(([id, b]) => (
          <button key={id} onClick={() => nav.go("explorar", MERCHANT_NAMES[id])} className="card flex items-center gap-4 p-4 text-left transition hover:-translate-y-0.5">
            <MerchantLogo id={id} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-bold">{MERCHANT_NAMES[id]}</p>
              <p className="text-[12.5px] text-slate">{tt("Hasta el {0}", new Date(`${b.until}T12:00:00`).toLocaleDateString(intlLocale, { day: "numeric", month: "short" }))}</p>
            </div>
            <span className="rounded-full bg-neon px-3 py-1 text-[13px] font-extrabold text-ink">+{bpsLabel(b.bps)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const STREAKS = [0, 3, 6, 12];

function Calculator({ level: myLevel, streak: myStreak }: { level: number; streak: number }) {
  const [price, setPrice] = useState(600);
  const [level, setLevel] = useState(myLevel);
  const [downPct, setDownPct] = useState(minDownPct(myLevel));
  const [merchant, setMerchant] = useState("techstore");
  const [early, setEarly] = useState(true);
  const [cardano, setCardano] = useState(false);
  const [streak, setStreak] = useState(STREAKS.filter((s) => s <= myStreak).pop() ?? 0);

  const min = minDownPct(level);
  const down = Math.max(downPct, min);
  const count = installments(level);
  const p = projectPurchase({ price, downPct: down, count, level, merchantId: merchant, early, streak, cardanoDown: cardano });
  const months = (count * 14) / 30.4;
  const interest = cardInterest(p.financed, months, CARD_APR);
  const fee = MERCHANT_FEES[merchant] ?? 400;
  const eco = purchaseEconomics(price, fee, p.total);
  const total = eco.merchantFee || 1;

  const pickLevel = (l: number) => {
    setLevel(l);
    setDownPct((d) => Math.max(d, minDownPct(l)));
  };

  return (
    <div className="card mt-7 p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-[22px] font-bold tracking-tight md:text-[24px]">{tt("Calculadora de cashback")}</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-[12px] font-bold text-deal">
          <span className="h-2 w-2 animate-pulse rounded-full bg-deal" /> {tt("En tiempo real")}
        </span>
      </div>
      <div className="mt-5 grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="space-y-5">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="cb-price" className="text-[13px] font-semibold text-slate">
                {tt("Precio de la compra")}
              </label>
              <span className="tabular font-display text-[24px] font-bold">{$(price, 0)}</span>
            </div>
            <input id="cb-price" type="range" min={50} max={5000} step={10} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="range mt-2 w-full" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-slate">{tt("Nivel")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <button key={l.level} aria-pressed={level === l.level} onClick={() => pickLevel(l.level)} className="chip inline-flex h-10 items-center gap-1.5 pl-1.5 pr-3 text-[13px]">
                  <LevelBadge level={l.level} size={26} /> {l.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="cb-down" className="text-[13px] font-semibold text-slate">
                {tt("Inicial")}
              </label>
              <span className="tabular text-[15px] font-bold">
                {down}% · {$(p.down)}
              </span>
            </div>
            <input id="cb-down" type="range" min={min} max={90} step={5} value={down} onChange={(e) => setDownPct(Number(e.target.value))} className="range mt-2 w-full" />
            <p className="mt-1 text-[12px] text-slate">{tt("Mínimo de tu nivel: {0}%", min)}</p>
          </div>
          <div>
            <p className="text-[13px] font-semibold text-slate">{tt("Comercio")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {["techstore", "casahogar", "saborcriollo", "farmaciasalud", "modaurbana"].map((id) => (
                <button key={id} aria-pressed={merchant === id} onClick={() => setMerchant(id)} className="chip inline-flex h-10 items-center gap-1.5 px-3 text-[13px]">
                  {MERCHANT_NAMES[id]}
                  {BOOSTS[id] && <span className="rounded-full bg-neon px-1.5 text-[11px] font-extrabold text-ink">+{bpsLabel(BOOSTS[id]!.bps)}</span>}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[13px] font-semibold text-slate">{tt("Tu racha al comprar")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {STREAKS.map((s) => (
                <button key={s} aria-pressed={streak === s} onClick={() => setStreak(s)} className="chip inline-flex h-10 items-center gap-1.5 px-3 text-[13px]">
                  <IconFire size={15} /> {s}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Toggle on={early} set={setEarly} label={tt("Pago cada cuota 3 días antes")} />
            <Toggle on={cardano} set={setCardano} label={tt("Inicial con ADA")} icon={<PayMark id="ada" size={20} />} />
          </div>
        </div>

        <div>
          <div className="rounded-3xl bg-ink p-5 text-white md:p-6">
            <p className="text-[13px] font-semibold text-white/60">{tt("Cashback total de la compra")}</p>
            <p className="tabular font-display text-[44px] font-bold leading-none tracking-tight text-neon">{$(p.total)}</p>
            <p className="mt-1.5 text-[13.5px] text-white/70">
              {tt("{0} del precio · {1} cuotas de {2}", `${p.pctOfPrice.toFixed(2)}%`, count, $(p.installment))}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-[13px]">
              <Stat k={tt("Hoy pagas")} v={$(p.down)} />
              <Stat k={tt("Cashback en cuotas")} v={$(p.cashback)} />
              <Stat k={tt("Bono Cardano")} v={$(p.cardanoBonus)} />
              <Stat k={tt("Precio neto")} v={$(p.netCost)} strong />
            </dl>
          </div>

          <div className="mt-3 rounded-2xl bg-fog p-4">
            <p className="text-[13px] font-semibold text-slate">{tt("Frente a una tarjeta de crédito ({0} anual)", `${CARD_APR * 100}%`)}</p>
            <div className="mt-2 flex items-end justify-between gap-3">
              <div>
                <p className="text-[12px] text-slate">{tt("Intereses que no pagas")}</p>
                <p className="tabular font-display text-[22px] font-bold text-deal">{$(interest)}</p>
              </div>
              <div className="text-right">
                <p className="text-[12px] text-slate">{tt("Ahorro total con Fundora")}</p>
                <p className="tabular font-display text-[22px] font-bold">{$(interest + p.total)}</p>
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-mist p-4">
            <p className="text-[13px] font-semibold text-slate">{tt("¿Quién paga tu cashback? La comisión del comercio ({0})", bpsLabel(fee))}</p>
            <div className="mt-3 flex h-4 w-full overflow-hidden rounded-full bg-fog" role="img" aria-label={tt("Reparto de la comisión del comercio")}>
              <span className="bg-[#4f8cff]" style={{ width: `${(eco.pool / total) * 100}%` }} />
              <span className="bg-neon" style={{ width: `${(eco.cashback / total) * 100}%` }} />
              <span className="bg-ink" style={{ width: `${(eco.treasury / total) * 100}%` }} />
            </div>
            <ul className="mt-3 grid grid-cols-1 gap-1.5 text-[13px] sm:grid-cols-3">
              <Legend color="bg-[#4f8cff]" k={tt("Pool de liquidez")} v={$(eco.pool)} />
              <Legend color="bg-neon" k={tt("Tu cashback")} v={$(eco.cashback)} />
              <Legend color="bg-ink" k={tt("Fundora")} v={$(eco.treasury)} />
            </ul>
            <p className="mt-2 text-[12px] leading-snug text-slate">{tt("El comercio recibe {0} hoy y cobra {1} de comisión. Tú no pagas intereses.", $(eco.merchantGets), $(eco.merchantFee))}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Toggle({ on, set, label, icon }: { on: boolean; set: (v: boolean) => void; label: string; icon?: ReactNode }) {
  return (
    <button role="switch" aria-checked={on} aria-pressed={on} onClick={() => set(!on)} className="chip inline-flex h-10 items-center gap-2 px-3 text-[13px]">
      <span className={`grid h-5 w-5 place-items-center rounded-md ${on ? "bg-ink text-white" : "bg-white ring-1 ring-black/15"}`}>{on && <Check size={13} weight="bold" />}</span>
      {icon}
      {label}
    </button>
  );
}

function Stat({ k, v, strong = false }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="rounded-xl bg-white/[0.07] px-3 py-2.5">
      <dt className="text-[12px] text-white/60">{k}</dt>
      <dd className={`tabular text-[16px] ${strong ? "font-extrabold text-white" : "font-bold"}`}>{v}</dd>
    </div>
  );
}

function Legend({ color, k, v }: { color: string; k: string; v: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`} />
      <span className="text-slate">{k}</span>
      <b className="tabular ml-auto sm:ml-0">{v}</b>
    </li>
  );
}

function Referral({ owner }: { owner: string | null }) {
  const [copied, setCopied] = useState(false);
  const code = owner ? referralCode(owner) : "FND-DEMO";
  const link = `${window.location.origin}${window.location.pathname}?ref=${code}`;
  const canShare = typeof navigator.share === "function";
  const share = async () => {
    const text = tt("Compra en cuotas sin intereses con Fundora en Cardano. Usa mi código {0} y ganamos {1} cada uno.", code, `$${REFERRAL_USD}`);
    if (canShare) {
      await navigator.share({ title: "Fundora", text, url: link }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(`${text} ${link}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="card relative overflow-hidden p-5 md:p-6">
      <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-lav-soft" />
      <p className="relative flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-lav-ink">
        <IconUsers size={18} /> {tt("Invita y gana")}
      </p>
      <p className="relative mt-2 font-display text-[22px] font-bold leading-tight tracking-tight">
        {tt("{0} para ti y {0} para tu amigo", `$${REFERRAL_USD}`)}
      </p>
      <p className="relative mt-1.5 text-[13.5px] leading-snug text-slate">{tt("Cuando tu amigo pague su primera cuota a tiempo. Sin límite de invitados.")}</p>
      <div className="relative mt-4 flex items-center gap-2 rounded-2xl bg-fog p-2 pl-4">
        <span className="tabular flex-1 truncate font-mono text-[15px] font-bold tracking-wide">{code}</span>
        <button onClick={() => void share()} className="btn-ink inline-flex h-10 items-center gap-2 px-4 text-[13px]">
          {copied ? <Check size={15} weight="bold" /> : canShare ? <IconShare size={15} /> : <Copy size={15} />}
          {copied ? tt("Copiado") : tt("Compartir")}
        </button>
      </div>
    </div>
  );
}

function History({ entries, demo }: { entries: ReturnType<typeof useRewards>["entries"]; demo: boolean }) {
  return (
    <div className="card p-5 md:p-6">
      <SectionTitle title={tt("Historial de recompensas")} />
      {entries.length === 0 ? (
        <Empty compact doodle="plant" title={tt("Aún no tienes cashback")} body={tt("Paga tu próxima cuota a tiempo y verás aquí tu primer cashback.")} />
      ) : (
        <ul className="divide-y divide-mist">
          {entries.slice(0, 12).map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${e.amount < 0 ? "bg-sky-soft text-sky-ink" : "bg-mint text-deal"}`}>
                {e.kind === "redeem" ? <IconCoins size={20} /> : e.kind === "cardano" ? <PayMark id="ada" size={24} /> : <IconGift size={20} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold">
                  {kindLabel(e.kind)}
                  {e.bps ? <span className="font-medium text-slate"> · {bpsLabel(e.bps)}</span> : null}
                </p>
                <p className="truncate text-[12.5px] text-slate">
                  {e.title} · {dateTime(e.at)}
                </p>
              </div>
              <div className="text-right">
                <p className={`tabular text-[15px] font-extrabold ${e.amount < 0 ? "text-ink" : "text-deal"}`}>
                  {e.amount < 0 ? "−" : "+"}
                  {$(Math.abs(e.amount))}
                </p>
                {e.txHash &&
                  (demo ? (
                    <p className="tabular font-mono text-[11.5px] text-slate">{shortHash(e.txHash, 6, 4)}</p>
                  ) : (
                    <a href={explorerTx(e.txHash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-[11.5px] text-sky-ink hover:underline">
                      {shortHash(e.txHash, 6, 4)} <ExternalLink size={11} />
                    </a>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
