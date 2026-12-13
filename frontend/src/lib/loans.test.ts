import { describe, expect, it } from "vitest";
import { loanInstallmentOptions, loanLimitForLevel, loanQuote, loanVoucherLink, MIN_LOAN_USD, readLoanVoucher, validLoanAmount } from "./loans";

describe("loans", () => {
  it("scales loan limits by level starting at $50", () => {
    expect(loanLimitForLevel(0)).toBeGreaterThanOrEqual(MIN_LOAN_USD);
    expect(loanLimitForLevel(3)).toBeGreaterThan(loanLimitForLevel(0));
    expect(loanLimitForLevel(5)).toBeGreaterThan(loanLimitForLevel(3));
    expect(loanInstallmentOptions(0)).toEqual([3]);
    expect(loanInstallmentOptions(4)).toEqual([3, 4, 6]);
  });

  it("validates minimum $50 loan amount and calculates zero-interest installments", () => {
    expect(validLoanAmount("49.99")).toBeNull();
    expect(validLoanAmount("50")).toBe("50.00");
    expect(validLoanAmount("150.5")).toBe("150.50");
    const q = loanQuote(150, 3);
    expect(q.perInstallment).toBe(50);
    expect(q.interestUsd).toBe(0);
  });

  it("encodes and decodes QR loan voucher links and rejects expired links", () => {
    const now = 1_750_000_000_000;
    const { url, voucher } = loanVoucherLink(
      { amount: "75", installments: 3, sender: "Carlos", note: "Para tu compra", demo: true, reference: "AB12CD34", expiresAt: now + 60_000 },
      "https://fundora.example",
      "/",
    );
    const parsed = readLoanVoucher(url, "https://fundora.example", now);
    expect(parsed).toEqual(voucher);
    expect(readLoanVoucher(url, "https://fundora.example", now + 120_000)).toBeNull();
  });
});
