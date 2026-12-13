import { BPS, nextDueAmount, type Plan } from "fundora-off-chain";
import { useEffect, useMemo, useRef, useState } from "react";

import type { Nav } from "../App";
import { hexToText, planLabel, usePay } from "../components/PlanRow";
import { type PayCurrency, PayCurrencyPicker, usePayCurrencyOptions } from "../components/PayCurrencyPicker";
import { ArrowRight, CheckCircle2, ChevronRight, Clock3, ExternalLink, Info } from "../components/icons";
import { Doodle, ProductPhoto } from "../components/Art";
import { ConnectPrompt, Empty, Modal, Panel, TxButton } from "../components/ui";
import { type Activity, type PlanSnapshot } from "../lib/activity";
import { explorerTx } from "../lib/chain";
import { PRODUCTS, productImageFor } from "../lib/catalog";
import { intlLocale, tt } from "../i18n";
import { date, dateTime, shortHash, until, usd } from "../lib/format";
import { useFundora, type Located } from "../lib/store";

type Installment = { number: number; dueAt: number; amount: bigint; paid: boolean; paidAt?: number; hash?: string; lateFee?: string; onTime?: boolean };
type Agreement = { planId: string; title: string; merchant: string; picture: string; price: bigint; downPayment: bigint; remaining: bigint; total: number; purchasedAt: number; history: Installment[]; current?: Located<{ plan: Plan }> };
type Selection = { planId: string; view: "history" | "payment" };
const SUBMISSION_WAIT_MS = 180_000;

