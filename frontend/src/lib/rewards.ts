// Fundora Rewards: cashback for paying on time, and the numbers behind it.
//
// Who pays for it: the merchant fee (MDR). A merchant pays 3–6 % of the price
// to sell in installments; Fundora returns part of that to the buyer as
// cashback when each installment is paid on time. Paying on time is what keeps
// the liquidity pool healthy, so rewarding it is cheaper than chasing late
// payments. Everything here is pure arithmetic so it can be tested and shown
// live as the buyer moves a slider.

import { downPaymentBps, type Plan, planStatus } from "fundora-off-chain";

import { tt } from "../i18n";

export const DAY_MS = 86_400_000;

/** Cashback on each installment paid on time, by level (basis points). */
export const CASHBACK_BPS = [50, 75, 100, 125, 150, 200];
/** Extra for paying at least 3 days before the due date. */
export const EARLY_BONUS_BPS = 50;
export const EARLY_MS = 3 * DAY_MS;
/** Paying the down payment with ADA or a Cardano stablecoin. */
export const CARDANO_BONUS_BPS = 50;
/** No single payment earns more than this, whatever the bonuses. */
export const MAX_CASHBACK_BPS = 500;
/** Consecutive on-time installments multiply the cashback. */
export const STREAK_STEPS: { from: number; multiplier: number }[] = [
  { from: 12, multiplier: 2 },
  { from: 6, multiplier: 1.5 },
  { from: 3, multiplier: 1.2 },
];
/** Both friends get this when the invited one pays a first installment on time. */
export const REFERRAL_USD = 5;
export const MIN_REDEEM_USD = 1;
/** Fundora's own cut of the merchant fee; the rest funds the pool and cashback. */
export const TREASURY_SHARE = 0.15;

/** Merchants that co-fund extra cashback this week. */
export const BOOSTS: Record<string, { bps: number; until: string }> = {
  techstore: { bps: 200, until: "2026-12-14" },
  saborcriollo: { bps: 150, until: "2026-12-14" },
  farmaciasalud: { bps: 100, until: "2026-12-21" },
};

export const levelCashbackBps = (level: number) => CASHBACK_BPS[Math.min(Math.max(level, 1), 6) - 1]!;

export function streakMultiplier(streak: number): number {
  return STREAK_STEPS.find((s) => streak >= s.from)?.multiplier ?? 1;
}

/** The next streak milestone, if any: how many more on-time payments and what it pays. */
export function nextStreakStep(streak: number): { left: number; multiplier: number } | null {
  const next = [...STREAK_STEPS].reverse().find((s) => streak < s.from);
  return next ? { left: next.from - streak, multiplier: next.multiplier } : null;
}

export type RateParts = {
  baseBps: number;
  earlyBps: number;
  boostBps: number;
  multiplier: number;
  totalBps: number;
  capped: boolean;
};

export function cashbackRate(o: { level: number; early?: boolean; merchantId?: string; streak?: number }): RateParts {
  const baseBps = levelCashbackBps(o.level);
  const earlyBps = o.early ? EARLY_BONUS_BPS : 0;
  const boostBps = (o.merchantId && BOOSTS[o.merchantId]?.bps) || 0;
  const multiplier = streakMultiplier(o.streak ?? 0);
  const raw = Math.round((baseBps + earlyBps + boostBps) * multiplier);
  return { baseBps, earlyBps, boostBps, multiplier, totalBps: Math.min(raw, MAX_CASHBACK_BPS), capped: raw > MAX_CASHBACK_BPS };
}

/** Cashback in dollars (rounded down to the cent) on `amount` dollars. */
export const cashbackOn = (amount: number, bps: number) => Math.floor((amount * bps) / 100) / 100;

/** Base units (6 decimals) to dollars. */
export const toUsd = (units: bigint) => Number(units) / 1e6;

export type PaymentCashback = RateParts & { onTime: boolean; amount: number };

/** What paying the next installment of `plan` now earns. Late payments earn nothing. */
export function paymentCashback(plan: Plan, amount: bigint, level: number, streak: number, merchantId: string, now: number): PaymentCashback {
  const status = planStatus(plan, now);
  const onTime = status === "current" || status === "grace";
  const early = now <= Number(plan.nextDue) - EARLY_MS;
  const rate = cashbackRate({ level, early, merchantId, streak });
  return { ...rate, onTime, amount: onTime ? cashbackOn(toUsd(amount), rate.totalBps) : 0 };
}

export type Projection = {
  price: number;
  down: number;
  financed: number;
  count: number;
  installment: number;
  /** Cashback over the whole plan if every installment is paid on time. */
  cashback: number;
  cardanoBonus: number;
  total: number;
  /** Cashback as a share of the price. */
  pctOfPrice: number;
  /** What the purchase really costs after cashback. */
  netCost: number;
};

