import type { BuiltTx, UTxO } from "@meshsdk/core";
import { stringToHex } from "@meshsdk/core";
import {
  BPS,
  Fundora,
  type FundoraConfig,
  installments,
  levelForPoints,
  lineLimit,
  type Merchant,
  minDownPayment,
  nextDueAmount,
  parseUnits,
  type Plan,
  type PoolView,
  type Profile,
  profileAfterPayment,
  quote,
  toPoints,
} from "fundora-off-chain";

import { type Activity, pushActivity, rememberPlanLabel, rememberPlanProduct } from "./activity";
import { clearPolicies, INSURER_ID, issuePolicy, quoteVehicle, savePolicy } from "./insurance";
import { advanceShipments, clearShipments, createShipment } from "./delivery";
import { PRODUCTS } from "./catalog";
import { tt } from "../i18n";

// Demo mode: the whole protocol simulated in the browser, with no wallet and
// no chain. Every rule comes from the same off-chain library the validators
// mirror (levels, minimum down payment, credit lines, installments, late fees,
// pool shares), so the demo behaves like preprod, only instant. Clearly
// labelled in the UI; nothing here is a real balance or a real payment.

export const DEMO_KEY = "de".repeat(28);
export const DEMO_STABLE = "demo.fusd";
export const DEMO_LP = "demo.flp";
const STORE = "fundora.demo.state";
const DAY = 86_400_000;
const usdText = (v: bigint) => `$${(Number(v) / 1e6).toFixed(2)}`;

export const DEMO_CONFIG: FundoraConfig = {
  paused: false,
  admin: "",
  intervalMs: 15 * DAY,
  graceMs: 3 * DAY,
  lateFeeBps: 500,
} as FundoraConfig;

const MERCHANTS: [string, string, Merchant["line"], number][] = [
  ["techstore", "TechStore", "main", 400],
  ["casahogar", "Casa & Hogar", "main", 400],
  ["modaurbana", "Moda Urbana", "main", 400],
  ["academiaplus", "Academia+", "main", 400],
  ["deportesya", "Deportes Ya", "main", 400],
  ["farmaciasalud", "Farmacia Salud", "daily", 300],
  ["mercadocentral", "Mercado Central", "daily", 300],
  ["saborcriollo", "Sabor Criollo", "daily", 500],
  ["escudoseguros", "Escudo Seguros", "main", 500],
  ["ceibaseguros", "Ceiba Seguros", "main", 450],
  ["brujulaseguros", "Brújula Seguros", "main", 550],
];

/** Merchant fee (basis points) of each demo merchant, as `just deploy` registers them. */
export const MERCHANT_FEES: Record<string, number> = Object.fromEntries(MERCHANTS.map(([id, , , fee]) => [id, fee]));

type DemoPlan = Plan & { txHash: string };

type DemoState = {
  pool: { totalShares: bigint; outstanding: bigint; liquidity: bigint };
  profile: Profile | null;
  plans: DemoPlan[];
  fusd: bigint;
  lp: bigint;
  lovelace: bigint;
};

const hex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");

const fakeUtxo = (txHash: string): UTxO => ({
  input: { txHash, outputIndex: 0 },
  output: { address: "", amount: [] },
});

const json = {
  stringify: (v: unknown) => JSON.stringify(v, (_, x) => (typeof x === "bigint" ? { $big: x.toString() } : x)),
  parse: <T>(s: string): T =>
    JSON.parse(s, (_, x) => (x && typeof x === "object" && "$big" in x ? BigInt(x.$big as string) : x)) as T,
};

function newPlan(merchantId: string, level: number, price: bigint, opened: number, paid: number, down?: bigint): DemoPlan {
  const m = MERCHANTS.find(([id]) => id === merchantId)!;
  const q = quote(level, price, m[3], down);
  const txHash = hex(32);
  let remaining = q.principal;
  for (let i = 0; i < paid; i++) remaining -= q.installment;
  return {
    txHash,
    planId: stringToHex("L") + txHash.slice(0, 56),
    buyer: DEMO_KEY,
    merchantId: stringToHex(merchantId),
    line: m[2],
    price: q.price,
    downPayment: q.downPayment,
    principal: q.principal,
    remaining,
    installment: q.installment,
    installmentsTotal: q.installments,
    installmentsPaid: paid,
    intervalMs: BigInt(DEMO_CONFIG.intervalMs),
    nextDue: BigInt(opened + (paid + 1) * DEMO_CONFIG.intervalMs),
    graceMs: BigInt(DEMO_CONFIG.graceMs),
    lateFeeBps: BigInt(DEMO_CONFIG.lateFeeBps),
  };
}

