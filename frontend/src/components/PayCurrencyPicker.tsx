import { BPS, formatUnits, Fundora, nextDueAmount, type Plan } from "fundora-off-chain";
import { useEffect, useMemo, useState } from "react";

import { tt } from "../i18n";
import { ada, date, usd } from "../lib/format";
import { useRates } from "../lib/rates";
import { type Located, useFundora } from "../lib/store";
import { CheckCircle2, IconCoins, WalletCards } from "./icons";
import { Modal, TxButton } from "./ui";

export type PayCurrency = "fusd" | "ada" | "flp";

export interface CurrencyOption {
  id: PayCurrency;
  symbol: string;
  label: string;
  tagline: string;
  balanceLabel: string;
  requiredLabel: string;
  requiredUnits: bigint;
  sufficient: boolean;
  dotColor: string;
  badgeBg: string;
}

export function usePayCurrencyOptions(totalFusdUnits: bigint) {
  const { balance, stableUnit, lpUnit, pool } = useFundora();
  const { rates } = useRates();

  return useMemo<CurrencyOption[]>(() => {
    const fusdBal = balance[stableUnit] ?? 0n;
    const adaBal = balance.lovelace ?? 0n;
    const lpBal = balance[lpUnit] ?? 0n;

    const totalDollars = Number(totalFusdUnits) / 1_000_000;
    const adaRate = rates.usdPerAda > 0 ? rates.usdPerAda : 0.65;
    const requiredAdaLovelace = BigInt(Math.max(1, Math.ceil((totalDollars / adaRate) * 1_000_000)));
    const requiredFlp = pool ? Fundora.sharesFor(pool, totalFusdUnits) : totalFusdUnits;

    return [
      {
        id: "fusd",
        symbol: "fUSD",
        label: "fUSD",
        tagline: tt("Pago directo · sin conversión"),
        balanceLabel: usd(fusdBal),
        requiredLabel: usd(totalFusdUnits),
        requiredUnits: totalFusdUnits,
        sufficient: fusdBal >= totalFusdUnits,
        dotColor: "#1ee38a",
        badgeBg: "bg-mint text-moss",
      },
      {
        id: "ada",
        symbol: "ADA",
        label: "ADA (Cardano)",
        tagline: tt("Tasa en vivo · 1 ADA ≈ ${0}", adaRate.toFixed(2)),
        balanceLabel: ada(adaBal),
        requiredLabel: `≈ ${ada(requiredAdaLovelace)}`,
        requiredUnits: requiredAdaLovelace,
        sufficient: adaBal >= requiredAdaLovelace + 350_000n,
        dotColor: "#38bdf8",
        badgeBg: "bg-sky-soft text-sky-900",
      },
      {
        id: "flp",
        symbol: "fLP",
        label: "fLP (Pool Earn)",
        tagline: tt("Redime participaciones del pool al instante"),
        balanceLabel: `${formatUnits(lpBal, 2)} fLP`,
        requiredLabel: `≈ ${formatUnits(requiredFlp, 2)} fLP`,
        requiredUnits: requiredFlp,
        sufficient: lpBal >= requiredFlp && requiredFlp > 0n,
        dotColor: "#a78bfa",
        badgeBg: "bg-violet-100 text-violet-900",
      },
    ];
  }, [balance, stableUnit, lpUnit, pool, rates.usdPerAda, totalFusdUnits]);
}

