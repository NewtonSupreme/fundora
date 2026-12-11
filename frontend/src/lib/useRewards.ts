import { parseUnits } from "fundora-off-chain";
import { useCallback, useEffect, useState } from "react";

import { tt } from "../i18n";
import { usd } from "./format";
import {
  balanceOf,
  redeemableOf,
  lifetimeOf,
  loadRewards,
  MIN_REDEEM_USD,
  recordEntry,
  recordPayment,
  type PaymentCashback,
  type RewardEntry,
  type RewardsState,
  saveRewards,
} from "./rewards";
import { useFundora } from "./store";

// Every component that shows rewards re-renders when any of them changes.
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** The connected wallet's (or the demo's) rewards: balance, streak, history. */
export function useRewards() {
  const { keyHash, run, notify } = useFundora();
  const [state, setState] = useState<RewardsState>(() => loadRewards(keyHash));

  useEffect(() => {
    const sync = () => setState(loadRewards(keyHash));
    sync();
    listeners.add(sync);
    return () => void listeners.delete(sync);
  }, [keyHash]);

  const update = useCallback(
    (f: (s: RewardsState) => RewardsState) => {
      if (!keyHash) return;
      saveRewards(keyHash, f(loadRewards(keyHash)));
      changed();
    },
    [keyHash],
  );

  /** After an installment is paid: credit the cashback and tell the buyer. */
  const creditPayment = useCallback(
    (p: { cashback: PaymentCashback; title: string; detail?: string; txHash: string }) => {
      update((s) => recordPayment(s, { ...p, at: Date.now() }));
      if (p.cashback.onTime && p.cashback.amount > 0) {
        notify({ tone: "success", title: tt("+{0} de cashback", `$${p.cashback.amount.toFixed(2)}`), body: tt("Por pagar a tiempo. Lo tienes en Recompensas.") });
      }
    },
    [update, notify],
  );

  const credit = useCallback((e: Omit<RewardEntry, "id" | "at">) => update((s) => recordEntry(s, { ...e, id: `${e.txHash ?? Date.now()}-${e.kind}`, at: Date.now() })), [update]);

  /** Turn the whole balance into fUSD in the wallet, with a real (or demo) transaction. */
  const redeem = useCallback(async () => {
    const amount = redeemableOf(loadRewards(keyHash));
    if (amount < MIN_REDEEM_USD) return null;
    const units = parseUnits(amount.toFixed(2));
    const hash = await run("redeem", async (c) => c.faucet(units), {
      kind: "faucet",
      title: tt("Cashback canjeado"),
      detail: tt("Recompensas Fundora"),
      amount: usd(units),
      success: tt("Cashback enviado a tu wallet"),
    });
    if (hash) update((s) => recordEntry(s, { id: `${hash}-redeem`, kind: "redeem", at: Date.now(), amount: -amount, title: tt("Canje a fUSD"), txHash: hash }));
    return hash;
  }, [keyHash, run, update]);

  return { ...state, balance: balanceOf(state), lifetime: lifetimeOf(state), creditPayment, credit, redeem, owner: keyHash };
}
