import { useState } from "react";
import { demote, nextDueAmount, type Plan, planStatus } from "fundora-off-chain";

import { planLabelFor, planProduct } from "../lib/activity";
import { ProductPhoto } from "./Art";
import { PRODUCTS, productImageFor } from "../lib/catalog";
import { date, usd } from "../lib/format";
import { type Located, useFundora } from "../lib/store";
import { Progress, StatusChip, TxButton } from "./ui";
import { tt } from "../i18n";
import { paymentCashback } from "../lib/rewards";
import { useRewards } from "../lib/useRewards";
import { PlanShareCard } from "./PlanShareCard";
import { type PayCurrency, PayInstallmentModal } from "./PayCurrencyPicker";
import { IconShare } from "./icons";

export const hexToText = (hex: string) => {
  try {
    return new TextDecoder().decode(new Uint8Array(hex.match(/../g)!.map((b) => parseInt(b, 16))));
  } catch {
    return hex;
  }
};

export function planLabel(plan: Plan, merchantName?: string) {
  const product = PRODUCTS.find((p) => p.id === planProduct(plan.planId));
  const custom = product ? null : planLabelFor(plan.planId);
  const merchantId = hexToText(plan.merchantId);
  return {
    title: product?.name ?? custom?.name ?? tt("Compra en {0}", merchantName ?? merchantId),
    picture: product ? product.image : (custom?.image ?? productImageFor(merchantId)),
    merchant: merchantName ?? merchantId,
  };
}

/** Pay the next installment of a plan, from anywhere in the app. On time, it earns cashback. */
export function usePay() {
  const { run, merchants, profile, demo } = useFundora();
  const rewards = useRewards();
  return async (located: Located<{ plan: Plan }>, payOpts?: { currency?: PayCurrency; equivalentUnits?: bigint }) => {
    const name = merchants.find((m) => m.merchant.merchantId === located.plan.merchantId)?.merchant.name;
    const label = planLabel(located.plan, name);
    const amount = nextDueAmount(located.plan);
    const cashback = paymentCashback(located.plan, amount, profile?.profile.level ?? 1, rewards.streak, hexToText(located.plan.merchantId), Date.now());
    let paid: { amount: bigint; onTime: boolean } | null = null;
    const runOptions = {
      kind: "payment" as const,
      title: tt("Cuota pagada exitosamente"),
      detail: label.title,
      amount: usd(amount),
      success: tt("Cuota pagada"),
      planId: located.plan.planId,
      installmentNumber: located.plan.installmentsPaid + 1,
      installmentsTotal: located.plan.installmentsTotal,
      lateFee: "0",
      onTime: true,
    };
    const hash = await run(`pay-${located.plan.planId}`, async (c) => {
      const result = await (c.pay as (u: typeof located.utxo, o?: { currency?: PayCurrency; equivalentUnits?: bigint }) => ReturnType<typeof c.pay>)(located.utxo, payOpts);
      paid = { amount: result.amount, onTime: result.onTime };
      runOptions.amount = usd(result.amount);
      runOptions.lateFee = (result.amount - amount).toString();
      runOptions.onTime = result.onTime;
      return result.built;
    }, runOptions);
    if (hash) {
      rewards.creditPayment({ cashback, title: label.title, detail: label.merchant, txHash: hash });
      const payment = paid as { amount: bigint; onTime: boolean } | null;
      if (payment) {
        const lateFee = payment.amount - amount;
        window.dispatchEvent(new CustomEvent("fundora:payment-sent", { detail: {
          hash,
          title: label.title,
          amount: payment.amount.toString(),
          baseAmount: amount.toString(),
          lateFee: lateFee.toString(),
          onTime: payment.onTime,
          levelBefore: profile?.profile.level ?? 1,
          levelAfter: payment.onTime ? profile?.profile.level ?? 1 : demote(profile?.profile.level ?? 1),
          installmentNumber: located.plan.installmentsPaid + 1,
          installmentsTotal: located.plan.installmentsTotal,
          demo,
        } }));
      }
    }
    return hash;
  };
}

export function PlanRow({ located, compact = false }: { located: Located<{ plan: Plan }>; compact?: boolean }) {
  const { merchants, client, demo } = useFundora();
  const [sharing, setSharing] = useState(false);
  const [paying, setPaying] = useState(false);
  const pay = usePay();
  const { plan } = located;
  const name = merchants.find((m) => m.merchant.merchantId === plan.merchantId)?.merchant.name;
  const label = planLabel(plan, name);
  const status = planStatus(plan, Date.now());
  const due = nextDueAmount(plan);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 sm:flex-nowrap">
      <ProductPhoto image={label.picture} className={`${compact ? "h-[72px] w-[80px]" : "h-20 w-24"} shrink-0 rounded-2xl`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-[16.5px] font-bold">{label.title}</p>
          <StatusChip status={status} />
        </div>
        <p className="text-[13.5px] text-slate">{label.merchant}</p>
        <div className="mt-2.5 flex items-center gap-3">
          <Progress value={plan.installmentsPaid / plan.installmentsTotal} className="w-full max-w-[200px]" />
          <span className="whitespace-nowrap text-[13px] font-semibold">
            {tt("{0}/{1} cuotas", plan.installmentsPaid, plan.installmentsTotal)}
          </span>
        </div>
      </div>
      <div className="flex w-full shrink-0 items-center justify-between gap-3 sm:w-auto sm:flex-col sm:items-end sm:gap-1.5">
        <div className="sm:text-right">
          <p className="tabular font-display text-[19px] font-bold leading-tight">{usd(due)}</p>
          <p className="text-[12.5px] text-slate">{tt("Vence")}{" "}<span className="font-semibold text-ink">{date(plan.nextDue)}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setSharing(true)} aria-label={tt("Compartir tarjeta del plan")} title={tt("Compartir tarjeta del plan")} className="grid h-10 w-10 place-items-center rounded-full border border-mist bg-white text-ink transition hover:border-ink">
            <IconShare size={17} />
          </button>
          <TxButton label={tt("Pagar cuota")} busyKey={`pay-${plan.planId}`} onClick={() => setPaying(true)} />
        </div>
      </div>
      {sharing && <PlanShareCard plan={plan} title={label.title} merchant={label.merchant} policyId={client?.policyId ?? null} demo={demo} onClose={() => setSharing(false)} />}
      {paying && <PayInstallmentModal located={located} title={label.title} merchant={label.merchant} onPay={(opts) => pay(located, opts)} onClose={() => setPaying(false)} />}
    </div>
  );
}
