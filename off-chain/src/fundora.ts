import {
  applyParamsToScript,
  builtinByteString,
  type BuiltTx,
  type PartEntry,
  deserializeAddress,
  guard,
  mConStr0,
  metadata,
  mint,
  networkConfig,
  type NetworkInput,
  output,
  outputReference,
  referenceInput,
  resolveScriptHash,
  serializePlutusScript,
  spend,
  stringToHex,
  TxBuilder,
  type TxWallet,
  type UTxO,
  validity,
} from "@meshsdk/core";

import { bundledBlueprint } from "./blueprint.generated.js";
import {
  decodeDatum,
  FUSD_TOKEN,
  freshProfile,
  isPlanTokenName,
  LP_TOKEN,
  type Merchant,
  merchantData,
  merchantTokenName,
  MintRedeemer,
  NODE_PREFIX,
  nodeData,
  nodeTokenName,
  type RegistryNode,
  registryPredecessor,
  type Plan,
  planData,
  planTokenName,
  POOL_TOKEN,
  poolData,
  type PoolState,
  type Profile,
  profileData,
  profileTokenName,
  SpendRedeemer,
} from "./data.js";
import {
  DEFAULT_AFTER_MS,
  demote,
  installments,
  levelForPoints,
  lineLimit,
  type Line,
  pointsThreshold,
  quote,
  type Quote,
  toPoints,
  BPS,
} from "./levels.js";
import { planMetadata, profileMetadata } from "./nft.js";
import {
  type ChainIO,
  chainTime,
  decodeSettings,
  type FundoraConfig,
  findSettingsUtxo,
  ProtocolSettings,
  type SettingsDeployment,
  type SettingsRef,
  settingsRefFor,
} from "./settings.js";

// Fundora's transactions, built with Mesh's TxBuilder against the validators in
// ../on-chain/validators (bundled from ../blueprint/plutus.json). Each builder
// returns an UNSIGNED BuiltTx: `await built.sign()` then `await built.submit()`.
// No Node-only dependencies: the frontend uses this module as it is, with a
// CIP-30 wallet as the payer.

export const LANGUAGE_VERSION = "V3" as const;

/** How long the transactions built here stay valid. */
export const TX_TTL_MS = 10 * 60_000;

/** Lovelace locked with each protocol NFT (returned when a plan closes). */
export const POOL_LOVELACE = 3_000_000n;
export const PROFILE_LOVELACE = 2_500_000n;
export const PLAN_LOVELACE = 2_500_000n;
export const NODE_LOVELACE = 1_500_000n;

/** The most fUSD the test faucet mints per transaction. */
export const FAUCET_MAX = 10_000_000_000n;

export type OutRef = { txHash: string; outputIndex: number };

/** Everything that identifies one Fundora deployment. Public chain data only. */
export type FundoraDeployment = {
  network: string;
  /** The contracts-library Settings instance holding the governed config. */
  settings: SettingsDeployment;
  /** The UTxO whose spending minted the pool NFT. */
  poolSeed: OutRef;
  /** The stablecoin credit is denominated in (fUSD on test networks). */
  stable: { policyId: string; tokenName: string };
  /** A UTxO holding the Fundora script as a reference script, once published. */
  referenceScript?: OutRef;
  /** Derived values, recorded for people and frontends; re-derived on load. */
  scriptHash?: string;
  address?: string;
  settingsPolicyId?: string;
  settingsAddress?: string;
};

// ------------------------------------------------------------- blueprint

export type Blueprint = {
  validators: { title: string; compiledCode: string; [key: string]: unknown }[];
  [key: string]: unknown;
};

export function findValidator(blueprint: Blueprint, suffix: string): string {
  const v = blueprint.validators.find((x) => x.title === suffix || x.title.endsWith(`.${suffix}`));
  if (!v) {
    const known = blueprint.validators.map((x) => x.title).join(", ");
    throw new Error(`Validator "${suffix}" not found in blueprint. Available: ${known}`);
  }
  return v.compiledCode;
}

function blueprint(): Blueprint {
  if (bundledBlueprint === null) {
    throw new Error(
      "No blueprint was bundled into this build. Run the on-chain build " +
        "(writes ../blueprint/plutus.json), then the off-chain build.",
    );
  }
  return bundledBlueprint as Blueprint;
}

export const hasBundledBlueprint = () => bundledBlueprint !== null;

