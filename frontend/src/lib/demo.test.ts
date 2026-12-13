import { beforeEach, describe, expect, it } from "vitest";

import { lineLimit, minDownPayment, parseUnits } from "fundora-off-chain";

// The demo ledger runs in the browser; give it a localStorage.
const memory = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
  },
});

const { DemoLedger, DEMO_KEY, DEMO_LP, DEMO_STABLE } = await import("./demo");
const { loadPolicies } = await import("./insurance");


describe("demo ledger", () => {
  let ledger: InstanceType<typeof DemoLedger>;
  beforeEach(() => {
    memory.clear();
    ledger = new DemoLedger(() => {});
  });

  it("starts from a Plata buyer with three purchases and a car policy", () => {
    const s = ledger.snapshot();
    expect(s.profile?.profile.level).toBe(3);
    expect(s.plans).toHaveLength(4);
    const policies = loadPolicies(DEMO_KEY);
    expect(policies).toHaveLength(1);
    expect(s.plans.some((p) => p.plan.planId === policies[0]!.planId)).toBe(true);
    expect(s.balance[DEMO_STABLE]).toBe(parseUnits("1250"));
  });

  it("refuses a down payment below the level minimum", async () => {
    const price = parseUnits("100");
    const below = minDownPayment(3, price) - parseUnits("1");
    await expect(ledger.purchase({ merchantId: "techstore", price, downPayment: below })).rejects.toThrow(/mínimo/);
  });

  it("refuses a purchase over the available line", async () => {
    const s = ledger.snapshot();
    const available = lineLimit("main", 3) - s.profile!.profile.usedMain;
    const price = (available + parseUnits("10")) * 2n; // minimum 50% down leaves the principal over the line
    await expect(ledger.purchase({ merchantId: "techstore", price })).rejects.toThrow(/línea/);
  });

  it("finances a purchase: down payment out, principal booked, points earned", async () => {
    const before = ledger.snapshot();
    const price = parseUnits("200");
    const { built, plan } = await ledger.purchase({ merchantId: "modaurbana", price });
    await built.submit();
    const after = ledger.snapshot();
    expect(after.plans).toHaveLength(5);
    expect(after.balance[DEMO_STABLE]).toBe(before.balance[DEMO_STABLE]! - plan.downPayment);
    expect(after.pool!.state.outstanding).toBe(before.pool!.state.outstanding + plan.principal);
    expect(after.profile!.profile.points).toBe(before.profile!.profile.points + plan.downPayment / 1_000_000n);
  });

  it("pays on time for points, late with a 5% fee and a level down", async () => {
    const plan = () => ledger.snapshot().plans.find((p) => p.plan.installmentsPaid === 0)!;
    const first = plan();
    const onTime = await ledger.pay(first.utxo);
    expect(onTime.onTime).toBe(true);
    await onTime.built.submit();
    const level = ledger.snapshot().profile!.profile.level;

    ledger.advance(60);
    const late = ledger.snapshot().plans.find((p) => p.utxo.input.txHash === first.utxo.input.txHash)!;
    const due = late.plan.installment;
    const paid = await ledger.pay(late.utxo);
    expect(paid.onTime).toBe(false);
    expect(paid.amount).toBe(due + (due * 500n) / 10_000n);
    await paid.built.submit();
    const profile = ledger.snapshot().profile!.profile;
    expect(profile.level).toBe(Math.max(1, level - 1));
    expect(profile.latePayments).toBe(1n);
  });

  it("mints and burns fLP at the pool's share price", async () => {
    const before = ledger.snapshot();
    const dep = await ledger.deposit(parseUnits("100"));
    await dep.built.submit();
    const mid = ledger.snapshot();
    expect(mid.balance[DEMO_LP]).toBe(before.balance[DEMO_LP]! + dep.shares);
    const wd = await ledger.withdraw(dep.shares);
    await wd.built.submit();
    // Round trip at the same share price returns the deposit, less rounding.
    expect(parseUnits("100") - wd.amount).toBeLessThanOrEqual(2n);
  });

  it("deducts realistic ADA network fees on committed transactions", async () => {
    const beforeAda = ledger.snapshot().balance.lovelace!;
    const tx = await ledger.faucet(parseUnits("100"));
    await tx.submit();
    const afterAda = ledger.snapshot().balance.lovelace!;
    expect(afterAda).toBeLessThan(beforeAda);
  });
});
