import { pubKeyAddress, serializeAddressObj, serializeData } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import {
  datumToData,
  decodeDatum,
  type FundoraDatum,
  freshProfile,
  isPlanTokenName,
  merchantTokenName,
  MintRedeemer,
  planTokenName,
  profileTokenName,
  SpendRedeemer,
} from "./data.js";

const BUYER = "b0".repeat(28);
const PAYOUT_BASE =
  "addr_test1qre8lfddjujtjnjx40eha66wg3dermyudz59jdraa60eja2qrzw64tce0qn58faw4457hhkqcrhw4z5uc4ky4fzvwd4sv25yv8";
const PAYOUT_ENTERPRISE = serializeAddressObj(pubKeyAddress("e1".repeat(28)), 0);

const roundTrip = (d: FundoraDatum) => decodeDatum(serializeData(datumToData(d)), 0);

describe("token names", () => {
  it("names a plan after the profile UTxO it consumes, in 32 bytes", () => {
    const name = planTokenName({ txHash: "ab".repeat(32), outputIndex: 258 });
    expect(name).toBe("4c" + "ab".repeat(29) + "0102");
    expect(name.length).toBe(64);
    expect(isPlanTokenName(name)).toBe(true);
    expect(isPlanTokenName(profileTokenName(BUYER))).toBe(false);
  });

  it("prefixes profiles with P and merchants with M", () => {
    expect(profileTokenName(BUYER)).toBe("50" + BUYER);
    expect(merchantTokenName("74656368")).toBe("4d74656368");
  });
});

describe("datums round-trip through CBOR", () => {
  it("pool", () => {
    const d: FundoraDatum = { kind: "pool", pool: { totalShares: 5_000_000_000n, outstanding: 120_000_000n } };
    expect(roundTrip(d)).toEqual(d);
  });

  it.each([PAYOUT_BASE, PAYOUT_ENTERPRISE])("merchant with payout %s", (payout) => {
    const d: FundoraDatum = {
      kind: "merchant",
      merchant: { merchantId: "74656368", name: "Mercado Central ñ", line: "daily", feeBps: 300n, payout },
    };
    expect(roundTrip(d)).toEqual(d);
  });

  it("profile", () => {
    const d: FundoraDatum = { kind: "profile", profile: { ...freshProfile(BUYER), level: 4, points: 812n, frozen: true } };
    expect(roundTrip(d)).toEqual(d);
  });

  it("plan", () => {
    const d: FundoraDatum = {
      kind: "plan",
      plan: {
        planId: planTokenName({ txHash: "cd".repeat(32), outputIndex: 1 }),
        buyer: BUYER,
        merchantId: "74656368",
        line: "main",
        price: 300_000_000n,
        downPayment: 180_000_000n,
        principal: 120_000_000n,
        remaining: 80_000_000n,
        installment: 40_000_000n,
        installmentsTotal: 3,
        installmentsPaid: 1,
        intervalMs: 1_209_600_000n,
        nextDue: 1_766_000_000_000n,
        graceMs: 259_200_000n,
        lateFeeBps: 500n,
      },
    };
    expect(roundTrip(d)).toEqual(d);
  });
});

describe("redeemers follow the on-chain constructor order", () => {
  it("spend actions", () => {
    const order = ["Deposit", "Withdraw", "ViaPurchase", "ViaPlan", "Pay", "WriteOff", "AdminUpdate"] as const;
    order.forEach((k, i) => expect((SpendRedeemer[k] as { alternative: number }).alternative).toBe(i));
  });

  it("mint actions", () => {
    expect((MintRedeemer.InitPool as { alternative: number }).alternative).toBe(0);
    expect((MintRedeemer.RegisterMerchant("aa") as { alternative: number }).alternative).toBe(1);
    expect((MintRedeemer.OpenProfile(BUYER) as { alternative: number }).alternative).toBe(2);
    expect((MintRedeemer.OpenPlan as { alternative: number }).alternative).toBe(3);
    expect((MintRedeemer.AdminBurn as { alternative: number }).alternative).toBe(6);
  });
});