/** The fUSD test-stablecoin faucet policy (unparameterised). */
export function fusdScript() {
  // Normalised to the double CBOR wrapping, so its hash is the blueprint's.
  const code = applyParamsToScript(findValidator(blueprint(), "fusd.mint"), [], "JSON");
  return { code, version: LANGUAGE_VERSION, policyId: resolveScriptHash(code, LANGUAGE_VERSION) };
}

export type FundoraScripts = {
  code: string;
  /** Script hash: the minting policy id and the spending credential. */
  policyId: string;
  /** Enterprise script address holding every protocol UTxO. */
  address: string;
  settings: SettingsRef;
  stableUnit: string;
};

/** Derive the parameterised Fundora script and its identifiers. Pure. */
export function fundoraScripts(d: FundoraDeployment, networkId: number): FundoraScripts {
  const settings = settingsRefFor(d.settings, networkId);
  const code = applyParamsToScript(
    findValidator(blueprint(), "fundora.mint"),
    [
      builtinByteString(settings.policyId),
      builtinByteString(settings.tokenName),
      builtinByteString(d.stable.policyId),
      builtinByteString(d.stable.tokenName),
      outputReference(d.poolSeed.txHash, d.poolSeed.outputIndex),
    ],
    "JSON",
  );
  const policyId = resolveScriptHash(code, LANGUAGE_VERSION);
  const { address } = serializePlutusScript({ code, version: LANGUAGE_VERSION }, undefined, networkId);
  return { code, policyId, address, settings, stableUnit: d.stable.policyId + d.stable.tokenName };
}

// ----------------------------------------------------------------- values

type Value = { lovelace?: bigint } & Record<string, bigint>;

export function valueOf(utxo: UTxO): Value {
  const v: Value = {};
  for (const { unit, quantity } of utxo.output.amount) v[unit] = (v[unit] ?? 0n) + BigInt(quantity);
  return v;
}

export const quantityOf = (utxo: UTxO, unit: string): bigint =>
  utxo.output.amount.reduce((n, a) => (a.unit === unit ? n + BigInt(a.quantity) : n), 0n);

function adjust(v: Value, unit: string, delta: bigint): Value {
  const next: Value = { ...v };
  const q = (next[unit] ?? 0n) + delta;
  if (q < 0n) throw new Error(`Not enough ${unit} in the input`);
  if (q === 0n) delete next[unit];
  else next[unit] = q;
  return next;
}

// ------------------------------------------------------------ schedules

export type PlanStatus = "current" | "grace" | "late" | "default" | "closed";

/** Where a plan stands at `now`. */
export function planStatus(plan: Plan, now: number): PlanStatus {
  if (plan.installmentsPaid >= plan.installmentsTotal) return "closed";
  const due = Number(plan.nextDue);
  if (now <= due) return "current";
  if (now <= due + Number(plan.graceMs)) return "grace";
  if (now <= due + DEFAULT_AFTER_MS) return "late";
  return "default";
}

/** The amount due at the next installment (the last one takes the remainder). */
export const nextDueAmount = (plan: Plan): bigint =>
  plan.installmentsPaid + 1 === plan.installmentsTotal ? plan.remaining : plan.installment;

/** Every remaining installment: when it is due and how much. */
export function planSchedule(plan: Plan): { index: number; dueAt: number; amount: bigint }[] {
  const rows = [];
  let remaining = plan.remaining;
  for (let i = plan.installmentsPaid; i < plan.installmentsTotal; i++) {
    const amount = i + 1 === plan.installmentsTotal ? remaining : plan.installment;
    rows.push({
      index: i + 1,
      dueAt: Number(plan.nextDue) + (i - plan.installmentsPaid) * Number(plan.intervalMs),
      amount,
    });
    remaining -= amount;
  }
  return rows;
}

/** The profile after paying `plan`'s next installment, on time or late. */
export function profileAfterPayment(profile: Profile, plan: Plan, onTime: boolean): Profile {
  const due = nextDueAmount(plan);
  const isLast = plan.installmentsPaid + 1 === plan.installmentsTotal;
  const next = { ...profile };
  if (plan.line === "daily") next.usedDaily -= due;
  else next.usedMain -= due;
  if (onTime) {
    next.points = profile.points + 2n * toPoints(due);
    next.level = levelForPoints(next.points);
  } else {
    next.level = demote(profile.level);
    next.points = BigInt(pointsThreshold(next.level));
    next.latePayments += 1n;
  }
  if (isLast) next.activePlans -= 1n;
  return next;
}

// --------------------------------------------------------------- reading

