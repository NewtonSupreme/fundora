import type { Plan } from "fundora-off-chain";
import { describe, expect, it } from "vitest";

import {
  balanceOf,
  redeemableOf,
  cardInterest,
  cashbackOn,
  cashbackRate,
  DAY_MS,
  lifetimeOf,
  MAX_CASHBACK_BPS,
  nextStreakStep,
  paymentCashback,
  projectPurchase,
  purchaseEconomics,
  recordEntry,
  recordPayment,
  type RewardsState,
  streakMultiplier,
} from "./rewards";

const plan = (nextDue: number): Plan => ({
  planId: "p1",
  buyer: "b",
  merchantId: "74656368",
  line: "main",
  price: 300_000_000n,
  downPayment: 150_000_000n,
  principal: 150_000_000n,
  remaining: 150_000_000n,
  installment: 50_000_000n,
  installmentsTotal: 3,
  installmentsPaid: 0,
  intervalMs: BigInt(14 * DAY_MS),
  nextDue: BigInt(nextDue),
  graceMs: BigInt(3 * DAY_MS),
  lateFeeBps: 500n,
});

describe("cashback rate", () => {
  it("grows with the level", () => {
    expect(cashbackRate({ level: 1 }).totalBps).toBe(50);
    expect(cashbackRate({ level: 6 }).totalBps).toBe(200);
  });

  it("adds the early and merchant boosts, then multiplies by the streak", () => {
    const r = cashbackRate({ level: 3, early: true, merchantId: "farmaciasalud", streak: 6 });
    expect(r.baseBps + r.earlyBps + r.boostBps).toBe(100 + 50 + 100);
    expect(r.multiplier).toBe(1.5);
    expect(r.totalBps).toBe(375);
  });

  it("never pays more than the cap", () => {
    const r = cashbackRate({ level: 6, early: true, merchantId: "techstore", streak: 12 });
    expect(r.totalBps).toBe(MAX_CASHBACK_BPS);
    expect(r.capped).toBe(true);
  });

  it("steps the streak multiplier at 3, 6 and 12", () => {
    expect([0, 2, 3, 5, 6, 11, 12, 40].map(streakMultiplier)).toEqual([1, 1, 1.2, 1.2, 1.5, 1.5, 2, 2]);
    expect(nextStreakStep(4)).toEqual({ left: 2, multiplier: 1.5 });
    expect(nextStreakStep(12)).toBeNull();
  });

  it("rounds cashback down to the cent", () => {
    expect(cashbackOn(33.33, 75)).toBe(0.24);
  });
});

describe("paying an installment", () => {
  const now = 1_000 * DAY_MS;

  it("earns cashback before the due date, and more when early", () => {
    const onTime = paymentCashback(plan(now + DAY_MS), 50_000_000n, 2, 0, "casahogar", now);
    expect(onTime.onTime).toBe(true);
    expect(onTime.amount).toBe(0.37); // 0.75% of $50
    const early = paymentCashback(plan(now + 5 * DAY_MS), 50_000_000n, 2, 0, "casahogar", now);
    expect(early.amount).toBe(0.62); // 1.25% of $50
  });

  it("still counts the grace days as on time, but not later", () => {
    expect(paymentCashback(plan(now - DAY_MS), 50_000_000n, 1, 0, "x", now).onTime).toBe(true);
    const late = paymentCashback(plan(now - 5 * DAY_MS), 50_000_000n, 1, 0, "x", now);
    expect(late.onTime).toBe(false);
    expect(late.amount).toBe(0);
  });

  it("extends the streak on time and resets it when late", () => {
    const s0: RewardsState = { entries: [], streak: 5, best: 5 };
    const on = recordPayment(s0, { cashback: paymentCashback(plan(now + DAY_MS), 50_000_000n, 1, 5, "x", now), title: "t", txHash: "h", at: now });
    expect(on.streak).toBe(6);
    expect(on.best).toBe(6);
    expect(on.entries).toHaveLength(1);
    const off = recordPayment(on, { cashback: paymentCashback(plan(now - 9 * DAY_MS), 50_000_000n, 1, 6, "x", now), title: "t", txHash: "h2", at: now });
    expect(off.streak).toBe(0);
    expect(off.best).toBe(6);
  });

  it("keeps a balance that redemptions reduce", () => {
    let s: RewardsState = { entries: [], streak: 0, best: 0 };
    s = recordEntry(s, { id: "a", kind: "cashback", at: 1, amount: 1.25, title: "a" });
    s = recordEntry(s, { id: "b", kind: "cardano", at: 2, amount: 0.5, title: "b" });
    s = recordEntry(s, { id: "c", kind: "redeem", at: 3, amount: -1.5, title: "c" });
    expect(balanceOf(s)).toBe(0.25);
    expect(lifetimeOf(s)).toBe(1.75);
  });
});

describe("projections", () => {
  it("adds up the cashback of every installment, with the streak growing", () => {
    const p = projectPurchase({ price: 600, downPct: 50, count: 3, level: 1, streak: 2 });
    expect(p.down).toBe(300);
    expect(p.installment).toBe(100);
    // streak 2 → x1, then 3 and 4 → x1.2: 0.50 + 0.60 + 0.60
    expect(p.cashback).toBe(1.7);
    expect(p.netCost).toBeCloseTo(598.3, 2);
  });

  it("adds the Cardano bonus on the down payment", () => {
    const p = projectPurchase({ price: 600, downPct: 50, count: 3, level: 1, cardanoDown: true });
    expect(p.cardanoBonus).toBe(1.5);
  });

  it("prices the interest a card would charge", () => {
    expect(cardInterest(1000, 12, 0)).toBe(0);
    expect(cardInterest(1000, 12, 0.24)).toBeCloseTo(134.72, 1);
  });

  it("splits the merchant fee between the pool, the cashback and Fundora", () => {
    const e = purchaseEconomics(1000, 400, 6);
    expect(e.merchantFee).toBe(40);
    expect(e.treasury).toBe(6);
    expect(e.cashback).toBe(6);
    expect(e.pool).toBe(28);
    expect(e.merchantGets).toBe(960);
  });
});

describe("redeeming", () => {
  it("redeems the whole cent balance despite float error", () => {
    let s = { entries: [], streak: 0, best: 0 } as Parameters<typeof recordEntry>[0];
    s = recordEntry(s, { id: "a", kind: "cashback", at: 1, amount: 1.16, title: "a" });
    expect(redeemableOf(s)).toBe(1.16);
    s = recordEntry(s, { id: "r", kind: "redeem", at: 2, amount: -redeemableOf(s), title: "r" });
    expect(balanceOf(s)).toBe(0);
  });
});