/** Cashback for a whole purchase, paid on time from the current streak on. */
export function projectPurchase(o: {
  price: number;
  downPct: number;
  count: number;
  level: number;
  merchantId?: string;
  early?: boolean;
  streak?: number;
  cardanoDown?: boolean;
}): Projection {
  const down = Math.round(o.price * o.downPct) / 100;
  const financed = Math.max(0, o.price - down);
  const installment = o.count ? financed / o.count : 0;
  let cashback = 0;
  for (let i = 0; i < o.count; i++) {
    const rate = cashbackRate({ level: o.level, early: o.early, merchantId: o.merchantId, streak: (o.streak ?? 0) + i });
    cashback += cashbackOn(installment, rate.totalBps);
  }
  cashback = Math.round(cashback * 100) / 100;
  const cardanoBonus = o.cardanoDown ? cashbackOn(down, CARDANO_BONUS_BPS) : 0;
  const total = Math.round((cashback + cardanoBonus) * 100) / 100;
  return {
    price: o.price,
    down,
    financed,
    count: o.count,
    installment,
    cashback,
    cardanoBonus,
    total,
    pctOfPrice: o.price ? (total / o.price) * 100 : 0,
    netCost: o.price - total,
  };
}

/** Interest a revolving card would charge to spread `principal` over `months` at `apr`. */
export function cardInterest(principal: number, months: number, apr: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = apr / 12;
  if (r === 0) return 0;
  const payment = (principal * r) / (1 - (1 + r) ** -months);
  return Math.round((payment * months - principal) * 100) / 100;
}

export type Economics = {
  merchantFee: number;
  cashback: number;
  treasury: number;
  pool: number;
  /** Merchant receives today. */
  merchantGets: number;
};

/** Where the merchant fee of one purchase goes. */
export function purchaseEconomics(price: number, feeBps: number, cashback: number): Economics {
  const merchantFee = Math.round(price * feeBps) / 10_000;
  const treasury = Math.round(merchantFee * TREASURY_SHARE * 100) / 100;
  const paid = Math.min(cashback, Math.max(0, merchantFee - treasury));
  return { merchantFee, cashback: paid, treasury, pool: Math.max(0, Math.round((merchantFee - treasury - paid) * 100) / 100), merchantGets: price - merchantFee };
}

/** Basis points as a percent label: 125 → "1.25%". */
export const bpsLabel = (bps: number) => `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : bps % 10 === 0 ? 1 : 2)}%`;

/** Minimum down payment of a level, in percent. */
export const minDownPct = (level: number) => Number(downPaymentBps(level)) / 100;

// ------------------------------------------------------------------ ledger

export type RewardKind = "cashback" | "cardano" | "redeem";

export type RewardEntry = {
  id: string;
  kind: RewardKind;
  at: number;
  /** Positive when earned, negative when redeemed. */
  amount: number;
  title: string;
  detail?: string;
  bps?: number;
  txHash?: string;
};

export type RewardsState = { entries: RewardEntry[]; streak: number; best: number };

const KEY = "fundora.rewards";
const EMPTY: RewardsState = { entries: [], streak: 0, best: 0 };

export function loadRewards(owner: string | null): RewardsState {
  if (!owner || typeof localStorage === "undefined") return EMPTY;
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(`${KEY}.${owner}`) ?? "null") as RewardsState | null) };
  } catch {
    return EMPTY;
  }
}

export function saveRewards(owner: string, s: RewardsState) {
  localStorage.setItem(`${KEY}.${owner}`, JSON.stringify({ ...s, entries: s.entries.slice(0, 200) }));
}

export const balanceOf = (s: RewardsState) => Math.round(s.entries.reduce((a, e) => a + e.amount, 0) * 100) / 100;
/** Whole cents that can be redeemed now (balance is already in cents; the epsilon avoids 1.16 * 100 = 115.999…). */
export const redeemableOf = (s: RewardsState) => Math.max(0, Math.floor(balanceOf(s) * 100 + 1e-6) / 100);
export const lifetimeOf = (s: RewardsState) => Math.round(s.entries.filter((e) => e.amount > 0).reduce((a, e) => a + e.amount, 0) * 100) / 100;

/** Record an installment payment: on time it earns and extends the streak; late it resets the streak. */
export function recordPayment(s: RewardsState, p: { cashback: PaymentCashback; title: string; detail?: string; txHash: string; at: number }): RewardsState {
  if (!p.cashback.onTime) return { ...s, streak: 0 };
  const streak = s.streak + 1;
  const entry: RewardEntry = {
    id: `${p.txHash}-cb`,
    kind: "cashback",
    at: p.at,
    amount: p.cashback.amount,
    title: p.title,
    detail: p.detail,
    bps: p.cashback.totalBps,
    txHash: p.txHash,
  };
  return { entries: p.cashback.amount > 0 ? [entry, ...s.entries] : s.entries, streak, best: Math.max(s.best, streak) };
}

export function recordEntry(s: RewardsState, e: RewardEntry): RewardsState {
  return { ...s, entries: [e, ...s.entries] };
}

/** A short, stable referral code for a wallet. */
export const referralCode = (owner: string) => `FND-${owner.slice(0, 6).toUpperCase()}`;

export const kindLabel = (k: RewardKind) => (k === "redeem" ? tt("Canje a fUSD") : k === "cardano" ? tt("Bono Cardano") : tt("Cashback"));