/** A believable starting point: a Plata buyer with three plans, a car policy and an LP position. */
function seed(): DemoState {
  const now = Date.now();
  const laptop = newPlan("techstore", 3, parseUnits("699"), now - 12 * DAY, 1);
  const phones = newPlan("techstore", 2, parseUnits("200"), now - 38 * DAY, 2);
  const groceries = newPlan("mercadocentral", 3, parseUnits("75"), now - 1 * DAY, 0);
  rememberPlanProduct(laptop.planId, "macbook-air");
  rememberPlanProduct(phones.planId, "headphones");
  rememberPlanProduct(groceries.planId, "groceries");
  // Their deliveries, already at the door.
  clearShipments(DEMO_KEY);
  for (const [plan, id, days] of [
    [phones, "headphones", 38],
    [laptop, "macbook-air", 12],
    [groceries, "groceries", 1],
  ] as const) {
    const product = PRODUCTS.find((p) => p.id === id);
    if (product) createShipment(DEMO_KEY, product, plan.planId, now - days * DAY);
  }

  // A car policy (total loss + third-party liability) financed five days ago.
  const car = { type: "auto" as const, brand: "Chevrolet", model: "Aveo", year: new Date(now).getFullYear() - 9, value: 7_000, use: "particular" as const };
  const option = quoteVehicle(car).find((o) => o.tier === "perdida-total")!;
  const insured = `${car.brand} ${car.model} ${car.year}`;
  const cover = newPlan(INSURER_ID, 3, option.premium, now - 5 * DAY, 0);
  const coverName = tt("Póliza {0} · {1}", option.name, insured);
  rememberPlanProduct(cover.planId, `policy:auto:${option.tier}`);
  rememberPlanLabel(cover.planId, { name: coverName, image: "cars" });
  clearPolicies(DEMO_KEY);
  savePolicy(
    DEMO_KEY,
    issuePolicy(
      { kind: "auto", tier: option.tier, name: option.name, insured, premium: option.premium, sumInsured: option.sumInsured, deductible: option.deductible, coverages: option.coverages },
      cover.planId,
      now - 5 * DAY,
    ),
  );

  const plans = [laptop, phones, groceries, cover];
  const used = (line: Plan["line"]) => plans.filter((p) => p.line === line).reduce((n, p) => n + p.remaining, 0n);

  localStorage.removeItem(`fundora.activity.${DEMO_KEY}`);
  const log: Omit<Activity, "txHash">[] = [
    { kind: "profile", title: tt("Perfil Fundora abierto"), detail: tt("Nivel 1 · Semilla"), at: now - 40 * DAY },
    { kind: "deposit", title: tt("Depósito en el pool"), amount: "$500.00", at: now - 30 * DAY },
    { kind: "purchase", title: tt("Nuevo acuerdo creado"), detail: tt("Audífonos Premium"), amount: "$200.00", at: now - 38 * DAY },
    { kind: "payment", title: tt("Cuota pagada exitosamente"), detail: tt("Audífonos Premium"), amount: "$33.33", at: now - 10 * DAY },
    { kind: "purchase", title: tt("Nuevo acuerdo creado"), detail: tt("Laptop Pro 14\""), amount: "$700.00", at: now - 12 * DAY },
    { kind: "payment", title: tt("Cuota pagada exitosamente"), detail: tt("Laptop Pro 14\""), amount: "$116.66", at: now - 3 * 3_600_000 },
    { kind: "purchase", title: tt("Póliza emitida"), detail: coverName, amount: usdText(option.premium), at: now - 5 * DAY },
    { kind: "purchase", title: tt("Nuevo acuerdo creado"), detail: tt("Mercado del mes"), amount: "$75.00", at: now - 1 * DAY },
  ];
  for (const a of log) pushActivity(DEMO_KEY, { ...a, txHash: hex(32) });

  return {
    pool: { totalShares: parseUnits("29500"), outstanding: parseUnits("6320"), liquidity: parseUnits("24850") },
    profile: {
      owner: DEMO_KEY,
      level: levelForPoints(420),
      points: 420n,
      usedMain: used("main"),
      usedDaily: used("daily"),
      activePlans: BigInt(plans.length),
      latePayments: 0n,
      frozen: false,
    },
    plans,
    fusd: parseUnits("1250"),
    lp: parseUnits("500"),
    lovelace: 2_750_500_000n,
  };
}

const fakeTx = (commit: () => void): BuiltTx => {
  const txHash = hex(32);
  return { txHash, sign: async () => {}, submit: async () => commit() } as unknown as BuiltTx;
};

/**
 * The simulated protocol. Its transaction methods match `Fundora`'s, so the
 * app's pages call them unchanged; a transaction applies when "submitted".
 */
