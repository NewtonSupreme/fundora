import { formatUnits, Fundora, parseUnits } from "fundora-off-chain";
import { Clock3, Info, ShieldCheck, Sparkles, Unlock } from "lucide-react";
import { type CSSProperties, useState } from "react";

import type { Nav } from "../App";
import { Emblem } from "../components/Art";
import { ConnectPrompt, Panel, Skeleton, TxButton } from "../components/ui";
import { pct, usd } from "../lib/format";
import { useFundora } from "../lib/store";

// Average plan: half the price financed, paid over 3 installments 14 days
// apart, so a financed dollar is out for ~28 days on average. Loss rate as in
// mature BNPL books (~2.5% of credit outstanding a year).
const FINANCED_SHARE = 0.5;
const DAYS_OUT = 28;
const LOSS_RATE = 0.025;

/** A model estimate of the pool's yearly yield at the current utilization. */
export function estimateApr(utilization: number, avgFeeBps: number) {
  const perTurn = avgFeeBps / 10_000 / FINANCED_SHARE;
  return Math.max(0, utilization * (perTurn * (365 / DAYS_OUT) - LOSS_RATE));
}

const parse = (s: string) => {
  try {
    return parseUnits(s || "0");
  } catch {
    return 0n;
  }
};

export function InvestPage({ nav }: { nav: Nav }) {
  const { pool, merchants, balance, lpUnit } = useFundora();
  const lp = balance[lpUnit] ?? 0n;
  const sharePrice = pool && pool.state.totalShares > 0n ? Number(pool.nav) / Number(pool.state.totalShares) : 1;
  const utilization = pool && pool.nav > 0n ? Number(pool.state.outstanding) / Number(pool.nav) : 0;
  const avgFee = merchants.length ? merchants.reduce((n, m) => n + Number(m.merchant.feeBps), 0) / merchants.length : 400;
  const apr = estimateApr(utilization, avgFee);
  const position = pool ? Fundora.redeemValue(pool, lp) : 0n;
  const share = pool && pool.state.totalShares > 0n ? Number(lp) / Number(pool.state.totalShares) : 0;

  return (
    <>
      {/* Product header, OKX Earn style */}
      <div className="px-4 pb-7 pt-2 md:px-7">
        <div className="relative overflow-hidden rounded-[1.5rem] border border-neon/30 bg-gradient-to-br from-[#0d3326] via-ink-2 to-ink p-6 md:p-8">
          <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-neon/15 blur-3xl" />
          <Emblem icon="money_bag" size={150} className="bob absolute bottom-2 right-8 hidden drop-shadow-[0_20px_30px_rgba(0,0,0,0.5)] md:block" />
          <Emblem icon="coin" size={70} className="bob absolute right-48 top-6 hidden [animation-delay:-1.6s] md:block" />
          <div className="relative flex items-center gap-3">
            <Emblem icon="coin" size={44} />
            <div>
              <p className="text-[13px] font-bold uppercase tracking-wider text-neon">Fundora Earn</p>
              <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-white md:text-[34px]">Pool de crédito fUSD</h1>
            </div>
          </div>
          <div className="relative mt-6 flex flex-wrap gap-x-10 gap-y-4 text-white">
            <Kpi label="APR estimado" value={pool ? pct(apr * 100) : null} accent hint="Modelo: utilización × comisión media del comercio sobre lo financiado × rotación anual, menos pérdidas esperadas. No es una garantía." />
            <Kpi label="Valor total (NAV)" value={pool ? usd(pool.nav, 0) : null} />
            <Kpi label="Valor por fLP" value={pool ? `$${sharePrice.toFixed(4)}` : null} />
            <Kpi label="Utilización" value={pool ? pct(utilization * 100) : null} />
          </div>
          <div className="relative mt-5 flex flex-wrap gap-2 text-[12.5px] font-semibold text-white/85">
            <Tag icon={<Unlock size={13} />}>Sin bloqueo: retira cuando quieras</Tag>
            <Tag icon={<Sparkles size={13} />}>Rendimiento de comercio real</Tag>
            <Tag icon={<ShieldCheck size={13} />}>Reglas en un contrato Aiken</Tag>
          </div>
        </div>
      </div>

      <Panel>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <PoolComposition />
            <Simulator apr={apr} />
            <div className="card-dark p-6">
              <p className="text-lg font-extrabold">De dónde sale el rendimiento</p>
              <ol className="mt-4 grid grid-cols-1 gap-4 text-sm text-white/80 md:grid-cols-3">
                {[
                  ["shopping_bags", "Una compra", "Un cliente compra $150 con 50% de inicial. El pool adelanta al comercio los $75 menos su comisión de 4%: $69."],
                  ["tear_off_calendar", "Las cuotas", "El cliente paga $75 en 3 cuotas. El pool recupera $75 en ~6 semanas: +$6 (8.7%) sobre lo adelantado."],
                  ["chart_increasing", "Tu fLP sube", "Cada venta y cada recargo por mora (5%) suben el valor del pool. Tu fLP vale una parte fija del pool."],
                ].map(([icon, t, b], k) => (
                  <li key={t} className="rounded-xl bg-white/5 p-4">
                    <div className="flex items-center gap-2">
                      <Emblem icon={icon!} size={34} />
                      <b className="text-white">
                        {k + 1}. {t}
                      </b>
                    </div>
                    <p className="mt-2">{b}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-4 lg:self-start">
            <TradeCard nav={nav} />
            <div className="card p-5">
              <p className="text-[15px] font-extrabold">Tu posición</p>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <Mini label="fLP" value={formatUnits(lp)} />
                <Mini label="Valor" value={usd(position)} />
                <Mini label="Del pool" value={pct(share * 100)} />
              </div>
            </div>
          </div>
        </div>
      </Panel>
    </>
  );
}

function Kpi({ label, value, accent, hint }: { label: string; value: string | null; accent?: boolean; hint?: string }) {
  return (
    <div>
      <p className="flex items-center gap-1 text-[13px] text-white/60">
        {label}
        {hint && (
          <span title={hint} className="cursor-help">
            <Info size={13} />
          </span>
        )}
      </p>
      {value ? (
        <p className={`tabular text-[28px] font-extrabold leading-tight md:text-[32px] ${accent ? "text-neon" : ""}`}>{value}</p>
      ) : (
        <Skeleton className="mt-1 h-8 w-28 bg-white/10" />
      )}
    </div>
  );
}

function Tag({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1">
      {icon}
      {children}
    </span>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper p-3">
      <p className="text-[12px] text-slate">{label}</p>
      <p className="tabular truncate text-[15px] font-extrabold">{value}</p>
    </div>
  );
}

/** Where the pool's money is: ready to lend, or out financing purchases. */
function PoolComposition() {
  const { pool } = useFundora();
  const liq = pool ? Number(pool.liquidity) : 0;
  const out = pool ? Number(pool.state.outstanding) : 0;
  const total = liq + out || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  const outLen = (out / total) * c;
  return (
    <div className="card grid grid-cols-1 items-center gap-6 p-6 sm:grid-cols-[auto_minmax(0,1fr)]">
      <div className="relative mx-auto h-[150px] w-[150px]">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle cx="70" cy="70" r={r} fill="none" stroke="#e6ecea" strokeWidth="18" />
          <circle cx="70" cy="70" r={r} fill="none" stroke="url(#liq)" strokeWidth="18" strokeDasharray={`${c - outLen} ${c}`} strokeDashoffset={-outLen} strokeLinecap="butt" />
          <circle cx="70" cy="70" r={r} fill="none" stroke="#06110d" strokeWidth="18" strokeDasharray={`${outLen} ${c}`} className="transition-all duration-700" />
          <defs>
            <linearGradient id="liq" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#2af29a" />
              <stop offset="1" stopColor="#14c477" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <p className="text-[11px] text-slate">Utilización</p>
          <p className="tabular text-xl font-extrabold">{pool ? pct((out / total) * 100) : "—"}</p>
        </div>
      </div>
      <div>
        <p className="text-[17px] font-extrabold">Composición del pool</p>
        <p className="mt-1 text-sm text-slate">Todo es visible on-chain: el UTxO del pool guarda la liquidez y su datum lleva el crédito pendiente.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-mist p-3">
            <p className="flex items-center gap-2 text-[12.5px] text-slate">
              <span className="h-2.5 w-2.5 rounded-full bg-neon" /> Liquidez lista
            </p>
            {pool ? <p className="tabular text-lg font-extrabold">{usd(pool.liquidity, 0)}</p> : <Skeleton className="mt-1 h-6 w-24" />}
          </div>
          <div className="rounded-xl border border-mist p-3">
            <p className="flex items-center gap-2 text-[12.5px] text-slate">
              <span className="h-2.5 w-2.5 rounded-full bg-ink" /> Crédito en la calle
            </p>
            {pool ? <p className="tabular text-lg font-extrabold">{usd(pool.state.outstanding, 0)}</p> : <Skeleton className="mt-1 h-6 w-24" />}
          </div>
        </div>
      </div>
    </div>
  );
}

function Simulator({ apr }: { apr: number }) {
  const [amount, setAmount] = useState(1000);
  const [months, setMonths] = useState(6);
  const rate = apr > 0 ? apr : 0.12;
  const earned = amount * rate * (months / 12);
  const bars = [3, 6, 12].map((m) => ({ m, v: amount * rate * (m / 12) }));
  const max = Math.max(...bars.map((b) => b.v), 1);
  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[17px] font-extrabold">Simula tu rendimiento</p>
        <p className="text-[12px] text-slate">APR {apr > 0 ? "estimado" : "de referencia"} {pct(rate * 100)}</p>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_200px]">
        <div>
          <p className="text-sm text-slate">Si depositas</p>
          <p className="tabular text-[30px] font-extrabold">${amount.toLocaleString("en-US")}</p>
          <input type="range" min={100} max={20000} step={100} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="range mt-2 w-full" style={{ "--fill": `${((amount - 100) / 19900) * 100}%` } as CSSProperties} aria-label="Monto a depositar" />
          <div className="mt-4 flex gap-2">
            {[3, 6, 12].map((m) => (
              <button key={m} onClick={() => setMonths(m)} className={`flex-1 rounded-xl border py-2 text-sm font-bold transition ${months === m ? "border-ink bg-ink text-neon" : "border-mist hover:border-ink"}`}>
                {m} meses
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate">
            Ganarías aprox. <b className="tabular text-[20px] text-moss">+${earned.toFixed(2)}</b> en {months} meses
          </p>
        </div>
        <div className="flex h-[150px] items-end gap-3">
          {bars.map((b) => (
            <div key={b.m} className="flex flex-1 flex-col items-center gap-1">
              <span className="tabular text-[11px] font-bold">+${b.v.toFixed(0)}</span>
              <div className={`w-full rounded-t-lg transition-all duration-500 ${b.m === months ? "bg-gradient-to-t from-neon-2 to-neon" : "bg-mist"}`} style={{ height: `${(b.v / max) * 110}px` }} />
              <span className="text-[11px] text-slate">{b.m}m</span>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 flex items-start gap-1.5 text-[11.5px] text-slate">
        <Clock3 size={13} className="mt-0.5 shrink-0" /> Estimación, no garantía: depende de cuánto se use el pool y de la mora real.
      </p>
    </div>
  );
}

/** Deposit / withdraw in one card, with quick percentages. */
function TradeCard({ nav }: { nav: Nav }) {
  const { pool, wallet, balance, stableUnit, lpUnit, run, config } = useFundora();
  const [tab, setTab] = useState<"dep" | "wd">("dep");
  const [value, setValue] = useState("");
  const lp = balance[lpUnit] ?? 0n;
  const fusd = balance[stableUnit] ?? 0n;
  const amount = parse(value);
  const max = tab === "dep" ? fusd : lp;
  const shares = pool && tab === "dep" ? Fundora.sharesFor(pool, amount) : 0n;
  const out = pool && tab === "wd" ? Fundora.redeemValue(pool, amount) : 0n;
  const switchTo = (t: "dep" | "wd") => {
    setTab(t);
    setValue("");
  };
  const setPct = (p: number) => setValue(formatUnits((max * BigInt(p)) / 100n, 6).replace(/,/g, ""));
  const invalid = amount <= 0n || amount > max || (tab === "dep" && !!config?.paused);

  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-2 border-b border-mist text-[15px] font-bold">
        {(["dep", "wd"] as const).map((t) => (
          <button key={t} onClick={() => switchTo(t)} className={`relative py-3.5 transition ${tab === t ? "text-ink" : "text-slate hover:text-ink"}`}>
            {t === "dep" ? "Depositar" : "Retirar"}
            {tab === t && <span className="absolute inset-x-6 bottom-0 h-[3px] rounded-full bg-neon" />}
          </button>
        ))}
      </div>
      <div className="p-5">
        {!wallet ? (
          <ConnectPrompt onConnect={nav.openWallet} body="Conecta una wallet en preprod (o abre el modo demo) para depositar fUSD y recibir fLP." />
        ) : (
          <>
            <div className="flex items-center justify-between text-[13px] text-slate">
              <span>{tab === "dep" ? "Monto" : "fLP a quemar"}</span>
              <span>
                Disponible: <b className="tabular text-ink">{formatUnits(max)}</b> {tab === "dep" ? "fUSD" : "fLP"}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-2 rounded-2xl border-2 border-mist px-4 py-3 focus-within:border-neon">
              <input value={value} onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder="0.00" aria-label="Monto" className="tabular min-w-0 flex-1 bg-transparent text-[26px] font-extrabold outline-none" />
              <span className="flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-sm font-bold">
                <Emblem icon={tab === "dep" ? "coin" : "chart_increasing"} size={20} />
                {tab === "dep" ? "fUSD" : "fLP"}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {[25, 50, 75, 100].map((p) => (
                <button key={p} onClick={() => setPct(p)} className="rounded-lg bg-paper py-1.5 text-[12.5px] font-bold text-slate transition hover:bg-mist hover:text-ink">
                  {p === 100 ? "MÁX" : `${p}%`}
                </button>
              ))}
            </div>
            <dl className="mt-4 space-y-2 rounded-xl bg-paper p-3.5 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-slate">Recibes</dt>
                <dd className="tabular font-extrabold">{tab === "dep" ? `${formatUnits(shares)} fLP` : usd(out)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate">Precio del fLP</dt>
                <dd className="tabular font-semibold">{pool && pool.state.totalShares > 0n ? `$${(Number(pool.nav) / Number(pool.state.totalShares)).toFixed(4)}` : "$1.0000"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate">Comisión de Fundora</dt>
                <dd className="font-semibold text-moss">$0.00</dd>
              </div>
            </dl>
            <TxButton
              label={tab === "dep" ? "Depositar" : "Retirar"}
              busyKey={tab === "dep" ? "deposit" : "withdraw"}
              disabled={invalid}
              className="btn-neon mt-4 w-full py-3.5 text-[15.5px]"
              onClick={() =>
                void (tab === "dep"
                  ? run("deposit", async (c) => (await c.deposit(amount)).built, { kind: "deposit", title: "Depósito en el pool", amount: usd(amount), success: "Depósito enviado" })
                  : run("withdraw", async (c) => (await c.withdraw(amount)).built, { kind: "withdraw", title: "Retiro del pool", amount: usd(out), success: "Retiro enviado" })
                ).then((h) => h && setValue(""))
              }
            />
            <p className="mt-2.5 text-center text-[11.5px] text-slate">
              {tab === "dep" ? (config?.paused ? "Los depósitos están en pausa." : "Recibes fLP al instante. Sin plazo mínimo.") : "Los retiros nunca se pausan; se pagan con la liquidez del pool."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