export type PoolView = {
  utxo: UTxO;
  state: PoolState;
  /** Stablecoins the pool holds, ready to fund purchases or withdrawals. */
  liquidity: bigint;
  /** Net asset value: liquidity + principal outstanding. */
  nav: bigint;
};

export type Located<T> = { utxo: UTxO } & T;

export type FundoraInput = {
  provider: ChainIO;
  network: NetworkInput;
  deployment: FundoraDeployment;
  /** The wallet that pays, gets the change and signs. Optional for reads. */
  wallet?: TxWallet;
  /**
   * How long built transactions stay valid (default 10 min). Keep it inside
   * the network's time-translation horizon: a local devnet with short epochs
   * needs about 2 min.
   */
  txTtlMs?: number;
};

export class Fundora {
  readonly deployment: FundoraDeployment;
  readonly scripts: FundoraScripts;
  readonly networkId: number;
  private readonly provider: ChainIO;
  private readonly network: NetworkInput;
  private readonly wallet?: TxWallet;
  private readonly builder: TxBuilder;
  private readonly ttl: number;

  constructor(input: FundoraInput) {
    this.ttl = input.txTtlMs ?? TX_TTL_MS;
    this.provider = input.provider;
    this.network = input.network;
    this.wallet = input.wallet;
    this.deployment = input.deployment;
    this.networkId = networkConfig(input.network).networkId;
    this.scripts = fundoraScripts(input.deployment, this.networkId);
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
  }

  get policyId() {
    return this.scripts.policyId;
  }
  get address() {
    return this.scripts.address;
  }
  get stableUnit() {
    return this.scripts.stableUnit;
  }
  unit(tokenName: string) {
    return this.scripts.policyId + tokenName;
  }

  /** The Settings instance, for reads and (with the auth key) governance. */
  settings(): ProtocolSettings {
    return new ProtocolSettings({
      provider: this.provider,
      network: this.network,
      wallet: this.requireWallet(),
      deployment: this.deployment.settings,
    });
  }

  /** The script, attached or (once published) by reference. */
  /** The Fundora script for a spend or mint: by reference once published. */
  script() {
    const ref = this.deployment.referenceScript;
    if (ref) {
      return {
        reference: ref,
        version: LANGUAGE_VERSION,
        scriptHash: this.scripts.policyId,
      };
    }
    return { code: this.scripts.code, version: LANGUAGE_VERSION };
  }

  private requireWallet(): TxWallet {
    if (!this.wallet) throw new Error("Connect a wallet first");
    return this.wallet;
  }

  /** The connected wallet's change address and payment key hash. */
  async walletKey(): Promise<{ address: string; keyHash: string; balance: Record<string, bigint> }> {
    const { changeAddress, utxos } = await this.builder.readPayer(this.requireWallet());
    const { pubKeyHash } = deserializeAddress(changeAddress);
    if (!pubKeyHash) throw new Error("The wallet's address has no payment key");
    const balance: Record<string, bigint> = {};
    for (const u of utxos) {
      for (const [unit, q] of Object.entries(u.value)) balance[unit] = (balance[unit] ?? 0n) + q;
    }
    return { address: changeAddress, keyHash: pubKeyHash, balance };
  }

  private build(parts: Parameters<TxBuilder["build"]>[0]): Promise<BuiltTx> {
    return this.builder.build(parts, { payer: this.requireWallet() });
  }

  // -------------------------------------------------------------- queries

  async config(): Promise<FundoraConfig> {
    const utxo = await this.settingsUtxo();
    return decodeSettings(utxo.output.plutusData!).state.config;
  }

  /** The Settings UTxO, read as a reference input by most actions. */
  async settingsUtxo(): Promise<UTxO> {
    const utxo = await findSettingsUtxo(this.provider, this.scripts.settings);
    if (!utxo) throw new Error(`Settings UTxO not found at ${this.scripts.settings.address}`);
    return utxo;
  }

  private async withToken(tokenName: string): Promise<UTxO | undefined> {
    const utxos = await this.provider.fetchAddressUTxOs(this.address, this.unit(tokenName));
    return utxos.find((u) => quantityOf(u, this.unit(tokenName)) === 1n);
  }

  /** Every UTxO at the protocol address. */
  async all(): Promise<UTxO[]> {
    return this.provider.fetchAddressUTxOs(this.address);
  }

  private decode(utxo: UTxO) {
    if (!utxo.output.plutusData) return undefined;
    try {
      return decodeDatum(utxo.output.plutusData, this.networkId);
    } catch {
      return undefined;
    }
  }