export function PayCurrencyPicker({
  options,
  selected,
  onSelect,
}: {
  options: CurrencyOption[];
  selected: PayCurrency;
  onSelect: (id: PayCurrency) => void;
}) {
  return (
    <div className="space-y-2" role="radiogroup" aria-label={tt("Elige con qué moneda pagar")}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-slate">
          <WalletCards size={14} />
          {tt("Moneda de tu wallet")}
        </p>
        <span className="text-[11px] font-medium text-slate">{tt("Saldo en vivo")}</span>
      </div>
      <div className="grid gap-2">
        {options.map((opt) => {
          const active = opt.id === selected;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(opt.id)}
              className={`group flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-all duration-200 ${
                active
                  ? "border-ink bg-mint/40 shadow-[0_6px_18px_-12px_rgba(14,19,17,0.45)] ring-1 ring-ink/15"
                  : "border-mist bg-white hover:border-ink/35 hover:bg-fog/60"
              } ${!opt.sufficient ? "opacity-75" : ""}`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[12px] font-extrabold ${opt.badgeBg}`}>
                  {opt.symbol}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[14px] font-bold text-ink">{opt.label}</span>
                    {!opt.sufficient && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                        {tt("Saldo bajo")}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11.5px] text-slate">{opt.tagline}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2.5 text-right">
                <div>
                  <p className="tabular text-[14px] font-extrabold text-ink">{opt.requiredLabel}</p>
                  <p className="tabular text-[11px] text-slate">
                    {tt("Disp.")} {opt.balanceLabel}
                  </p>
                </div>
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition ${
                    active ? "border-ink bg-ink text-neon" : "border-mist bg-white text-transparent"
                  }`}
                >
                  <CheckCircle2 size={13} />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PayInstallmentModal({
  located,
  title,
  merchant,
  onPay,
  onClose,
}: {
  located: Located<{ plan: Plan }>;
  title: string;
  merchant: string;
  onPay: (opts: { currency: PayCurrency; equivalentUnits: bigint }) => Promise<unknown>;
  onClose: () => void;
}) {
  const { demo, busy } = useFundora();
  const { plan } = located;
  const amount = nextDueAmount(plan);
  const now = Date.now();
  const lateFee = BigInt(now) > plan.nextDue + plan.graceMs ? (amount * plan.lateFeeBps) / BPS : 0n;
  const total = amount + lateFee;
  const options = usePayCurrencyOptions(total);
  const [currency, setCurrency] = useState<PayCurrency>("fusd");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const current = options.find((o) => o.id === currency);
    if (!current?.sufficient) {
      const firstOk = options.find((o) => o.sufficient);
      if (firstOk) setCurrency(firstOk.id);
    }
  }, [options, currency]);

  const activeOpt = options.find((o) => o.id === currency) ?? options[0]!;
  const pending = busy === `pay-${plan.planId}` || submitting;

  async function handleConfirm() {
    if (pending || !activeOpt.sufficient) return;
    setSubmitting(true);
    try {
      const res = await onPay({ currency: activeOpt.id, equivalentUnits: activeOpt.requiredUnits });
      if (res) onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={tt("Pagar cuota")}
      onClose={() => {
        if (!pending) onClose();
      }}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={onClose} disabled={pending} className="btn-ghost min-h-11 px-4 text-[13px]">
            {tt("Cancelar")}
          </button>
          <TxButton
            label={tt("Pagar con {0}", activeOpt.symbol)}
            busyKey={`pay-${plan.planId}`}
            disabled={!activeOpt.sufficient || pending}
            onClick={() => void handleConfirm()}
            className="btn-neon min-h-11 px-5 text-[13.5px] disabled:opacity-50"
          />
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#eafbf0] p-4">
          <div className="min-w-0">
            <p className="text-[12px] font-bold text-moss">
              {tt("Cuota {0} de {1}", plan.installmentsPaid + 1, plan.installmentsTotal)} · {merchant}
            </p>
            <p className="truncate font-display text-[17px] font-extrabold text-ink">{title}</p>
            <p className="mt-0.5 text-[12px] text-slate">{tt("Vence el {0}", date(plan.nextDue))}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="tabular font-display text-[22px] font-extrabold text-ink">{usd(total)}</p>
            {lateFee > 0n && (
              <p className="text-[11px] font-semibold text-red-600">
                +{usd(lateFee)} {tt("mora")}
              </p>
            )}
          </div>
        </div>

        <PayCurrencyPicker options={options} selected={currency} onSelect={setCurrency} />

        <div className="flex items-start gap-2 rounded-xl bg-fog p-3 text-[11.5px] leading-relaxed text-slate">
          <IconCoins size={15} className="mt-0.5 shrink-0 text-moss" />
          <p>
            {demo
              ? tt("Se descontará {0} de tu wallet y se acreditarán tus puntos Fundora Club al instante.", activeOpt.requiredLabel)
              : activeOpt.id === "fusd"
                ? tt("Se firmará el pago directo en fUSD sobre Cardano Preprod con tu wallet conectada.")
                : tt("Tu pago se liquida en el contrato en fUSD mostrando el equivalente en {0} a la tasa en vivo.", activeOpt.symbol)}
          </p>
        </div>
      </div>
    </Modal>
  );
}
