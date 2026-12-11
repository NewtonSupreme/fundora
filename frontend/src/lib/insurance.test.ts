import { type Plan, UNIT } from "fundora-off-chain";
import { describe, expect, it } from "vitest";

import {
  insurerById,
  insurerOption,
  INSURERS,
  issuePolicy,
  policyNumber,
  policyState,
  quoteAccidents,
  quoteFuneral,
  quoteHealth,
  quoteHome,
  quoteLife,
  quoteVehicle,
  usdUnits,
} from "./insurance";

const DAY = 86_400_000;
const car = { type: "auto" as const, brand: "Toyota", model: "Corolla", year: 2021, value: 18_000, use: "particular" as const };
const byTier = <T extends { tier: string }>(xs: T[], tier: string) => xs.find((x) => x.tier === tier)!;

describe("vehicle quotes", () => {
  it("prices RCV flat and the physical covers on the vehicle's value", () => {
    const q = quoteVehicle(car, 2026);
    expect(byTier(q, "rcv").premium).toBe(usdUnits(48));
    // 5 years old: age factor 1.1; 1.4% and 3.6% of $18,000.
    expect(byTier(q, "perdida-total").premium).toBe(usdUnits(48 + 18_000 * 0.014 * 1.1));
    expect(byTier(q, "amplia").premium).toBe(usdUnits(48 + 18_000 * 0.036 * 1.1));
    expect(byTier(q, "amplia").deductible).toBe(usdUnits(360));
    expect(q.every((o) => o.available)).toBe(true);
  });

  it("orders the tiers by premium", () => {
    const [rcv, total, amplia] = quoteVehicle(car, 2026);
    expect(rcv!.premium < total!.premium && total!.premium < amplia!.premium).toBe(true);
  });

  it("charges more for work use", () => {
    const work = quoteVehicle({ ...car, use: "trabajo" }, 2026);
    expect(byTier(work, "rcv").premium).toBe(usdUnits(48 * 1.35));
  });

  it("stops offering physical covers on old vehicles", () => {
    const old = quoteVehicle({ ...car, year: 2010 }, 2026);
    expect(byTier(old, "amplia").available).toBe(false);
    expect(byTier(old, "perdida-total").available).toBe(true);
    expect(byTier(old, "perdida-total").recommended).toBe(true);
    const ancient = quoteVehicle({ ...car, year: 2000 }, 2026);
    expect(byTier(ancient, "perdida-total").available).toBe(false);
    expect(byTier(ancient, "rcv").available).toBe(true);
  });

  it("clamps the declared value to the line's limits", () => {
    const q = quoteVehicle({ ...car, value: 1_000_000 }, 2026);
    expect(byTier(q, "amplia").sumInsured).toBe(usdUnits(80_000));
  });
});

describe("people and home quotes", () => {
  it("prices health by age band and family size", () => {
    const solo = quoteHealth({ age: 40, dependents: 0 });
    expect(byTier(solo, "esencial").premium).toBe(usdUnits(22 * 12));
    const family = quoteHealth({ age: 40, dependents: 2 });
    expect(byTier(family, "esencial").premium).toBe(usdUnits((22 + 2 * 14 * 0.85) * 12));
    expect(quoteHealth({ age: 80, dependents: 0 }).every((o) => !o.available)).toBe(true);
  });

  it("prices life per thousand insured", () => {
    const q = quoteLife(35);
    expect(q.map((o) => o.premium)).toEqual([usdUnits(16), usdUnits(40), usdUnits(80)]);
    expect(quoteLife(71).every((o) => !o.available)).toBe(true);
  });

  it("loads accidents for field work and funeral per member", () => {
    expect(quoteAccidents(30, "campo")[0]!.premium).toBe(usdUnits(42));
    expect(quoteFuneral(4)[0]!.premium).toBe(usdUnits(3.5 * 4 * 12));
  });

  it("prices home on building and contents, with a minimum", () => {
    const q = quoteHome({ type: "apartamento", building: 60_000, contents: 10_000 });
    expect(q[0]!.premium).toBe(usdUnits(60_000 * 0.0016 + 10_000 * 0.0035));
    expect(quoteHome({ type: "casa", building: 5_000, contents: 0 })[0]!.premium).toBe(usdUnits(45));
  });
});

describe("policies", () => {
  const draft = { kind: "auto" as const, tier: "rcv", name: "RCV", insured: "Toyota Corolla 2021", premium: usdUnits(48), sumInsured: usdUnits(6_000), deductible: 0n, coverages: [] };
  const plan = (nextDue: number, paid = 0) =>
    ({ installmentsPaid: paid, installmentsTotal: 3, nextDue: BigInt(nextDue), graceMs: BigInt(3 * DAY) }) as unknown as Plan;

  it("numbers policies by line and month", () => {
    expect(policyNumber("auto", Date.UTC(2026, 11, 15), 12345)).toBe("ESC-AUT-2612-12345");
  });

  it("runs for a year from issue", () => {
    const at = Date.UTC(2026, 0, 31);
    const p = issuePolicy(draft, "plan1", at);
    expect(p.planId).toBe("plan1");
    expect(p.endsAt - p.issuedAt).toBeGreaterThanOrEqual(365 * DAY);
  });

  it("follows the plan: in force, grace, suspended, cancelled, paid, expired", () => {
    const now = Date.UTC(2026, 5, 1);
    const p = issuePolicy(draft, "plan1", now - 30 * DAY);
    expect(policyState(p, plan(now + DAY), now)).toBe("vigente");
    expect(policyState(p, plan(now - DAY), now)).toBe("gracia");
    expect(policyState(p, plan(now - 5 * DAY), now)).toBe("suspendida");
    expect(policyState(p, plan(now - 40 * DAY), now)).toBe("anulada");
    expect(policyState(p, undefined, now)).toBe("pagada");
    expect(policyState(p, undefined, now, true)).toBe("anulada");
    expect(policyState(p, undefined, now + 400 * DAY)).toBe("vencida");
  });

  it("works in the stablecoin's base units", () => {
    expect(usdUnits(1.5)).toBe(UNIT + UNIT / 2n);
  });
});

describe("insurers", () => {
  const base = quoteVehicle({ type: "auto", brand: "Toyota", model: "Corolla", year: 2021, value: 14_000, use: "particular" }, 2026);
  const amplia = base.find((o) => o.tier === "amplia")!;

  it("prices the same cover differently per insurer", () => {
    const [escudo, ceiba, brujula] = INSURERS.map((i) => insurerOption(amplia, i));
    expect(escudo!.premium).toBe(amplia.premium);
    expect(ceiba!.premium < escudo!.premium).toBe(true);
    expect(brujula!.premium > escudo!.premium).toBe(true);
    expect(ceiba!.deductible > escudo!.deductible).toBe(true);
    expect(brujula!.deductible < escudo!.deductible).toBe(true);
  });

  it("numbers each policy with its insurer's code", () => {
    const draft = { kind: "auto" as const, tier: "amplia", name: "Amplia", insured: "Corolla", premium: amplia.premium, sumInsured: amplia.sumInsured, deductible: amplia.deductible, coverages: [] };
    expect(issuePolicy({ ...draft, insurerId: "brujulaseguros" }, "plan").number).toMatch(/^BRU-AUT-/);
    expect(issuePolicy(draft, "plan").number).toMatch(/^ESC-AUT-/);
    expect(insurerById("nope").id).toBe("escudoseguros");
  });
});