  async pool(): Promise<PoolView> {
    const utxo = await this.withToken(POOL_TOKEN);
    if (!utxo) throw new Error("Pool not found: deploy the protocol first");
    const datum = this.decode(utxo);
    if (datum?.kind !== "pool") throw new Error("The pool UTxO holds no pool datum");
    const liquidity = quantityOf(utxo, this.stableUnit);
    return { utxo, state: datum.pool, liquidity, nav: liquidity + datum.pool.outstanding };
  }

  async profile(ownerKeyHash: string): Promise<Located<{ profile: Profile }> | null> {
    const utxo = await this.withToken(profileTokenName(ownerKeyHash));
    const datum = utxo && this.decode(utxo);
    return utxo && datum?.kind === "profile" ? { utxo, profile: datum.profile } : null;
  }

  async merchant(merchantIdHex: string): Promise<Located<{ merchant: Merchant }> | null> {
    const utxo = await this.withToken(merchantTokenName(merchantIdHex));
    const datum = utxo && this.decode(utxo);
    return utxo && datum?.kind === "merchant" ? { utxo, merchant: datum.merchant } : null;
  }

  /** The registered merchants, and (when `buyer` is given) that buyer's plans. */
  async snapshot(buyer?: string): Promise<{
    merchants: Located<{ merchant: Merchant }>[];
    plans: Located<{ plan: Plan }>[];
  }> {
    const merchants: Located<{ merchant: Merchant }>[] = [];
    const plans: Located<{ plan: Plan }>[] = [];
    for (const utxo of await this.all()) {
      const holdsOwn = utxo.output.amount.some(
        (a) => a.unit.startsWith(this.policyId) && a.quantity === "1",
      );
      if (!holdsOwn) continue;
      const datum = this.decode(utxo);
      if (datum?.kind === "merchant") merchants.push({ utxo, merchant: datum.merchant });
      if (datum?.kind === "plan" && (!buyer || datum.plan.buyer === buyer)) {
        if (quantityOf(utxo, this.unit(datum.plan.planId)) === 1n && isPlanTokenName(datum.plan.planId)) {
          plans.push({ utxo, plan: datum.plan });
        }
      }
    }
    plans.sort((a, b) => Number(a.plan.nextDue - b.plan.nextDue));
    return { merchants, plans };
  }

  /** Every node of the profile registry (the head has the empty key). */
  async registry(): Promise<Located<{ node: RegistryNode }>[]> {
    const nodes: Located<{ node: RegistryNode }>[] = [];
    for (const utxo of await this.all()) {
      const datum = this.decode(utxo);
      if (datum?.kind !== "node") continue;
      if (quantityOf(utxo, this.unit(nodeTokenName(datum.node.key))) !== 1n) continue;
      nodes.push({ utxo, node: datum.node });
    }
    return nodes;
  }

  async plans(buyer?: string) {
    return (await this.snapshot(buyer)).plans;
  }

  async merchants() {
    return (await this.snapshot()).merchants;
  }

  // ----------------------------------------------------------- deployment

  /**
   * Mint the one pool NFT, spending the deployment's pool seed (which must be
   * one of the wallet's UTxOs). The script is attached: run before
   * `publishReferenceScript`.
   */
  async initPool(): Promise<BuiltTx> {
    const seed = this.deployment.poolSeed;
    return this.build([
      spend.pubKey({ utxo: seed, label: "seed" }),
      mint.plutus({
        script: { code: this.scripts.code, version: LANGUAGE_VERSION },
        redeemer: { data: MintRedeemer.InitPool },
        assets: { [POOL_TOKEN]: 1n, [NODE_PREFIX]: 1n },
      }),
      output({
        address: this.address,
        value: { lovelace: POOL_LOVELACE, [this.unit(POOL_TOKEN)]: 1n },
        datum: { type: "inline", data: poolData({ totalShares: 0n, outstanding: 0n }) },
        label: "pool",
      }),
      output({
        address: this.address,
        value: { lovelace: NODE_LOVELACE, [this.unit(NODE_PREFIX)]: 1n },
        datum: { type: "inline", data: nodeData({ key: "", next: null }) },
        label: "registry head",
      }),
    ]);
  }

  /**
   * Lock the Fundora script as a reference script at the protocol address,
   * with no datum: the validator rejects spending a datum-less output, so the
   * reference stays there for good and every later transaction stays small.
   */
  async publishReferenceScript(): Promise<BuiltTx> {
    return this.build([
      output({
        address: this.address,
        value: {},
        scriptRef: { code: this.scripts.code, version: LANGUAGE_VERSION },
        label: "reference",
      }),
    ]);
  }

