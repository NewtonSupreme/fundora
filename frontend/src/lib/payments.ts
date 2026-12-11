// Payment methods and the conversion from what the buyer pays to what the
// contract receives. The protocol itself only ever moves fUSD (a USD
// stablecoin): every other method is an on-ramp that turns the buyer's money
// into fUSD first, so the validators do not change with the payment method.

import { tt } from "../i18n";

export type MethodId = "fusd" | "ada" | "usdm" | "djed" | "pagomovil" | "card" | "cash";
export type MethodGroup = "cardano" | "local";
export type Currency = "fUSD" | "ADA" | "USDM" | "DJED" | "VES" | "USD";

export type PayMethod = {
  id: MethodId;
  name: string;
  /** One line under the name. */
  hint: string;
  group: MethodGroup;
  currency: Currency;
  /** How the money reaches the contract. */
  route: string;
  /** Percentage fee, in basis points, charged by the swap or the processor. */
  feeBps: number;
  /** Fixed fee in USD (card processors), or in ADA for DEX batchers (see `batcherAda`). */
  fixedUsd: number;
  batcherAda: number;
  /** Worst price the buyer accepts on a swap, in basis points. */
  slippageBps: number;
  eta: string;
  /** Works today on preprod with a CIP-30 wallet. The rest are simulated in demo mode. */
  live: boolean;
  /** Only at a physical store's till. */
  inStore?: boolean;
};

export const METHODS: PayMethod[] = [
  {
    id: "fusd",
    name: "fUSD",
    hint: tt("Stablecoin en tu wallet"),
    group: "cardano",
    currency: "fUSD",
    route: tt("Directo al contrato, en la misma transacción"),
    feeBps: 0,
    fixedUsd: 0,
    batcherAda: 0,
    slippageBps: 0,
    eta: tt("~20 s"),
    live: true,
  },
  {
    id: "ada",
    name: "ADA",
    hint: tt("Se cambia a fUSD al pagar"),
    group: "cardano",
    currency: "ADA",
    route: tt("Swap ADA → fUSD en un DEX de Cardano y pago al contrato"),
    feeBps: 30,
    fixedUsd: 0,
    batcherAda: 1,
    slippageBps: 100,
    eta: tt("~1 min"),
    live: false,
  },
  {
    id: "usdm",
    name: "USDM",
    hint: tt("Stablecoin respaldada en USD"),
    group: "cardano",
    currency: "USDM",
    route: tt("Swap estable USDM → fUSD (pool 1:1) y pago al contrato"),
    feeBps: 10,
    fixedUsd: 0,
    batcherAda: 1,
    slippageBps: 20,
    eta: tt("~1 min"),
    live: false,
  },
  {
    id: "djed",
    name: "DJED",
    hint: tt("Stablecoin sobrecolateralizada"),
    group: "cardano",
    currency: "DJED",
    route: tt("Swap estable DJED → fUSD (pool 1:1) y pago al contrato"),
    feeBps: 10,
    fixedUsd: 0,
    batcherAda: 1,
    slippageBps: 20,
    eta: tt("~1 min"),
    live: false,
  },
  {
    id: "pagomovil",
    name: tt("Pago móvil"),
    hint: tt("En bolívares, a tasa BCV"),
    group: "local",
    currency: "VES",
    route: tt("Un aliado on-ramp recibe bolívares y acredita fUSD en tu wallet"),
    feeBps: 100,
    fixedUsd: 0,
    batcherAda: 0,
    slippageBps: 0,
    eta: tt("~2 min"),
    live: false,
  },
  {
    id: "card",
    name: tt("Tarjeta"),
    hint: tt("Débito o crédito"),
    group: "local",
    currency: "USD",
    route: tt("El procesador cobra la tarjeta y acredita fUSD en tu wallet"),
    feeBps: 350,
    fixedUsd: 0.3,
    batcherAda: 0,
    slippageBps: 0,
    eta: tt("~1 min"),
    live: false,
  },
  {
    id: "cash",
    name: tt("Efectivo"),
    hint: tt("Dólares en caja, en tienda"),
    group: "local",
    currency: "USD",
    route: tt("La caja del comercio recibe el efectivo y firma el pago desde su wallet"),
    feeBps: 0,
    fixedUsd: 0,
    batcherAda: 0,
    slippageBps: 0,
    eta: tt("Al instante"),
    live: false,
    inStore: true,
  },
];

export const methodById = (id: MethodId) => METHODS.find((m) => m.id === id)!;

export type Rates = {
  /** Bolívares per US dollar, BCV official rate. */
  vesPerUsd: number;
  /** US dollars per ADA. */
  usdPerAda: number;
  adaChange24h: number | null;
  updatedAt: number;
  source: "live" | "reference";
};