export class DemoLedger {
  private s: DemoState;
  constructor(private onChange: () => void) {
    const saved = localStorage.getItem(STORE);
    this.s = saved ? json.parse<DemoState>(saved) : seed();
    this.save();
  }

  private save() {
    localStorage.setItem(STORE, json.stringify(this.s));
  }
  private chargeFee(lovelaceFee: bigint) {
    this.s.lovelace = this.s.lovelace > lovelaceFee ? this.s.lovelace - lovelaceFee : 0n;
  }

  private commit(mutate: () => void) {
    mutate();
    this.save();
    this.onChange();
  }

  reset() {
    this.s = seed();
    this.save();
    this.onChange();
  }

  /** Move the clock forward: every due date comes `days` closer. */
  advance(days: number) {
    this.commit(() => {
      for (const p of this.s.plans) p.nextDue -= BigInt(days * DAY);
    });
    advanceShipments(DEMO_KEY, days * DAY);
  }

  private poolView(): PoolView {
    const { totalShares, outstanding, liquidity } = this.s.pool;
    return { utxo: fakeUtxo("00".repeat(32)), state: { totalShares, outstanding }, liquidity, nav: liquidity + outstanding };
  }

  snapshot() {
    const { s } = this;
    return {
      pool: this.poolView(),
      config: DEMO_CONFIG,
      merchants: MERCHANTS.map(([id, name, line, fee]) => ({
        utxo: fakeUtxo(stringToHex(id).padEnd(64, "0")),
        merchant: { merchantId: stringToHex(id), name, line, feeBps: BigInt(fee), payout: "" },
      })),
      profile: s.profile ? { utxo: fakeUtxo("aa".repeat(32)), profile: { ...s.profile } } : null,
      plans: s.plans.map(({ txHash, ...plan }) => ({ utxo: fakeUtxo(txHash), plan })),
      balance: { lovelace: s.lovelace, [DEMO_STABLE]: s.fusd, [DEMO_LP]: s.lp } as Record<string, bigint>,
      address: tt("Wallet demo · datos de ejemplo"),
      keyHash: DEMO_KEY,
    };
  }

  // ------------------------------------------------ Fundora-shaped methods

  async openProfile(): Promise<BuiltTx> {
    if (this.s.profile) throw new Error(tt("Ya tienes un perfil Fundora"));
    return fakeTx(() =>
      this.commit(() => {
        this.s.profile = {
          owner: DEMO_KEY,
          level: 1,
          points: 0n,
          usedMain: 0n,
          usedDaily: 0n,
          activePlans: 0n,
          latePayments: 0n,
          frozen: false,
        };
      }),
    );
  }

  async purchase(args: { merchantId: string; price: bigint; downPayment?: bigint }): Promise<{ built: BuiltTx; plan: Plan }> {
    const profile = this.s.profile;
    if (!profile) throw new Error(tt("Abre tu perfil Fundora primero"));
    const m = MERCHANTS.find(([id]) => id === args.merchantId);
    if (!m) throw new Error(tt("Comercio desconocido"));
    const [, , line, fee] = m;
    const level = profile.level;
    const down = args.downPayment ?? minDownPayment(level, args.price);
    const q = quote(level, args.price, fee, down);
    const used = line === "daily" ? profile.usedDaily : profile.usedMain;
    if (down < minDownPayment(level, args.price)) throw new Error(tt("La inicial es menor que el mínimo de tu nivel"));
    if (used + q.principal > lineLimit(line, level)) throw new Error(tt("La compra supera tu línea disponible"));
    if (q.principal < BigInt(installments(level))) throw new Error(tt("El monto financiado es muy pequeño"));
    if (q.poolPayout > this.s.pool.liquidity) throw new Error(tt("El pool no tiene liquidez suficiente"));
    if (this.s.fusd < down) throw new Error(tt("Saldo fUSD insuficiente para la inicial"));

    const plan = newPlan(args.merchantId, level, args.price, Date.now(), 0, down);
    const { txHash: _ignored, ...view } = plan;
    return {
      plan: view,
      built: fakeTx(() =>
        this.commit(() => {
          const p = this.s.profile!;
          const points = p.points + toPoints(down);
          this.s.profile = {
            ...p,
            points,
            level: levelForPoints(points),
            usedMain: line === "main" ? p.usedMain + q.principal : p.usedMain,
            usedDaily: line === "daily" ? p.usedDaily + q.principal : p.usedDaily,
            activePlans: p.activePlans + 1n,
          };
          this.s.fusd -= down;
          this.s.pool.liquidity -= q.poolPayout;
          this.s.pool.outstanding += q.principal;
          this.s.plans.unshift(plan);
        }),
      ),
    };
  }