  /** The admin approves a merchant (the off-chain KYB happens before this). */
  async registerMerchant(m: {
    id: string;
    name: string;
    line: Line;
    feeBps: number;
    payout: string;
  }): Promise<BuiltTx> {
    const idHex = stringToHex(m.id);
    if (idHex.length === 0 || idHex.length > 56) throw new Error("Merchant id must be 1–28 bytes");
    if (m.feeBps < 0 || m.feeBps > 1000) throw new Error("Merchant fee must be 0–1000 bps");
    const cfg = await this.config();
    const merchant: Merchant = {
      merchantId: idHex,
      name: m.name,
      line: m.line,
      feeBps: BigInt(m.feeBps),
      payout: m.payout,
    };
    const name = merchantTokenName(idHex);
    return this.build([
      mint.plutus({
        script: this.script(),
        policyId: this.policyId,
        redeemer: { data: MintRedeemer.RegisterMerchant(idHex) },
        assets: { [name]: 1n },
      }),
      output({
        address: this.address,
        value: { [this.unit(name)]: 1n },
        datum: { type: "inline", data: merchantData(merchant) },
        label: "merchant",
      }),
      referenceInput({ utxo: await this.settingsUtxo(), label: "settings" }),
      guard.pubKey({ keyHash: cfg.admin }),
    ]);
  }

  // --------------------------------------------------------------- buyers

  /**
   * Open the connected wallet's credit profile, at level 1, and insert the
   * wallet into the profile registry after the node that precedes it. The
   * contract checks the order, so a wallet can only ever hold one profile.
   */
  async openProfile(): Promise<BuiltTx> {
    const { keyHash } = await this.walletKey();
    if (await this.profile(keyHash)) throw new Error("This wallet already has a Fundora profile");
    const prev = registryPredecessor(await this.registry(), keyHash);
    if (!prev) throw new Error("This wallet is already in the profile registry");
    const name = profileTokenName(keyHash);
    const node = nodeTokenName(keyHash);
    return this.build([
      spend.plutus({
        utxo: prev.utxo,
        script: this.script(),
        redeemer: { data: SpendRedeemer.Link },
        label: "registry node",
      }),
      mint.plutus({
        script: this.script(),
        policyId: this.policyId,
        redeemer: { data: MintRedeemer.OpenProfile(keyHash) },
        assets: { [name]: 1n, [node]: 1n },
      }),
      output({
        address: this.address,
        value: { lovelace: PROFILE_LOVELACE, [this.unit(name)]: 1n },
        datum: { type: "inline", data: profileData(freshProfile(keyHash)) },
        label: "profile",
      }),
      output({
        address: this.address,
        value: valueOf(prev.utxo),
        datum: { type: "inline", data: nodeData({ ...prev.node, next: keyHash }) },
        label: "registry node",
      }),
      output({
        address: this.address,
        value: { lovelace: NODE_LOVELACE, [this.unit(node)]: 1n },
        datum: { type: "inline", data: nodeData({ key: keyHash, next: prev.node.next }) },
        label: "new registry node",
      }),
      referenceInput({ utxo: await this.settingsUtxo(), label: "settings" }),
      guard.pubKey({ keyHash }),
      metadata({ metadataLabel: 721, value: profileMetadata(this.policyId, name, keyHash) }),
    ]);
  }

  /** What a purchase would look like for `buyer`, with every check the chain makes. */
  async previewPurchase(args: {
    buyer: string;
    merchantId: string;
    price: bigint;
    downPayment?: bigint;
  }): Promise<{ quote: Quote; profile: Profile; merchant: Merchant; problems: string[] }> {
    const [prof, merch, pool, cfg] = await Promise.all([
      this.profile(args.buyer),
      this.merchant(stringToHex(args.merchantId)),
      this.pool(),
      this.config(),
    ]);
    if (!prof) throw new Error("Open your Fundora profile first");
    if (!merch) throw new Error(`Unknown merchant "${args.merchantId}"`);
    const { profile } = prof;
    const { merchant } = merch;
    const q = quote(profile.level, args.price, Number(merchant.feeBps), args.downPayment);
    const used = (merchant.line === "daily" ? profile.usedDaily : profile.usedMain) + q.principal;
    const problems: string[] = [];
    if (cfg.paused) problems.push("Fundora is paused: new purchases are on hold");
    if (profile.frozen) problems.push("This profile is frozen after a default");
    if (used > lineLimit(merchant.line, profile.level))
      problems.push("The purchase exceeds the available credit line");
    if (q.poolPayout > pool.liquidity) problems.push("The liquidity pool cannot fund this purchase now");
    if (q.principal < BigInt(installments(profile.level)))
      problems.push("The financed amount is too small");
    if (q.poolPayout <= 0n) problems.push("Nothing left to finance after the merchant fee");
    return { quote: q, profile, merchant, problems };
  }

