import { describe, expect, it } from "vitest";

import { ageOn, attest, isAdult, maskPhone, preimage, requiredTier, sha256Hex, tierOf, validDocument, validEmail, validName, validPhone } from "./kyc";

describe("verification tiers", () => {
  it("maps Club levels to the tier they need", () => {
    expect([1, 2, 3, 4, 5, 6].map(requiredTier)).toEqual([1, 1, 1, 2, 2, 2]);
  });

  it("treats an expired verification as tier 0", async () => {
    const r = await attest("ab".repeat(28), 2, 1_000, "00");
    expect(tierOf(r, 2_000)).toBe(2);
    expect(tierOf(r, r.expires + 1)).toBe(0);
    expect(tierOf(null)).toBe(0);
  });
});

describe("attestation", () => {
  it("is the sha256 of the versioned preimage and stores no personal data", async () => {
    const kh = "cd".repeat(28);
    const r = await attest(kh, 1, 0, "n1");
    expect(r.attestation).toBe(await sha256Hex(preimage(kh, 1, r.expires, "n1")));
    expect(r.attestation).toMatch(/^[0-9a-f]{64}$/);
    expect(Object.keys(r).sort()).toEqual(["attestation", "expires", "provider", "tier", "verifiedAt"]);
  });

  it("changes with the wallet", async () => {
    const a = await attest("01".repeat(28), 1, 0, "n");
    const b = await attest("02".repeat(28), 1, 0, "n");
    expect(a.attestation).not.toBe(b.attestation);
  });
});

describe("input checks", () => {
  it("requires adults", () => {
    const now = new Date(2026, 11, 11);
    expect(ageOn("2008-12-11", now)).toBe(18);
    expect(ageOn("2008-12-12", now)).toBe(17);
    expect(isAdult("2008-12-12", now)).toBe(false);
    expect(isAdult("bad", now)).toBe(false);
  });

  it("validates names, emails, phones and documents", () => {
    expect(validName("Leandro Marquez")).toBe(true);
    expect(validName("José Ñúñez")).toBe(true);
    expect(validName("Leandro")).toBe(false);
    expect(validEmail("a@b.co")).toBe(true);
    expect(validEmail("a@b")).toBe(false);
    expect(validPhone("+58 412-555-1234")).toBe(true);
    expect(validPhone("123")).toBe(false);
    expect(maskPhone("+58 412 555 1234")).toBe("+58 ••• 1234");
    expect(validDocument("cedula", "V-12.345.678")).toBe(true);
    expect(validDocument("cedula", "X123")).toBe(false);
    expect(validDocument("pasaporte", "AB123456")).toBe(true);
  });
});