  async pay(
    utxo: UTxO,
    opts?: { currency?: "fusd" | "ada" | "flp"; equivalentUnits?: bigint },
  ): Promise<{ built: BuiltTx; onTime: boolean; amount: bigint }> {
    const plan = this.s.plans.find((p) => p.txHash === utxo.input.txHash);
    if (!plan || !this.s.profile) throw new Error(tt("Plan no encontrado"));
    const onTime = Date.now() <= Number(plan.nextDue + plan.graceMs);
    const due = nextDueAmount(plan);
    const fee = onTime ? 0n : (due * plan.lateFeeBps) / BPS;
    const currency = opts?.currency ?? "fusd";
    const eq = opts?.equivalentUnits ?? due + fee;
    if (currency === "fusd" && this.s.fusd < due + fee) throw new Error(tt("Saldo fUSD insuficiente: usa Recargar"));
    if (currency === "ada" && this.s.lovelace < eq + 310_000n) throw new Error(tt("Saldo ADA insuficiente"));
    if (currency === "flp" && this.s.lp < eq) throw new Error(tt("Saldo fLP insuficiente"));
    return {
      onTime,
      amount: due + fee,
      built: fakeTx(() =>
        this.commit(() => {
          this.s.profile = profileAfterPayment(this.s.profile!, plan, onTime);
          if (currency === "ada") {
            this.s.lovelace -= eq;
          } else if (currency === "flp") {
            this.s.lp -= eq;
          } else {
            this.s.fusd -= due + fee;
          }
          this.chargeFee(310_000n);
          this.s.pool.liquidity += due + fee;
          this.s.pool.outstanding -= due;
          if (plan.installmentsPaid + 1 === plan.installmentsTotal) {
            this.s.plans = this.s.plans.filter((p) => p !== plan);
          } else {
            plan.installmentsPaid += 1;
            plan.remaining -= due;
            plan.nextDue += plan.intervalMs;
          }
        }),
      ),
    };
  }

  async deposit(amount: bigint): Promise<{ built: BuiltTx; shares: bigint }> {
    const shares = Fundora.sharesFor(this.poolView(), amount);
    if (amount <= 0n || shares <= 0n) throw new Error(tt("Depósito muy pequeño"));
    if (this.s.fusd < amount) throw new Error(tt("Saldo fUSD insuficiente"));
    return {
      shares,
      built: fakeTx(() =>
        this.commit(() => {
          this.s.fusd -= amount;
          this.s.lp += shares;
          this.s.pool.totalShares += shares;
          this.s.pool.liquidity += amount;
        }),
      ),
    };
  }

  async withdraw(shares: bigint): Promise<{ built: BuiltTx; amount: bigint }> {
    const amount = Fundora.redeemValue(this.poolView(), shares);
    if (shares <= 0n || amount <= 0n || shares > this.s.lp) throw new Error(tt("Nada que retirar"));
    return {
      amount,
      built: fakeTx(() =>
        this.commit(() => {
          this.s.lp -= shares;
          this.s.fusd += amount;
          this.s.pool.totalShares -= shares;
          this.s.pool.liquidity -= amount;
        }),
      ),
    };
  }

  async swap(from: "ada" | "fusd", amount: bigint, usdPerAda: number): Promise<BuiltTx> {
    if (amount <= 0n) throw new Error(tt("Monto inválido"));
    const rate = usdPerAda > 0 ? usdPerAda : 0.65;
    if (from === "ada") {
      if (this.s.lovelace < amount + 250_000n) throw new Error(tt("Saldo ADA insuficiente"));
      const outFusd = BigInt(Math.max(1, Math.floor((Number(amount) / 1_000_000) * rate * 1_000_000)));
      return fakeTx(() =>
        this.commit(() => {
          this.s.lovelace -= amount;
          this.s.fusd += outFusd;
          this.chargeFee(220_000n);
        }),
      );
    } else {
      if (this.s.fusd < amount) throw new Error(tt("Saldo fUSD insuficiente"));
      const outAda = BigInt(Math.max(1, Math.floor(((Number(amount) / 1_000_000) / rate) * 1_000_000)));
      return fakeTx(() =>
        this.commit(() => {
          this.s.fusd -= amount;
          this.s.lovelace += outAda;
          this.chargeFee(220_000n);
        }),
      );
    }
  }

  async faucet(amount: bigint): Promise<BuiltTx> {
    return fakeTx(() => this.commit(() => {
      this.s.fusd += amount;
      this.chargeFee(180_000n);
    }));
  }
}
