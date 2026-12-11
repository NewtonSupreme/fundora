// The Fundora Club level table. This mirrors on-chain/lib/fundora/levels.ak
// exactly: the validators enforce it, this module lets wallets and frontends
// quote a purchase before building it. Amounts are stablecoin base units
// (6 decimals): 1 fUSD = 1_000_000n.

export const UNIT = 1_000_000n;
export const BPS = 10_000n;
export const MAX_LEVEL = 6;
/** A plan more than 28 days past due can be written off. */
export const DEFAULT_AFTER_MS = 2_419_200_000;

export type Line = "daily" | "main";

export type LevelInfo = {
  level: number;
  /** Club tier name. */
  name: string;
  /** Minimum down payment, basis points of the price. */
  downPaymentBps: bigint;
  installments: number;
  mainLimit: bigint;
  dailyLimit: bigint;
  /** Points needed to reach this level. */
  threshold: number;
};

const DOWN_BPS = [6000n, 5000n, 5000n, 4000n, 2500n, 2000n];
const INSTALLMENTS = [3, 3, 3, 4, 6, 6];
const MAIN_LIMIT = [100n, 250n, 500n, 1_000n, 2_500n, 5_000n].map((n) => n * UNIT);
const THRESHOLDS = [0, 100, 300, 700, 1_500, 3_000];
export const LEVEL_NAMES = ["Semilla", "Bronce", "Plata", "Oro", "Platino", "Diamante"];

const index = (level: number) => Math.min(Math.max(level, 1), MAX_LEVEL) - 1;

export const downPaymentBps = (level: number) => DOWN_BPS[index(level)]!;
export const installments = (level: number) => INSTALLMENTS[index(level)]!;
export const mainLimit = (level: number) => MAIN_LIMIT[index(level)]!;
export const dailyLimit = (level: number) => mainLimit(level) / 3n;
export const lineLimit = (line: Line, level: number) =>
  line === "daily" ? dailyLimit(level) : mainLimit(level);
export const pointsThreshold = (level: number) => THRESHOLDS[index(level)]!;

export function levelForPoints(points: bigint | number): number {
  const p = Number(points);
  for (let level = MAX_LEVEL; level > 1; level--) {
    if (p >= THRESHOLDS[level - 1]!) return level;
  }
  return 1;
}

/** One point per whole stablecoin. */
export const toPoints = (amount: bigint) => amount / UNIT;

export const demote = (level: number) => Math.max(1, level - 1);

export function levelInfo(level: number): LevelInfo {
  return {
    level,
    name: LEVEL_NAMES[index(level)]!,
    downPaymentBps: downPaymentBps(level),
    installments: installments(level),
    mainLimit: mainLimit(level),
    dailyLimit: dailyLimit(level),
    threshold: pointsThreshold(level),
  };
}

export const LEVELS: LevelInfo[] = [1, 2, 3, 4, 5, 6].map(levelInfo);

/** Smallest down payment the validator accepts: ceil(price * bps / 10000). */
export function minDownPayment(level: number, price: bigint): bigint {
  const bps = downPaymentBps(level);
  return (price * bps + BPS - 1n) / BPS;
}

export type Quote = {
  price: bigint;
  downPayment: bigint;
  principal: bigint;
  installments: number;
  /** Every installment but the last; the last one takes the rounding rest. */
  installment: bigint;
  lastInstallment: bigint;
  /** Merchant discount rate, paid by the merchant, not the buyer. */
  merchantFee: bigint;
  /** What the pool advances to the merchant. */
  poolPayout: bigint;
  /** Points the down payment earns. */
  points: bigint;
};

/** Quote a purchase at a level (down payment defaults to the minimum). */
export function quote(
  level: number,
  price: bigint,
  feeBps: bigint | number,
  downPayment: bigint = minDownPayment(level, price),
): Quote {
  const count = installments(level);
  const principal = price - downPayment;
  const installment = principal / BigInt(count);
  const merchantFee = (price * BigInt(feeBps)) / BPS;
  return {
    price,
    downPayment,
    principal,
    installments: count,
    installment,
    lastInstallment: principal - installment * BigInt(count - 1),
    merchantFee,
    poolPayout: principal - merchantFee,
    points: toPoints(downPayment),
  };
}

/** Format base units as a decimal string ("12.5"). */
export function formatUnits(amount: bigint, decimals = 2): string {
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  const whole = abs / UNIT;
  const frac = (abs % UNIT).toString().padStart(6, "0").slice(0, decimals);
  const body = decimals > 0 ? `${whole.toLocaleString("en-US")}.${frac}` : whole.toLocaleString("en-US");
  return negative ? `-${body}` : body;
}

/** Parse a decimal string ("12.5") into base units. */
export function parseUnits(text: string): bigint {
  const [whole = "0", frac = ""] = text.trim().replace(/,/g, "").split(".");
  return BigInt(whole || "0") * UNIT + BigInt((frac + "000000").slice(0, 6));
}
