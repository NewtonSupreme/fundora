import { describe, expect, it } from "vitest";

import {
  dailyLimit,
  demote,
  formatUnits,
  LEVELS,
  levelForPoints,
  mainLimit,
  minDownPayment,
  parseUnits,
  quote,
  UNIT,
} from "./levels.js";

describe("Fundora Club levels (mirror of on-chain/lib/fundora/levels.ak)", () => {
  it("has six tiers, each with a larger line and a smaller down payment", () => {
    expect(LEVELS).toHaveLength(6);
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i]!.mainLimit).toBeGreaterThan(LEVELS[i - 1]!.mainLimit);
      expect(LEVELS[i]!.downPaymentBps).toBeLessThanOrEqual(LEVELS[i - 1]!.downPaymentBps);
    }
  });

  it("gives a daily line of a third of the main line", () => {
    expect(mainLimit(1)).toBe(100n * UNIT);
    expect(dailyLimit(3)).toBe((500n * UNIT) / 3n);
  });

  it("promotes by points and demotes one level, never below 1", () => {
    expect(levelForPoints(0)).toBe(1);
    expect(levelForPoints(99)).toBe(1);
    expect(levelForPoints(100)).toBe(2);
    expect(levelForPoints(3_000)).toBe(6);
    expect(demote(1)).toBe(1);
    expect(demote(5)).toBe(4);
  });

  it("rounds the minimum down payment up", () => {
    expect(minDownPayment(1, 100n * UNIT)).toBe(60n * UNIT);
    expect(minDownPayment(1, 1n)).toBe(1n);
  });

  it("quotes a level-1 purchase like the validator checks it", () => {
    const q = quote(1, 150n * UNIT, 400);
    expect(q.downPayment).toBe(90n * UNIT);
    expect(q.principal).toBe(60n * UNIT);
    expect(q.installments).toBe(3);
    expect(q.installment).toBe(20n * UNIT);
    expect(q.merchantFee).toBe(6n * UNIT);
    expect(q.poolPayout).toBe(54n * UNIT);
    expect(q.points).toBe(90n);
  });

  it("puts the rounding rest on the last installment", () => {
    const q = quote(5, 100n * UNIT + 1n, 300);
    expect(q.installment * BigInt(q.installments - 1) + q.lastInstallment).toBe(q.principal);
  });

  it("formats and parses fUSD amounts", () => {
    expect(parseUnits("12.5")).toBe(12_500_000n);
    expect(parseUnits("1,000")).toBe(1_000n * UNIT);
    expect(formatUnits(1_234_560_000n)).toBe("1,234.56");
  });
});