const monthFormat = new Intl.DateTimeFormat(intlLocale, { month: "long", year: "numeric" });
const monthKey = (value: number) => { const d = new Date(value); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const dayKey = (value: number) => { const d = new Date(value); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

export function InstallmentsPage({ nav }: { nav: Nav }) {
  const { wallet, plans, merchants, config, profile, demo, demoAdvance, activity } = useFundora();
  const [selectedMonth, setSelectedMonth] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const agreements = useMemo(() => buildAgreements(plans, activity, merchants), [plans, activity, merchants]);
  const installments = agreements.flatMap((agreement) => agreement.history.map((item) => ({ agreement, item })));
  const months = [...new Set(installments.map(({ item }) => monthKey(item.dueAt)))].sort();
  const activeMonth = months.includes(selectedMonth) ? selectedMonth : (months.find((m) => m >= monthKey(now)) ?? months.at(-1) ?? monthKey(now));
  const monthRows = installments.filter(({ item }) => monthKey(item.dueAt) === activeMonth).sort((a, b) => a.item.dueAt - b.item.dueAt);
  const dueRows = monthRows.filter(({ item }) => !item.paid);
  const totalDue = dueRows.reduce((sum, { item }) => sum + item.amount, 0n);
  const firstHalf = dueRows.filter(({ item }) => new Date(item.dueAt).getDate() <= 15).reduce((sum, { item }) => sum + item.amount, 0n);
  const secondHalf = totalDue - firstHalf;
  const dayGroups = new Map<string, typeof monthRows>();
  for (const row of monthRows) { const key = dayKey(row.item.dueAt); dayGroups.set(key, [...(dayGroups.get(key) ?? []), row]); }
  const selectedAgreement = agreements.find((a) => a.planId === selection?.planId);
  const grace = (config?.graceMs ?? 3 * 86_400_000) / 86_400_000;

  return <>
    <header className="px-4 pb-5 pt-2 md:px-7 md:pb-7"><p className="mb-2 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.17em] text-moss"><span className="h-1.5 w-1.5 rounded-full bg-neon"/>{tt("Tu calendario")}</p><h1 className="font-display text-[30px] font-extrabold leading-none tracking-tight text-ink md:text-[38px]">{tt("Tus pagos")}</h1><p className="mt-2 max-w-xl text-[13px] leading-relaxed text-slate">{tt("Cada compra, cada fecha y cada cuota en un solo lugar.")}</p></header>
    <Panel>
      {wallet && profile?.profile.frozen && <div className="mb-5 flex flex-col gap-3 rounded-[1.4rem] border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-100 text-red-700">!</span><div>
          <p className="font-display text-[17px] font-extrabold text-red-950">{tt("Tu cuenta está bloqueada")}</p>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-red-900">{tt("Las compras nuevas están pausadas por una deuda vencida. Puedes consultar y pagar tus cuotas pendientes; soporte te orientará sobre los pasos disponibles.")}</p>
        </div></div><button className="btn-ink h-10 shrink-0 px-4 text-[13px]" onClick={() => nav.go("soporte")}>{tt("Contactar soporte")}</button>
      </div>}

      {wallet && installments.some(({ item }) => !item.paid && item.dueAt - now <= 3 * 86_400_000) && <section className="mb-5 rounded-[1.25rem] border border-amber-200 bg-amber-50 p-4 sm:p-5">
        <div className="flex items-start gap-3"><Clock3 size={21} className="mt-0.5 text-amber-800"/><div className="min-w-0 flex-1"><p className="font-display text-[16px] font-extrabold text-amber-950">{tt("Hay cuotas que requieren tu atención")}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-amber-900">{tt("Paga a tiempo para conservar tus beneficios. Tienes {0} días de gracia después del vencimiento.", Math.round(grace))}</p></div>
          {demo && <button className="btn-ghost h-9 shrink-0 px-3 text-[12px]" onClick={() => demoAdvance(4)}>{tt("Simular +4 días")}</button>}
        </div>
      </section>}

      {!wallet ? <ConnectPrompt onConnect={nav.openWallet} /> : installments.length === 0 ? <Empty doodle="meditating" title={tt("Aún no tienes cuotas")} body={tt("Cuando financies tu primera compra, aquí tendrás tu calendario y cada pago registrado.")} action={tt("Explorar productos")} onAction={() => nav.go("explorar")} /> : <>
        <div className="rail -mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-mist px-4 md:mx-0 md:px-0" role="tablist" aria-label={tt("Meses de pago")}>
          {months.map((m) => { const count = installments.filter(({ item }) => monthKey(item.dueAt) === m && !item.paid).length; return <button key={m} role="tab" aria-selected={activeMonth === m} onClick={() => setSelectedMonth(m)} className={`relative min-w-[105px] px-3 pb-3 pt-1 text-center transition ${activeMonth === m ? "text-ink after:absolute after:bottom-0 after:left-3 after:right-3 after:h-[3px] after:rounded-full after:bg-neon" : "text-slate hover:text-ink"}`}>
            <span className="block text-[13px] font-extrabold uppercase">{new Intl.DateTimeFormat(intlLocale, { month: "short" }).format(new Date(`${m}-15T12:00:00`))}</span><span className="mt-1 block text-[11px]">{tt("{0} cuotas", count)}</span>
          </button>; })}
        </div>

        <section className="mb-6 overflow-hidden rounded-[1.25rem] border border-mist bg-white shadow-[0_8px_30px_-24px_rgba(14,19,17,.25)]">
          <div className="flex items-center justify-between gap-3 px-4 py-5 sm:px-6"><div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-ink bg-[#e6fff0] font-display text-[21px] font-extrabold text-ink">$</span><div className="min-w-0"><p className="text-[13px] font-extrabold">{tt("Por pagar en {0}", monthFormat.format(new Date(`${activeMonth}-15T12:00:00`)))}</p><p className="text-[11px] text-slate">{tt("{0} cuotas pendientes", dueRows.length)}</p></div></div><p className="shrink-0 font-display text-[22px] font-extrabold tabular">{usd(totalDue)}</p></div>
          <div className="grid grid-cols-2 border-t border-mist px-4 py-3 sm:px-6"><div><p className="text-[11px] text-slate">{tt("Primera quincena")}</p><p className="mt-1 text-[13px] font-extrabold tabular">{usd(firstHalf)}</p></div><div className="border-l border-mist pl-4"><p className="text-[11px] text-slate">{tt("Segunda quincena")}</p><p className="mt-1 text-[13px] font-extrabold tabular">{usd(secondHalf)}</p></div></div>
        </section>

        {[...dayGroups.entries()].map(([key, dayRows]) => <section key={key} className="mb-5"><h3 className="mb-2 px-1 text-[13px] font-bold capitalize text-slate">{new Intl.DateTimeFormat(intlLocale, { weekday: "long", day: "numeric", month: "long" }).format(new Date(dayRows[0]!.item.dueAt))}</h3>
          <div className="space-y-2.5">{dayRows.map(({ agreement, item }) => <article key={`${agreement.planId}-${item.number}`} className={`overflow-hidden rounded-[1.25rem] border bg-white ${item.paid ? "border-mist" : item.dueAt < now ? "border-red-200" : "border-mist"}`}>
            <button onClick={() => setSelection({ planId: agreement.planId, view: "history" })} className="flex w-full items-center gap-3 p-4 text-left sm:gap-4">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${item.paid ? "bg-mint text-moss" : "bg-fog text-ink"}`}>{item.paid ? <CheckCircle2 size={21} weight="fill"/> : <Clock3 size={20}/>}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-extrabold">{agreement.merchant}</span><span className="mt-0.5 block truncate text-[12px] text-slate">{tt("Cuota {0} de {1}", item.number, agreement.total)} · {agreement.title}</span><span className={`mt-1 block text-[11px] font-semibold ${item.paid ? "text-moss" : item.dueAt < now ? "text-red-700" : "text-slate"}`}>{item.paid ? (item.paidAt ? tt("Pagada el {0}", date(item.paidAt)) : tt("Pagada · fecha de envío no disponible")) : item.dueAt < now ? tt("Vencida · {0}", until(item.dueAt)) : tt("Vence {0}", until(item.dueAt))}</span></span>
              <span className="shrink-0 text-right"><span className="block font-display text-[17px] font-extrabold tabular">{usd(item.amount)}</span>{item.paid && <span className="mt-1 block text-[10px] font-bold text-moss">{tt("Pagada")}</span>}</span><ChevronRight size={19} className="shrink-0 text-slate"/>
            </button>
            {!item.paid && agreement.current && item.number === agreement.current.plan.installmentsPaid + 1 && (
              <div className="flex justify-end border-t border-mist px-4 py-2.5">
                <button
                  type="button"
                  disabled={isAwaitingPayment(item, now)}
                  onClick={() => setSelection({ planId: agreement.planId, view: "payment" })}
                  className="btn-ink inline-flex min-h-11 w-full items-center justify-center gap-2 px-4 text-[13px] disabled:opacity-50 sm:w-auto"
                >
                  {isAwaitingPayment(item, now) ? tt("Esperando confirmación") : paymentLabel(item.dueAt, now)}
                  <ArrowRight size={15} aria-hidden />
                </button>
              </div>
            )}
          </article>)}</div>
        </section>)}
        <p className="flex items-start gap-2 rounded-xl bg-fog px-4 py-3 text-[11px] leading-relaxed text-slate"><Info size={15} className="mt-0.5 shrink-0"/>{tt("Las fechas de pago se registran en esta app. El hash de cada transacción permite verificar el envío en Cardanoscan.")}</p>
      </>}
    </Panel>
    {selectedAgreement && selection && (
      <AgreementModal key={selectedAgreement.planId} agreement={selectedAgreement} initialView={selection.view} now={now} onClose={() => setSelection(null)} />
    )}
  </>;
}

function buildAgreements(locatedPlans: Located<{ plan: Plan }>[], activity: Activity[], merchants: { merchant: { merchantId: string; name: string } }[]): Agreement[] {
  const purchases = new Map<string, Activity>();
  const payments = new Map<string, Map<number, Activity>>();
  for (const item of activity) {
    if (item.kind === "purchase" && item.planSnapshot) purchases.set(item.planSnapshot.planId, item);
    if (item.kind === "payment" && item.planId && item.installmentNumber) {
      const byNumber = payments.get(item.planId) ?? new Map<number, Activity>();
      if (!byNumber.has(item.installmentNumber)) byNumber.set(item.installmentNumber, item);
      payments.set(item.planId, byNumber);
    }
  }
  const current = new Map(locatedPlans.map((x) => [x.plan.planId, x]));
  const ids = new Set([...purchases.keys(), ...current.keys()]);
  return [...ids].map((planId) => {
    const located = current.get(planId); const plan = located?.plan; const purchase = purchases.get(planId); const snap: PlanSnapshot | undefined = purchase?.planSnapshot;
    const merchantId = plan?.merchantId ?? snap?.merchantId ?? "";
    const merchant = merchants.find((m) => m.merchant.merchantId === merchantId)?.merchant.name ?? hexToText(merchantId);
    const label = plan ? planLabel(plan, merchant) : null;
    const title = snap?.title ?? label?.title ?? purchase?.detail ?? tt("Compra en {0}", merchant);
    const total = plan?.installmentsTotal ?? snap?.installmentsTotal ?? 0;
    const intervalMs = plan?.intervalMs ?? BigInt(snap?.intervalMs ?? 15 * 86_400_000);
    const paymentHistory = payments.get(planId);
    const paidCount = plan?.installmentsPaid ?? Math.max(0, ...(paymentHistory?.keys() ?? []));
    const firstDue = snap?.firstDue ?? (plan ? Number(plan.nextDue) - Number(plan.intervalMs) * plan.installmentsPaid : 0);
    const principal = plan?.principal ?? BigInt(snap?.principal ?? "0");
    const installment = plan?.installment ?? BigInt(snap?.installment ?? "0");
    const history = Array.from({ length: total }, (_, i) => {
      const number = i + 1; const paid = number <= paidCount; const tx = paymentHistory?.get(number);
      const amount = number === total ? principal - installment * BigInt(Math.max(0, total - 1)) : installment;
      return { number, dueAt: firstDue + Number(intervalMs) * i, amount, paid, ...(tx ? { paidAt: tx.at, hash: tx.txHash, lateFee: tx.lateFee, onTime: tx.onTime } : {}) };
    });
    const price = plan?.price ?? BigInt(snap?.price ?? "0"); const downPayment = plan?.downPayment ?? BigInt(snap?.downPayment ?? "0");
    const remaining = plan?.remaining ?? history.filter((x) => !x.paid).reduce((sum, x) => sum + x.amount, 0n);
    const picture = PRODUCTS.find((product) => product.id === snap?.productId)?.image ?? label?.picture ?? productImageFor(hexToText(merchantId));
    return { planId, title, merchant, picture, price, downPayment, remaining, total, purchasedAt: purchase?.at ?? firstDue - Number(intervalMs), history, current: located } satisfies Agreement;
  }).filter((a) => a.total > 0).sort((a, b) => b.purchasedAt - a.purchasedAt);
}

function isAwaitingPayment(item: Installment, now: number) {
  return !item.paid && item.paidAt !== undefined && now - item.paidAt < SUBMISSION_WAIT_MS;
}

function paymentLabel(dueAt: number, now: number) {
  return now < dueAt ? tt("Adelantar cuota") : tt("Pagar cuota");
}

function AgreementModal({ agreement: a, initialView, now, onClose }: { agreement: Agreement; initialView: Selection["view"]; now: number; onClose: () => void }) {
  const pay = usePay();
  const { demo, busy } = useFundora();
  const sending = useRef(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const paid = a.history.filter((i) => i.paid).length;
  const spent = a.history.filter((i) => i.paid).reduce((s, i) => s + i.amount, 0n);
  const located = a.current;
  const plan = located?.plan;
  const next = plan ? a.history[plan.installmentsPaid] : undefined;
  const [reviewedNumber, setReviewedNumber] = useState(initialView === "payment" ? next?.number : undefined);
  const awaiting = next ? isAwaitingPayment(next, now) : false;
  const amount = plan ? nextDueAmount(plan) : 0n;
  const lateFee = plan && BigInt(now) > plan.nextDue + plan.graceMs ? (amount * plan.lateFeeBps) / BPS : 0n;
  const currencyOptions = usePayCurrencyOptions(amount + lateFee);
  const [currency, setCurrency] = useState<PayCurrency>("fusd");
  const activeCurrency = currencyOptions.find((o) => o.id === currency) ?? currencyOptions[0]!;
  const action = next ? paymentLabel(next.dueAt, now) : "";
  const review = next !== undefined && reviewedNumber === next.number;
  const pending = busy === `pay-${a.planId}`;

  useEffect(() => {
    if (review) reviewHeading.current?.focus();
  }, [review]);

  async function confirmPayment() {
    if (!located || !review || awaiting || busy || sending.current) return;
    sending.current = true;
    try {
      if (await pay(located, { currency: activeCurrency.id, equivalentUnits: activeCurrency.requiredUnits })) onClose();
    } finally {
      sending.current = false;
    }
  }

  const footer = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {review && <button type="button" className="btn-ghost min-h-11 flex-1 px-4 text-[13px] sm:flex-none" onClick={() => setReviewedNumber(undefined)} disabled={pending}>{tt("Ver historial")}</button>}
      {next && (
        review
          ? <TxButton label={awaiting ? tt("Esperando confirmación") : tt("Pagar con {0}", activeCurrency.symbol)} busyKey={`pay-${a.planId}`} disabled={awaiting || !activeCurrency.sufficient} onClick={() => void confirmPayment()} className="btn-neon min-h-11 flex-1 px-4 text-[13px] disabled:opacity-55 sm:flex-none" />
          : <button type="button" disabled={awaiting || pending} className="btn-neon inline-flex min-h-11 w-full items-center justify-center gap-2 px-4 text-[13px] disabled:opacity-55 sm:w-auto" onClick={() => setReviewedNumber(next.number)}>
              {awaiting ? tt("Esperando confirmación") : action}<ArrowRight size={16} aria-hidden />
            </button>
      )}
      {!next && <button type="button" className="btn-ink min-h-11 px-5 text-[13px]" onClick={onClose}>{tt("Cerrar")}</button>}
    </div>
  );

  return <Modal title={review ? action : tt("Detalle de tu compra")} onClose={() => { if (!sending.current) onClose(); }} wide footer={footer}>
    <div className="overflow-hidden rounded-[1.35rem] border border-mist bg-white">
      <div className="flex items-center gap-3 bg-[#eafbf0] p-4 sm:p-5">
        <ProductPhoto image={a.picture} className="h-12 w-14 shrink-0 rounded-xl sm:h-16 sm:w-20" />
        <div className="min-w-0 flex-1"><p className="font-display text-[15px] font-extrabold leading-tight sm:text-[18px]">{a.title}</p><p className="mt-1 text-[12px] text-slate">{a.merchant}</p></div>
        <p className="shrink-0 font-display text-[18px] font-extrabold tabular">{usd(a.price)}</p>
      </div>
      {!review && <div className="px-4 pt-4 sm:px-5">
        <p className="mb-2 text-[12px] font-bold text-moss">{tt("{0}/{1} cuotas", paid, a.total)}</p>
        <div className="flex gap-1.5" aria-hidden>
          {a.history.map((item) => <span key={item.number} className={`h-1.5 flex-1 rounded-full ${item.paid ? "bg-[#0c9c61]" : "bg-mist"}`} />)}
        </div>
      </div>}
      {!review && <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5"><Metric label={tt("Fecha de compra")} value={date(a.purchasedAt)}/><Metric label={tt("Inicial pagada")} value={usd(a.downPayment)}/><Metric label={tt("Pagado en cuotas")} value={usd(spent)}/><Metric label={tt("Saldo pendiente")} value={usd(a.remaining)}/></div>}
    </div>
    {review && next ? (
      <section className="mt-4 overflow-hidden rounded-2xl border border-mist bg-paper">
        <div className="flex items-center justify-between gap-3 p-4 sm:px-5">
          <div><h4 ref={reviewHeading} tabIndex={-1} className="font-display text-[17px] font-bold">{tt("Cuota {0} de {1}", next.number, a.total)}</h4><p className="mt-1 text-[12px] text-slate">{tt("Vence el {0}", date(next.dueAt))}</p></div>
          <Doodle name="strolling" className="h-16 w-20 shrink-0" />
        </div>
        <dl className="space-y-2 border-t border-dashed border-mist p-4 text-[13px] sm:px-5">
          <div className="flex justify-between gap-3"><dt>{tt("Monto de la cuota")}</dt><dd className="font-bold tabular">{usd(amount)}</dd></div>
          {lateFee > 0n && <div className="flex justify-between gap-3"><dt>{tt("Recargo por mora")}</dt><dd className="font-bold tabular">{usd(lateFee)}</dd></div>}
          <div className="flex items-baseline justify-between gap-3 pt-2"><dt className="font-bold">{demo ? tt("Total del pago") : tt("Total estimado")}</dt><dd className="font-display text-xl font-extrabold tabular">{usd(amount + lateFee)}</dd></div>
        </dl>
        <div className="border-t border-mist bg-white p-4 sm:px-5">
          <PayCurrencyPicker options={currencyOptions} selected={currency} onSelect={setCurrency} />
        </div>
        <p className="border-t border-mist px-4 py-3 text-[12px] text-slate sm:px-5">{demo ? tt("Este pago se aplica en el simulador.") : tt("Pagarás en fUSD. Tu wallet muestra el importe final y la comisión de red.")}</p>
      </section>
    ) : <>
    <h4 className="mb-2 mt-5 font-display text-[17px] font-extrabold">{tt("Historial de cuotas")}</h4>
    <div className="divide-y divide-mist overflow-hidden rounded-[1.2rem] border border-mist bg-white">
      {a.history.map((i) => <div key={i.number} className="flex flex-wrap items-center gap-3 p-3.5 sm:p-4"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${i.paid ? "bg-mint text-moss" : "bg-fog text-slate"}`}>{i.paid ? <CheckCircle2 size={19}/> : <Clock3 size={18}/>}</span><div className="min-w-0 flex-1"><p className="text-[13px] font-bold">{tt("Cuota {0} de {1}", i.number, a.total)}</p><p className="text-[11px] text-slate">{i.paid ? (i.paidAt ? tt("Enviada el {0}", dateTime(i.paidAt)) : tt("Vencía el {0} · envío anterior al historial", date(i.dueAt))) : tt("Vence el {0}", date(i.dueAt))}</p></div><div className="text-right"><p className="font-bold tabular">{usd(i.amount)}</p><p className={`text-[10px] font-bold ${i.paid ? "text-moss" : "text-slate"}`}>{i.paid ? tt("Pagada") : tt("Pendiente")}{i.lateFee && BigInt(i.lateFee) > 0n ? ` · +${usd(BigInt(i.lateFee))}` : ""}</p></div>{i.hash && <a href={explorerTx(i.hash)} target="_blank" rel="noreferrer" title={tt("Ver en Cardanoscan")} className="grid h-9 w-9 place-items-center rounded-full bg-fog text-moss"><ExternalLink size={16}/><span className="sr-only">{shortHash(i.hash)}</span></a>}</div>)}
    </div>
    <div className="mt-4 flex items-start gap-2 rounded-xl bg-fog p-3 text-[11px] leading-relaxed text-slate"><Info size={15} className="mt-0.5 shrink-0"/>{tt("El historial guarda la fecha local del envío y el hash verificable. Pagos realizados antes de activar este registro aparecen como pagados por el estado del acuerdo; su fecha exacta puede no estar disponible.")}</div>
    </>}
  </Modal>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="min-w-0 rounded-xl bg-paper p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate">{label}</p><p className="mt-1 truncate text-[13px] font-extrabold tabular">{value}</p></div>; }
