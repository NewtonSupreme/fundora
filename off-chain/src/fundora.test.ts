import { deserializeAddress } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { freshProfile, type Plan, planTokenName } from "./data.js";
import {
  type FundoraDeployment,
  fundoraScripts,
  fusdScript,
  nextDueAmount,
  planSchedule,
  planStatus,
  profileAfterPayment,
} from "./fundora.js";
import { UNIT } from "./levels.js";

const BUYER = "b0".repeat(28);
const DAY = 86_400_000;

const DEPLOYMENT: FundoraDeployment = {
  network: "preprod",
  settings: { seedUtxo: { txHash: "11".repeat(32), outputIndex: 0 }, authKeyHash: "ad".repeat(28), applyDelay: 0 },
  poolSeed: { txHash: "22".repeat(32), outputIndex: 1 },
  stable: { policyId: fusdScript().policyId, tokenName: "66555344" },
};

const plan = (over: Partial<Plan> = {}): Plan => ({
  planId: planTokenName({ txHash: "33".repeat(32), outputIndex: 0 }),
  buyer: BUYER,
  merchantId: "74656368",
  line: "main",
  price: 100n * UNIT,
  downPayment: 60n * UNIT,
  principal: 40n * UNIT,
  remaining: 40n * UNIT,
  installment: 13_333_333n,
  installmentsTotal: 3,
  installmentsPaid: 0,
  intervalMs: BigInt(14 * DAY),
  nextDue: 1_000n * BigInt(DAY),
  graceMs: BigInt(3 * DAY),
  lateFeeBps: 500n,
  ...over,
});

describe("Fundora script", () => {
  it("derives the fUSD policy id the blueprint states", async () => {
    const { bundledBlueprint } = await import("./blueprint.generated.js");
    const fusd = bundledBlueprint!.validators.find((v) => v.title === "fusd.fusd.mint")!;
    expect(fusdScript().policyId).toBe(fusd.hash);
  });

  it("is parameterised by the deployment and lives at an enterprise script address", () => {
    const s = fundoraScripts(DEPLOYMENT, 0);
    expect(s.policyId).toMatch(/^[0-9a-f]{56}$/);
    const a = deserializeAddress(s.address);
    expect(a.scriptHash).toBe(s.policyId);
    expect(a.stakeCredentialHash).toBe("");
    expect(a.stakeScriptCredentialHash).toBe("");
    const other = fundoraScripts({ ...DEPLOYMENT, poolSeed: { ...DEPLOYMENT.poolSeed, outputIndex: 2 } }, 0);
    expect(other.policyId).not.toBe(s.policyId);
  });
});

describe("plan schedule", () => {
  it("lists every installment, the last taking the rest", () => {
    const rows = planSchedule(plan());
    expect(rows.map((r) => r.amount)).toEqual([13_333_333n, 13_333_333n, 13_333_334n]);
    expect(rows[1]!.dueAt - rows[0]!.dueAt).toBe(14 * DAY);
    expect(nextDueAmount(plan({ installmentsPaid: 2, remaining: 13_333_334n }))).toBe(13_333_334n);
  });

  it("moves from current to grace to late to default", () => {
    const p = plan();
    const due = Number(p.nextDue);
    expect(planStatus(p, due)).toBe("current");
    expect(planStatus(p, due + DAY)).toBe("grace");
    expect(planStatus(p, due + 4 * DAY)).toBe("late");
    expect(planStatus(p, due + 29 * DAY)).toBe("default");
  });
});

describe("paying an installment", () => {
  const profile = { ...freshProfile(BUYER), level: 2, points: 150n, usedMain: 40n * UNIT, activePlans: 1n };

  it("on time frees the line and earns two points per fUSD", () => {
    const next = profileAfterPayment(profile, plan(), true);
    expect(next.usedMain).toBe(40n * UNIT - 13_333_333n);
    expect(next.points).toBe(150n + 26n);
    expect(next.level).toBe(2);
    expect(next.activePlans).toBe(1n);
  });

  it("late costs a level and resets points to its threshold", () => {
    const next = profileAfterPayment(profile, plan(), false);
    expect(next.level).toBe(1);
    expect(next.points).toBe(0n);
    expect(next.latePayments).toBe(1n);
  });

  it("the last one closes the plan", () => {
    const last = plan({ installmentsPaid: 2, remaining: 13_333_334n });
    expect(profileAfterPayment(profile, last, true).activePlans).toBe(0n);
  });
});