  /**
   * Buy now, pay later: the buyer pays the down payment, the pool pays the
   * merchant the rest minus the merchant fee, and a plan NFT records the debt.
   */
  async purchase(args: { merchantId: string; price: bigint; downPayment?: bigint }): Promise<{
    built: BuiltTx;
    plan: Plan;
  }> {
    const { keyHash } = await this.walletKey();
    const preview = await this.previewPurchase({ buyer: keyHash, ...args });
    if (preview.problems.length > 0) throw new Error(preview.problems.join("; "));
    const { quote: q, merchant } = preview;
    const [prof, pool, cfg, settingsUtxo, merch] = await Promise.all([
      this.profile(keyHash),
      this.pool(),
      this.config(),
      this.settingsUtxo(),
      this.merchant(merchant.merchantId),
    ]);
    const profile = prof!.profile;
    const from = await chainTime(this.provider);
    const planName = planTokenName(prof!.utxo.input);

    const plan: Plan = {
      planId: planName,
      buyer: keyHash,
      merchantId: merchant.merchantId,
      line: merchant.line,
      price: q.price,
      downPayment: q.downPayment,
      principal: q.principal,
      remaining: q.principal,
      installment: q.installment,
      installmentsTotal: q.installments,
      installmentsPaid: 0,
      intervalMs: BigInt(cfg.intervalMs),
      nextDue: BigInt(from + cfg.intervalMs),
      graceMs: BigInt(cfg.graceMs),
      lateFeeBps: BigInt(cfg.lateFeeBps),
    };
    const points = profile.points + toPoints(q.downPayment);
    const nextProfile: Profile = {
      ...profile,
      usedMain: merchant.line === "main" ? profile.usedMain + q.principal : profile.usedMain,
      usedDaily: merchant.line === "daily" ? profile.usedDaily + q.principal : profile.usedDaily,
      points,
      level: levelForPoints(points),
      activePlans: profile.activePlans + 1n,
    };

    const built = await this.build([
      spend.plutus({
        utxo: pool.utxo,
        script: this.script(),
        redeemer: { data: SpendRedeemer.ViaPurchase },
        label: "pool",
      }),
      spend.plutus({
        utxo: prof!.utxo,
        script: this.script(),
        redeemer: { data: SpendRedeemer.ViaPurchase },
        label: "profile",
      }),
      mint.plutus({
        script: this.script(),
        policyId: this.policyId,
        redeemer: { data: MintRedeemer.OpenPlan },
        assets: { [planName]: 1n },
      }),
      output({
        address: merchant.payout,
        value: { [this.stableUnit]: q.price - q.merchantFee },
        label: "merchant payout",
      }),
      output({
        address: this.address,
        value: adjust(valueOf(pool.utxo), this.stableUnit, -q.poolPayout),
        datum: {
          type: "inline",
          data: poolData({ ...pool.state, outstanding: pool.state.outstanding + q.principal }),
        },
        label: "pool",
      }),
      output({
        address: this.address,
        value: valueOf(prof!.utxo),
        datum: { type: "inline", data: profileData(nextProfile) },
        label: "profile",
      }),
      output({
        address: this.address,
        value: { lovelace: PLAN_LOVELACE, [this.unit(planName)]: 1n },
        datum: { type: "inline", data: planData(plan) },
        label: "plan",
      }),
      referenceInput({ utxo: merch!.utxo, label: "merchant" }),
      referenceInput({ utxo: settingsUtxo, label: "settings" }),
      guard.pubKey({ keyHash }),
      validity({ from, until: from + this.ttl }),
      metadata({
        metadataLabel: 721,
        value: planMetadata(this.policyId, planName, {
          price: q.price,
          principal: q.principal,
          installmentsTotal: q.installments,
          merchantName: merchant.name,
        }),
      }),
    ]);
    return { built, plan };
  }

