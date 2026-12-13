import { LEVELS } from "fundora-off-chain";

export const MIN_LOAN_USD = 50;
export const MAX_LOAN_USD = 5000;
const VOUCHER_HOURS = 24;
const STORAGE_KEY = "fundora.loans.v1";

export type LoanVoucher = {
  amount: string;
  installments: number;
  sender: string;
  note: string;
  mode: "demo" | "live";
  reference: string;
  expiresAt: number;
};

export type LoanRecord = {
  id: string;
  kind: "self" | "qr_sent" | "qr_claimed";
  amount: string;
  installments: number;
  note: string;
  sender?: string;
  reference: string;
  txHash?: string;
  createdAt: number;
  claimed?: boolean;
};

export function loanLimitForLevel(levelIndex: number): number {
  const clamped = Math.max(0, Math.min(LEVELS.length - 1, Math.floor(levelIndex)));
  const mainLimitUsd = Math.floor(Number(LEVELS[clamped]!.mainLimit) / 1_000_000);
  return Math.max(MIN_LOAN_USD, mainLimitUsd);
}

export function loanInstallmentOptions(levelIndex: number): number[] {
  if (levelIndex >= 3) return [3, 4, 6];
  if (levelIndex >= 1) return [3, 4];
  return [3];
}

export function validLoanAmount(input: string, maxUsd = MAX_LOAN_USD): string | null {
  const cleaned = input.trim().replace(",", ".");
  if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < MIN_LOAN_USD || num > maxUsd) return null;
  return num.toFixed(2);
}

export function loanQuote(amountUsd: number, installmentsCount: number) {
  const safeCount = Math.max(1, Math.floor(installmentsCount));
  const perInstallment = amountUsd / safeCount;
  return {
    amountUsd,
    installments: safeCount,
    perInstallment,
    interestUsd: 0,
    totalUsd: amountUsd,
    daysBetween: 15,
  };
}

export function loanVoucherLink(
  options: {
    amount: string;
    installments: number;
    sender?: string;
    note?: string;
    demo?: boolean;
    reference?: string;
    expiresAt?: number;
  },
  origin = window.location.origin,
  pathname = window.location.pathname,
): { url: string; voucher: LoanVoucher } {
  const amount = validLoanAmount(options.amount) ?? MIN_LOAN_USD.toFixed(2);
  const installments = [3, 4, 6].includes(options.installments) ? options.installments : 3;
  const sender = (options.sender || "FundOra").trim().slice(0, 48);
  const note = (options.note || "").trim().slice(0, 100);
  const mode: "demo" | "live" = options.demo ? "demo" : "live";
  const reference = options.reference || crypto.randomUUID().slice(0, 8).toUpperCase();
  const expiresAt = options.expiresAt || Date.now() + VOUCHER_HOURS * 3_600_000;

  const url = new URL(pathname, origin);
  const params = new URLSearchParams({
    reclamar: reference,
    a: amount,
    c: String(installments),
    from: sender,
    mode,
    exp: String(expiresAt),
  });
  if (note) params.set("d", note);
  url.hash = `/prestamos?${params}`;

  return {
    url: url.toString(),
    voucher: { amount, installments, sender, note, mode, reference, expiresAt },
  };
}

export function readLoanVoucher(input: string, origin = window.location.origin, now = Date.now()): LoanVoucher | null {
  if (!input.trim() || input.length > 1800) return null;
  let params: URLSearchParams;
  if (input.trim().startsWith("reclamar=") || input.trim().startsWith("?reclamar=")) {
    params = new URLSearchParams(input.trim().replace(/^\?/, ""));
  } else {
    let url: URL;
    try {
      url = new URL(input.trim(), origin);
    } catch {
      return null;
    }
    if (url.origin !== origin || !url.hash.startsWith("#/prestamos?")) return null;
    params = new URLSearchParams(url.hash.slice("#/prestamos?".length));
  }

  const reference = params.get("reclamar") ?? "";
  if (!/^[A-F\d]{8}$/.test(reference)) return null;
  const amount = validLoanAmount(params.get("a") ?? "");
  if (!amount) return null;
  const installments = Number(params.get("c") ?? "3");
  if (![3, 4, 6].includes(installments)) return null;
  const modeParam = params.get("mode");
  if (modeParam !== "demo" && modeParam !== "live") return null;
  const expiresAt = Number(params.get("exp") ?? "0");
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) return null;

  return {
    amount,
    installments,
    sender: (params.get("from") ?? "FundOra").slice(0, 48),
    note: (params.get("d") ?? "").slice(0, 100),
    mode: modeParam,
    reference,
    expiresAt,
  };
}

export function loadLoanRecords(): LoanRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LoanRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLoanRecord(record: LoanRecord): LoanRecord[] {
  const list = [record, ...loadLoanRecords().filter((r) => r.id !== record.id)].slice(0, 20);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore quota errors */
  }
  return list;
}
