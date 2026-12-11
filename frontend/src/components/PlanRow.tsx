import { nextDueAmount, type Plan, planStatus } from "fundora-off-chain";

import { planProduct } from "../lib/activity";
import { ProductArt } from "./Art";
import { PRODUCTS, productImageFor } from "../lib/catalog";
import { date, usd } from "../lib/format";
import { type Located, useFundora } from "../lib/store";
import { Progress, StatusChip, TxButton } from "./ui";

const hexToText = (hex: string) => {
  try {
    return new TextDecoder().decode(new Uint8Array(hex.match(/../g)!.map((b) => parseInt(b, 16))));
  } catch {
    return hex;
  }
};

export function planLabel(plan: Plan, merchantName?: string) {
  const product = PRODUCTS.find((p) => p.id === planProduct(plan.planId));
  const merchantId = hexToText(plan.merchantId);
  return {
    title: product?.name ?? `Compra en ${merchantName ?? merchantId}`,
    picture: product ? { icon: product.icon, tint: product.tint } : productImageFor(merchantId),
    merchant: merchantName ?? merchantId,
  };
}

/** Pay the next installment of a plan, from anywhere in the app. */
export function usePay() {
  const { run, merchants } = useFundora();
  return (located: Located<{ plan: Plan }>) => {
    const name = merchants.find((m) => m.merchant.merchantId === located.plan.merchantId)?.merchant.name;
    const label = planLabel(located.plan, name);
    const amount = nextDueAmount(located.plan);
    return run(`pay-${located.plan.planId}`, async (c) => (await c.pay(located.utxo)).built, {
      kind: "payment",
      title: "Cuota pagada exitosamente",
      detail: label.title,
      amount: usd(amount),
      success: "Cuota pagada",
    });
  };
}

export function PlanRow({ located, compact = false }: { located: Located<{ plan: Plan }>; compact?: boolean }) {
  const { merchants } = useFundora();
  const pay = usePay();
  const { plan } = located;
  const name = merchants.find((m) => m.merchant.merchantId === plan.merchantId)?.merchant.name;
  const label = planLabel(plan, name);
  const status = planStatus(plan, Date.now());
  const due = nextDueAmount(plan);
  return (
    <div className="flex items-center gap-4 py-3.5">
      <ProductArt {...label.picture} className={`${compact ? "h-[76px] w-[86px]" : "h-20 w-24"} shrink-0 rounded-xl`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-[17px] font-extrabold">{label.title}</p>
          <StatusChip status={status} />
        </div>
        <p className="text-[13.5px] text-slate">Comercio: {label.merchant}</p>
        <div className="mt-2.5 flex items-center gap-3">
          <Progress value={plan.installmentsPaid / plan.installmentsTotal} className="w-full max-w-[200px]" />
          <span className="whitespace-nowrap text-[13px] font-semibold">
            {plan.installmentsPaid} / {plan.installmentsTotal} cuotas
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <p className="text-[18px] font-extrabold">{usd(due)}</p>
        <p className="text-[12.5px] text-slate">
          Vence: <span className="font-semibold text-moss">{date(plan.nextDue)}</span>
        </p>
        <TxButton label="Pagar cuota" busyKey={`pay-${plan.planId}`} onClick={() => void pay(located)} />
      </div>
    </div>
  );
}
