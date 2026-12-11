import { describe, expect, it } from "vitest";

import { convert, METHODS, money, parseRates, payQuote, type Rates } from "./payments";

const rates: Rates = { vesPerUsd: 900, usdPerAda: 0.5, adaChange24h: null, updatedAt: 0, source: "reference" };

describe("payQuote", () => {
  it("pays fUSD one to one, with no fee", () => {
    const q = payQuote("fusd", 114.5, rates);
    expect(q.pay).toBe(114.5);
    expect(q.feeUsd).toBe(0);
    expect(q.toContract).toBe(114.5);
  });

  it("swaps ADA with the pool fee, the batcher fee and a slippage cap", () => {
    const q = payQuote("ada", 100, rates);
    // (100 + 0.3%) / 0.5 + 1 ADA batcher = 201.6 ADA
    expect(q.pay).toBe(201.6);
    expect(q.payMax).toBeCloseTo(201.6 * 1.01, 2);
    expect(q.feeUsd).toBe(0.8);
  });

  it("charges bolívares at the BCV rate plus the on-ramp fee", () => {
    const q = payQuote("pagomovil", 100, rates);
    expect(q.pay).toBe(90_900); // 101 USD × 900
    expect(q.currency).toBe("VES");
    expect(q.rateLabel).toContain("900.00");
  });

  it("adds the card processor's percentage and fixed fee", () => {
    const q = payQuote("card", 100, rates);
    expect(q.pay).toBe(103.8);
    expect(q.feeUsd).toBe(3.8);
  });

  it("keeps cash free and in-store only", () => {
    const q = payQuote("cash", 50, rates);
    expect(q.pay).toBe(50);
    expect(q.method.inStore).toBe(true);
  });

  it("marks only fUSD as live on preprod", () => {
    expect(METHODS.filter((m) => m.live).map((m) => m.id)).toEqual(["fusd"]);
  });
});

describe("rates", () => {
  it("converts between dollars, bolívares and ADA", () => {
    expect(convert(10, "USD", rates)).toEqual({ usd: 10, ves: 9000, ada: 20 });
    expect(convert(9000, "VES", rates).usd).toBe(10);
    expect(convert(20, "ADA", rates).ves).toBe(9000);
  });

  it("parses the public APIs and rejects unexpected shapes", () => {
    const r = parseRates({ promedio: 939.32 }, { cardano: { usd: 0.126, usd_24h_change: -1.5 } }, 42);
    expect(r).toMatchObject({ vesPerUsd: 939.32, usdPerAda: 0.126, adaChange24h: -1.5, source: "live", updatedAt: 42 });
    expect(parseRates({ promedio: null }, { cardano: { usd: 0.1 } }, 0)).toBeNull();
    expect(parseRates({ promedio: 900 }, {}, 0)).toBeNull();
  });

  it("formats each currency", () => {
    expect(money(107554.2, "VES")).toBe("Bs 107,554.20");
    expect(money(912.4, "ADA")).toBe("₳ 912.40");
    expect(money(114.5, "USDM")).toBe("114.50 USDM");
  });
});