  /**
   * Pay the next installment of a plan. Anyone may pay it (a friend, an
   * employer); the buyer's profile earns the points. On time (by the due date
   * plus grace) it earns 2 points per fUSD; late, it carries the late fee and
   * costs a level. The last installment burns the plan NFT.
   */
  async pay(planUtxo: UTxO): Promise<{ built: BuiltTx; onTime: boolean; amount: bigint }> {
    const datum = this.decode(planUtxo);
    if (datum?.kind !== "plan") throw new Error("Not a Fundora plan");
    const plan = datum.plan;
    const [prof, pool] = await Promise.all([this.profile(plan.buyer), this.pool()]);
    if (!prof) throw new Error("The buyer's profile was not found");

    const now = await chainTime(this.provider);
    const deadline = Number(plan.nextDue + plan.graceMs);
    let range: { from: number; until: number };
    let onTime: boolean;
    if (now > deadline) {
      onTime = false;
      range = { from: now, until: now + this.ttl };
    } else if (deadline - now >= 60_000) {
      onTime = true;
      range = { from: now, until: Math.min(now + this.ttl, deadline) };
    } else {
      throw new Error("The payment window closes in under a minute: wait for it to pass, then pay");
    }

    const due = nextDueAmount(plan);
    const lateFee = onTime ? 0n : (due * plan.lateFeeBps) / BPS;
    const isLast = plan.installmentsPaid + 1 === plan.installmentsTotal;
    const nextProfile = profileAfterPayment(prof.profile, plan, onTime);

    const parts: PartEntry[] = [
      spend.plutus({
        utxo: planUtxo,
        script: this.script(),
        redeemer: { data: SpendRedeemer.Pay },
        label: "plan",
      }),
      spend.plutus({
        utxo: pool.utxo,
        script: this.script(),
        redeemer: { data: SpendRedeemer.ViaPlan },
        label: "pool",
      }),
      spend.plutus({
        utxo: prof.utxo,
        script: this.script(),
        redeemer: { data: SpendRedeemer.ViaPlan },
        label: "profile",
      }),
      output({
        address: this.address,
        value: adjust(valueOf(pool.utxo), this.stableUnit, due + lateFee),
        datum: {
          type: "inline",
          data: poolData({ ...pool.state, outstanding: pool.state.outstanding - due }),
        },
        label: "pool",
      }),
      output({
        address: this.address,
        value: valueOf(prof.utxo),
        datum: { type: "inline", data: profileData(nextProfile) },
        label: "profile",
      }),
      validity(range),
    ];
    if (isLast) {
      parts.push(
        mint.plutus({
          script: this.script(),
          policyId: this.policyId,
          redeemer: { data: MintRedeemer.BurnPlan },
          assets: { [plan.planId]: -1n },
        }),
      );
    } else {
      parts.push(
        output({
          address: this.address,
          value: valueOf(planUtxo),
          datum: {
            type: "inline",
            data: planData({
              ...plan,
              installmentsPaid: plan.installmentsPaid + 1,
              remaining: plan.remaining - due,
              nextDue: plan.nextDue + plan.intervalMs,
            }),
          },
          label: "plan",
        }),
      );
    }
    return { built: await this.build(parts), onTime, amount: due + lateFee };
  }

  /**
   * Write off a plan more than 28 days past due: the pool books the loss and
   * the buyer's profile is frozen. Anyone may submit it, and keeps the plan's
   * locked ADA for doing so.
   */
  async writeOff(planUtxo: UTxO): Promise<BuiltTx> {
    const datum = this.decode(planUtxo);
    if (datum?.kind !== "plan") throw new Error("Not a Fundora plan");
    const plan = datum.plan;
    const [prof, pool] = await Promise.all([this.profile(plan.buyer), this.pool()]);
    if (!prof) throw new Error("The buyer's profile was not found");
    const now = await chainTime(this.provider);
    if (now <= Number(plan.nextDue) + DEFAULT_AFTER_MS) throw new Error("The plan is not in default yet");

    const p = prof.profile;
    const nextProfile: Profile = {
      ...p,
      usedMain: plan.line === "main" ? p.usedMain - plan.remaining : p.usedMain,
      usedDaily: plan.line === "daily" ? p.usedDaily - plan.remaining : p.usedDaily,
      level: 1,
      points: 0n,
      activePlans: p.activePlans - 1n,
      latePayments: p.latePayments + 1n,
      frozen: true,
    };
    return this.build([
      spend.plutus({ utxo: planUtxo, script: this.script(), redeemer: { data: SpendRedeemer.WriteOff } }),
      spend.plutus({ utxo: pool.utxo, script: this.script(), redeemer: { data: SpendRedeemer.ViaPlan } }),
      spend.plutus({ utxo: prof.utxo, script: this.script(), redeemer: { data: SpendRedeemer.ViaPlan } }),
      mint.plutus({
        script: this.script(),
        policyId: this.policyId,
        redeemer: { data: MintRedeemer.BurnPlan },
        assets: { [plan.planId]: -1n },
      }),
      output({
        address: this.address,
        value: valueOf(pool.utxo),
        datum: {
          type: "inline",
          data: poolData({ ...pool.state, outstanding: pool.state.outstanding - plan.remaining }),
        },
      }),
      output({
        address: this.address,
        value: valueOf(prof.utxo),
        datum: { type: "inline", data: profileData(nextProfile) },
      }),
      validity({ from: now, until: now + this.ttl }),
    ]);
  }

