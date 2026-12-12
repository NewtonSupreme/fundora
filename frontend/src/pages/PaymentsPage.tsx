import { useState } from "react";

import type { Nav } from "../App";
import { ArrowRight, Check, ExternalLink, FileText, IconCube, IconExchange, RotateCcw, Store, TrendingDown, TrendingUp } from "../components/icons";
import { PayMark } from "../components/PayMarks";
import { RateBadge } from "../components/PaymentPicker";
import { PageHeader, Panel, SectionTitle } from "../components/ui";
import { explorerTx, NETWORK_LABEL } from "../lib/chain";
import { dateTime, shortHash } from "../lib/format";
import { convert, type MethodId, METHODS, money, NETWORK_FEE_ADA, payQuote } from "../lib/payments";
import { useRates } from "../lib/rates";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

const num = (v: number, d = 2) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export function PaymentsPage({ nav }: { nav: Nav }) {
  const { rates, refresh, loading } = useRates();
  const { demo } = useFundora();
  const updated = dateTime(rates.updatedAt);
  const change = rates.adaChange24h;

  return (
    <>
      <PageHeader doodle="selfie" title={tt("Pagos y tasas")} subtitle={tt("Paga como prefieras: con cripto en Cardano, bolívares, tarjeta o efectivo. El contrato siempre cobra en fUSD, una stablecoin de 1 dólar.")} />
      <Panel>
        <section className="card-dark on-dark relative overflow-hidden px-5 py-6 md:px-10 md:py-9">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-neon/20 blur-3xl" />
          <div className="relative z-10 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-bold uppercase tracking-wider text-neon">
                <IconExchange size={15} />{" "}{tt("Métodos de pago")}</span>
              <h2 className="mt-3 font-display text-[28px] font-bold leading-[1.08] tracking-tight md:text-[40px]">{tt("Pagas en lo que tienes.")}{" "}<span className="text-neon">{tt("El contrato cobra en dólares.")}</span>
              </h2>
              <p className="mt-3 hidden text-[15px] leading-relaxed text-white/75 sm:block">{tt("Un swap o un aliado on-ramp convierte tu pago a fUSD antes de la transacción, así el comercio recibe un monto estable y tus cuotas no cambian con la tasa.")}</p>
            </div>
            <div className="grid grid-cols-4 gap-2.5 md:gap-3">
              {METHODS.map((m) => (
                <div key={m.id} className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/[0.06] px-2 py-3 ring-1 ring-white/10">
                  <PayMark id={m.id} size={40} />
                  <span className="text-[11.5px] font-semibold text-white/80">{m.name}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="mt-7 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-[22px] font-bold tracking-tight md:text-[24px]">{tt("Tasas del día")}</h2>
          <div className="flex items-center gap-2">
            <RateBadge live={rates.source === "live"} />
            <button onClick={refresh} disabled={loading} className="btn-ghost inline-flex h-9 items-center gap-1.5 px-3.5 text-[13px]">
              <RotateCcw size={14} className={loading ? "animate-spin" : ""} />{" "}{tt("Actualizar")}</button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <RateCard mark="pagomovil" label={tt("Dólar oficial BCV")} value={`Bs ${num(rates.vesPerUsd)}`} note={tt("Por 1 USD · {0}", updated)} />
          <RateCard
            mark="ada"
            label="ADA / USD"
            value={`$${num(rates.usdPerAda, 4)}`}
            note={tt("1 USD = ₳ {0}", num(1 / rates.usdPerAda))}
            trend={change}
          />
          <RateCard mark="fusd" label="fUSD / USD" value="$1.0000" note={tt("Stablecoin de prueba del protocolo, 1:1 con el dólar")} />
        </div>
        <p className="mt-2 text-[12.5px] text-slate">{tt("Fuentes: tasa oficial del BCV vía ve.dolarapi.com y precio de ADA vía CoinGecko.")}{" "}{rates.source === "reference" && tt("Sin conexión: se muestran las últimas tasas conocidas.")}{" "}{tt("Son referenciales y solo se usan para cotizar; el contrato no depende de ellas.")}</p>

        <Converter />

        <MethodTable demo={demo} />

        <Flow />

        <OnChain nav={nav} />
      </Panel>
    </>
  );
}

function RateCard({ mark, label, value, note, trend }: { mark: MethodId; label: string; value: string; note: string; trend?: number | null }) {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-3">
        <PayMark id={mark} size={38} />
        <p className="text-[14px] font-semibold text-slate">{label}</p>
        {trend != null && (
          <span className={`ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-bold ${trend >= 0 ? "bg-mint text-deal" : "bg-[#ffe9e6] text-[#b42318]"}`}>
            {trend >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {trend >= 0 ? "+" : ""}
            {trend.toFixed(2)}% 24 h
          </span>
        )}
      </div>
      <p className="tabular mt-3 font-display text-[30px] font-bold leading-none tracking-tight">{value}</p>
      <p className="mt-2 text-[13px] text-slate">{note}</p>
    </div>
  );
}

const UNITS = [
  { id: "USD", label: tt("Dólares"), mark: "cash" },
  { id: "VES", label: tt("Bolívares"), mark: "pagomovil" },
  { id: "ADA", label: "ADA", mark: "ada" },
] as const;

function Converter() {
  const { rates } = useRates();
  const [unit, setUnit] = useState<"USD" | "VES" | "ADA">("USD");
  const [text, setText] = useState("100");
  const amount = Math.max(0, Number(text.replace(/,/g, "")) || 0);
  const out = convert(amount, unit, rates);
  return (
    <div className="card mt-7 p-5 md:p-6">
      <SectionTitle title={tt("Convertidor")} />
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:items-center">
        <div>
          <label htmlFor="conv-amount" className="text-[13px] font-semibold text-slate">{tt("Monto")}</label>
          <div className="mt-1.5 flex gap-2">
            <input id="conv-amount" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} className="field tabular h-12 min-w-0 flex-1 px-4 text-[18px] font-bold" />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label={tt("Moneda")}>
            {UNITS.map((u) => (
              <button key={u.id} role="radio" aria-checked={unit === u.id} aria-pressed={unit === u.id} onClick={() => setUnit(u.id)} className="chip inline-flex h-10 items-center gap-2 pl-1.5 pr-3.5 text-[13.5px]">
                <PayMark id={u.mark} size={26} /> {u.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {UNITS.map((u) => (
            <div key={u.id} className={`rounded-2xl p-4 ${u.id === unit ? "bg-ink text-white" : "bg-fog"}`}>
              <p className={`text-[12.5px] font-semibold ${u.id === unit ? "text-white/60" : "text-slate"}`}>{u.label}</p>
              <p className="tabular mt-1 break-all font-display text-[20px] font-bold leading-tight">
                {u.id === "USD" ? money(out.usd, "USD") : u.id === "VES" ? money(out.ves, "VES") : money(out.ada, "ADA")}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MethodTable({ demo }: { demo: boolean }) {
  const { rates } = useRates();
  const [amount, setAmount] = useState(100);
  return (
    <div className="card mt-5 p-5 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle title={tt("¿Cuánto pagas con cada método?")} className="mb-0" />
        <div className="flex flex-wrap gap-2">
          {[25, 100, 500].map((a) => (
            <button key={a} aria-pressed={amount === a} onClick={() => setAmount(a)} className="chip h-9 px-3.5 text-[13px]">{tt("Inicial de ${0}", a)}</button>
          ))}
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-mist text-[12px] uppercase tracking-wider text-slate">
              <th className="py-2 pr-3 font-semibold">{tt("Método")}</th>
              <th className="py-2 pr-3 font-semibold">{tt("Pagas")}</th>
              <th className="py-2 pr-3 font-semibold">{tt("Comisión")}</th>
              <th className="py-2 pr-3 font-semibold">{tt("Ruta")}</th>
              <th className="py-2 pr-3 font-semibold">{tt("Tiempo")}</th>
              <th className="py-2 font-semibold">{tt("Estado")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mist">
            {METHODS.map((m) => {
              const q = payQuote(m.id, amount, rates);
              return (
                <tr key={m.id}>
                  <td className="py-3 pr-3">
                    <span className="flex items-center gap-2.5 font-bold">
                      <PayMark id={m.id} size={30} /> {m.name}
                    </span>
                  </td>
                  <td className="tabular py-3 pr-3 font-bold">{money(q.pay, q.currency)}</td>
                  <td className="tabular py-3 pr-3">{q.feeUsd > 0 ? `${money(q.feeUsd, "USD")} (${(m.feeBps / 100).toFixed(m.feeBps % 100 ? 1 : 0)}%${m.fixedUsd ? ` + $${m.fixedUsd.toFixed(2)}` : ""})` : tt("Sin comisión")}</td>
                  <td className="max-w-[260px] py-3 pr-3 text-[12.5px] leading-snug text-slate">{m.route}</td>
                  <td className="py-3 pr-3 text-slate">{m.eta}</td>
                  <td className="py-3">
                    {m.live ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-[12px] font-bold text-deal">
                        <Check size={12} weight="bold" />{" "}{tt("En {0}", NETWORK_LABEL)}</span>
                    ) : (
                      <span className="rounded-full bg-fog px-2.5 py-1 text-[12px] font-semibold text-slate">{demo ? tt("Simulado") : "Mainnet"}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12.5px] leading-relaxed text-slate">{tt("Las comisiones de swap y de procesador las cobra el tercero que convierte el pago, no Fundora. Más la comisión de la red Cardano, unos ₳ {0} por transacción. Comprar en cuotas nunca cobra intereses.", NETWORK_FEE_ADA.toFixed(2))}</p>
    </div>
  );
}

function Flow() {
  const lanes: { marks: MethodId[]; title: string; via: string }[] = [
    { marks: ["fusd"], title: tt("fUSD en tu wallet"), via: tt("Directo") },
    { marks: ["ada", "usdm", "djed"], title: tt("ADA y stablecoins"), via: tt("Swap en un DEX") },
    { marks: ["pagomovil", "card", "cash"], title: tt("Bolívares, tarjeta, efectivo"), via: tt("Aliado on-ramp o caja") },
  ];
  return (
    <div className="card mt-5 p-5 md:p-6">
      <SectionTitle title={tt("Cómo llega tu pago al contrato")} />
      <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1.4fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          {lanes.map((l) => (
            <div key={l.title} className="flex items-center gap-3 rounded-2xl bg-fog p-3">
              <div className="flex -space-x-2">
                {l.marks.map((id) => (
                  <span key={id} className="rounded-full ring-2 ring-fog">
                    <PayMark id={id} size={30} />
                  </span>
                ))}
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold leading-tight">{l.title}</p>
                <p className="text-[12px] text-slate">{l.via}</p>
              </div>
            </div>
          ))}
        </div>
        <ArrowRight size={22} className="mx-auto rotate-90 text-slate lg:rotate-0" />
        <div className="on-dark rounded-2xl bg-ink p-4 text-white">
          <span className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-neon">
            <FileText size={14} />{" "}{tt("Contrato Fundora")}</span>
          <p className="mt-2 text-[13px] leading-snug text-white/80">{tt("Valida la inicial de tu nivel, tu línea y las cuotas. Crea el NFT del acuerdo en la misma transacción.")}</p>
        </div>
        <ArrowRight size={22} className="mx-auto rotate-90 text-slate lg:rotate-0" />
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5 rounded-2xl bg-mint p-3">
            <Store size={18} className="text-deal" />
            <p className="text-[13px] font-semibold leading-snug">{tt("El comercio cobra al instante, menos su comisión")}</p>
          </div>
          <div className="flex items-center gap-2.5 rounded-2xl bg-sky-soft p-3">
            <IconCube size={18} className="text-sky-ink" />
            <p className="text-[13px] font-semibold leading-snug">{tt("El pool adelanta el resto y recupera tus cuotas")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function OnChain({ nav }: { nav: Nav }) {
  const { activity, wallet, demo } = useFundora();
  const rows = activity.slice(0, 6);
  return (
    <div className="card mt-5 p-5 md:p-6">
      <SectionTitle title={tt("Tus transacciones en Cardano")} action={rows.length ? tt("Ver todas") : undefined} onAction={() => nav.go("actividad")} />
      {!wallet ? (
        <p className="text-[14px] text-slate">{tt("Conecta tu wallet o prueba el modo demo para ver tus transacciones.")}</p>
      ) : rows.length === 0 ? (
        <p className="text-[14px] text-slate">{tt("Aún no hay transacciones.")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-mist text-[12px] uppercase tracking-wider text-slate">
                <th className="py-2 pr-3 font-semibold">{tt("Operación")}</th>
                <th className="py-2 pr-3 font-semibold">{tt("Monto")}</th>
                <th className="py-2 pr-3 font-semibold">{tt("Pagado con")}</th>
                <th className="py-2 pr-3 font-semibold">{tt("Hash")}</th>
                <th className="py-2 font-semibold">{tt("Estado")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {rows.map((a) => (
                <tr key={a.txHash}>
                  <td className="py-3 pr-3">
                    <p className="font-semibold">{a.title}</p>
                    <p className="text-[12px] text-slate">{dateTime(a.at)}</p>
                  </td>
                  <td className="tabular py-3 pr-3 font-bold">{a.amount ?? "—"}</td>
                  <td className="py-3 pr-3 text-slate">{a.method ?? "fUSD"}</td>
                  <td className="py-3 pr-3">
                    {demo ? (
                      <span className="font-mono text-[12.5px] font-semibold">{shortHash(a.txHash)}</span>
                    ) : (
                      <a href={explorerTx(a.txHash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-[12.5px] font-semibold text-moss hover:underline">
                        {shortHash(a.txHash)} <ExternalLink size={12} />
                      </a>
                    )}
                  </td>
                  <td className="py-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-[12px] font-bold text-deal">
                      <Check size={12} weight="bold" /> {demo ? tt("Simulada") : tt("Enviada")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