/** Used offline and until the live rates load (BCV and CoinGecko, 11 Dec 2026). */
export const REFERENCE_RATES: Rates = {
  vesPerUsd: 939.3233,
  usdPerAda: 0.125913,
  adaChange24h: null,
  updatedAt: Date.UTC(2026, 11, 11, 4),
  source: "reference",
};

/** A typical Fundora purchase or installment transaction costs about this much in network fees. */
export const NETWORK_FEE_ADA = 0.35;

export type PayQuote = {
  method: PayMethod;
  /** fUSD the contract receives. */
  toContract: number;
  /** Fees in USD (swap or processor), not counting the network fee. */
  feeUsd: number;
  /** What the buyer pays, in the method's currency. */
  pay: number;
  /** For swaps: the most the buyer can end up paying with the slippage tolerance. */
  payMax: number | null;
  currency: Currency;
  networkFeeAda: number;
  rateLabel: string | null;
};

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;

/**
 * What the buyer pays with `methodId` so that `amountUsd` fUSD reaches the contract.
 * Swap and processor fees are added on top; the network fee is paid in ADA by
 * whoever signs (the buyer, or the store for cash).
 */
export function payQuote(methodId: MethodId, amountUsd: number, rates: Rates): PayQuote {
  const m = methodById(methodId);
  const pct = m.feeBps / 10_000;
  const base = { method: m, toContract: round(amountUsd, 2), currency: m.currency, networkFeeAda: NETWORK_FEE_ADA };
  switch (m.currency) {
    case "fUSD":
      return { ...base, feeUsd: 0, pay: round(amountUsd, 2), payMax: null, rateLabel: null };
    case "ADA": {
      const swapFee = amountUsd * pct;
      const ada = (amountUsd + swapFee) / rates.usdPerAda + m.batcherAda;
      return {
        ...base,
        feeUsd: round(swapFee + m.batcherAda * rates.usdPerAda, 2),
        pay: round(ada, 2),
        payMax: round(ada * (1 + m.slippageBps / 10_000), 2),
        rateLabel: tt("1 ADA = ${0}", rates.usdPerAda.toFixed(4)),
      };
    }
    case "USDM":
    case "DJED": {
      const swapFee = amountUsd * pct;
      return {
        ...base,
        feeUsd: round(swapFee + m.batcherAda * rates.usdPerAda, 2),
        pay: round(amountUsd + swapFee, 2),
        payMax: round((amountUsd + swapFee) * (1 + m.slippageBps / 10_000), 2),
        rateLabel: tt("1 {0} ≈ 1 fUSD", m.currency),
      };
    }
    case "VES": {
      const fee = amountUsd * pct;
      return {
        ...base,
        feeUsd: round(fee, 2),
        pay: round((amountUsd + fee) * rates.vesPerUsd, 2),
        payMax: null,
        rateLabel: tt("Tasa BCV: Bs {0} por $1", rates.vesPerUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })),
      };
    }
    case "USD": {
      const fee = amountUsd * pct + m.fixedUsd;
      return { ...base, feeUsd: round(fee, 2), pay: round(amountUsd + fee, 2), payMax: null, rateLabel: null };
    }
  }
}

const num = (v: number, d = 2) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

/** "Bs 107,554.20", "₳ 912.40", "$114.50", "114.50 USDM". */
export function money(v: number, c: Currency): string {
  switch (c) {
    case "VES":
      return tt("Bs {0}", num(v));
    case "ADA":
      return `₳ ${num(v)}`;
    case "USD":
      return `$${num(v)}`;
    default:
      return `${num(v)} ${c}`;
  }
}

/** Converts between the three units the rate board shows. */
export function convert(amount: number, from: "USD" | "VES" | "ADA", rates: Rates): { usd: number; ves: number; ada: number } {
  const usd = from === "USD" ? amount : from === "VES" ? amount / rates.vesPerUsd : amount * rates.usdPerAda;
  return { usd: round(usd, 2), ves: round(usd * rates.vesPerUsd, 2), ada: round(usd / rates.usdPerAda, 2) };
}

/** Parses the two public APIs; returns null when a response does not have the expected shape. */
export function parseRates(bcv: unknown, gecko: unknown, now: number): Rates | null {
  const ves = (bcv as { promedio?: unknown } | null)?.promedio;
  const g = (gecko as { cardano?: { usd?: unknown; usd_24h_change?: unknown } } | null)?.cardano;
  if (typeof ves !== "number" || !(ves > 0) || typeof g?.usd !== "number" || !(g.usd > 0)) return null;
  return { vesPerUsd: ves, usdPerAda: g.usd, adaChange24h: typeof g.usd_24h_change === "number" ? g.usd_24h_change : null, updatedAt: now, source: "live" };
}