  // ------------------------------------------------------------ liquidity

  /** fLP shares a deposit of `amount` would mint. */
  static sharesFor(pool: PoolView, amount: bigint): bigint {
    if (pool.state.totalShares === 0n) return amount;
    if (pool.nav === 0n) return 0n;
    return (amount * pool.state.totalShares) / pool.nav;
  }

  /** Stablecoins burning `shares` fLP would return (capped at the pool's liquidity). */
  static redeemValue(pool: PoolView, shares: bigint): bigint {
    if (pool.state.totalShares === 0n) return 0n;
    const owed = (shares * pool.nav) / pool.state.totalShares;
    return owed < pool.liquidity ? owed : pool.liquidity;
  }

  /** Add stablecoins to the credit pool and receive fLP shares. */
  async deposit(amount: bigint): Promise<{ built: BuiltTx; shares: bigint }> {
    const pool = await this.pool();
    const shares = Fundora.sharesFor(pool, amount);
    if (amount <= 0n || shares <= 0n) throw new Error("Deposit too small");
    const built = await this.build([
      spend.plutus({
        utxo: pool.utxo,
        script: this.script(),
        redeemer: { data: SpendRedeemer.Deposit },
        label: "pool",
      }),
      mint.plutus({
        script: this.script(),
        policyId: this.policyId,
        redeemer: { data: MintRedeemer.MintShares },
        assets: { [LP_TOKEN]: shares },
      }),
      output({
        address: this.address,
        value: adjust(valueOf(pool.utxo), this.stableUnit, amount),
        datum: {
          type: "inline",
          data: poolData({ ...pool.state, totalShares: pool.state.totalShares + shares }),
        },
        label: "pool",
      }),
      referenceInput({ utxo: await this.settingsUtxo(), label: "settings" }),
    ]);
    return { built, shares };
  }

  /** Burn fLP shares and take out their value in stablecoins. Never paused. */
  async withdraw(shares: bigint): Promise<{ built: BuiltTx; amount: bigint }> {
    const pool = await this.pool();
    const amount = Fundora.redeemValue(pool, shares);
    if (shares <= 0n || amount <= 0n) throw new Error("Nothing to withdraw");
    const built = await this.build([
      spend.plutus({
        utxo: pool.utxo,
        script: this.script(),
        redeemer: { data: SpendRedeemer.Withdraw },
        label: "pool",
      }),
      mint.plutus({
        script: this.script(),
        policyId: this.policyId,
        redeemer: { data: MintRedeemer.MintShares },
        assets: { [LP_TOKEN]: -shares },
      }),
      output({
        address: this.address,
        value: adjust(valueOf(pool.utxo), this.stableUnit, -amount),
        datum: {
          type: "inline",
          data: poolData({ ...pool.state, totalShares: pool.state.totalShares - shares }),
        },
        label: "pool",
      }),
    ]);
    return { built, amount };
  }

  // ---------------------------------------------------------------- faucet

  /** Mint test fUSD to the connected wallet (test networks only). */
  async faucet(amount: bigint = FAUCET_MAX): Promise<BuiltTx> {
    const fusd = fusdScript();
    if (fusd.policyId !== this.deployment.stable.policyId) {
      throw new Error("This deployment's stablecoin is not the fUSD test faucet");
    }
    if (amount <= 0n || amount > FAUCET_MAX) throw new Error("The faucet mints 1 to 10,000 fUSD at a time");
    const { address } = await this.walletKey();
    return this.build([
      mint.plutus({
        script: { code: fusd.code, version: LANGUAGE_VERSION },
        redeemer: { data: mConStr0([]) },
        assets: { [FUSD_TOKEN]: amount },
      }),
      output({ address, value: { [fusd.policyId + FUSD_TOKEN]: amount }, label: "fUSD" }),
    ]);
  }
}
