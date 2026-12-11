import {
  type BuiltTx,
  type Data,
  deserializeAddress,
  deserializeDatum,
  type IFetcher,
  type ISubmitter,
  mConStr0,
  mConStr1,
  networkConfig,
  type NetworkInput,
  resolveScriptHash,
  toMeshUtxo,
  TxBuilder,
  type TxWallet,
  type UTxO,
} from "@meshsdk/core";
import {
  applyParts,
  launchParts,
  proposalTiming,
  proposeParts,
  SETTINGS_TOKEN_NAME,
  type SettingsDatum,
  type SettingsParams,
  settingsScriptAddress,
  settingsTypedScript,
} from "@contracts-library/meshjs";

// Fundora's governed configuration, held in a contracts-library Settings
// instance (beta) and driven through @contracts-library/meshjs. The Fundora
// validators read it as a reference input (on-chain/lib/protocol_settings.ak).
// Changing it takes two transactions: `propose` writes the new value as
// pending, and `apply` makes it current once `applyDelay` ms have passed since
// the proposal's validity window closed — so users get notice of any change.
//
// Version note: @contracts-library/meshjs ships the Settings validator that
// the on-chain code reads through contracts-library-aiken; bump them together.
// No Node-only dependencies.

/** Reads chain state and submits. Every Mesh provider is both. */
export type ChainIO = IFetcher & ISubmitter;

/** How long a propose transaction stays valid. */
export const PROPOSE_TTL_MS = 180_000;

export const DAY_MS = 86_400_000;

/** Lovelace locked with the Settings NFT: enough for a datum holding a proposal. */
export const SETTINGS_LOVELACE = 3_000_000n;

/** The configuration the Fundora validators read. */
export type FundoraConfig = {
  /** Blocks new profiles, purchases and deposits. Repayments stay open. */
  paused: boolean;
  /** Key hash that approves merchants. */
  admin: string;
  /** Time between installments. */
  intervalMs: number;
  /** Extra time after a due date before a payment counts as late. */
  graceMs: number;
  /** Late fee on an overdue installment, basis points. */
  lateFeeBps: number;
};

/** Cashea-like defaults: installments every 14 days, 3 days grace, 5% late fee. */
export function defaultConfig(admin: string): FundoraConfig {
  return { paused: false, admin, intervalMs: 14 * DAY_MS, graceMs: 3 * DAY_MS, lateFeeBps: 500 };
}

/** The chain's "now": the latest block's time (POSIX ms). */
export async function chainTime(fetcher: IFetcher): Promise<number> {
  try {
    // Blockfrost, Demeter, Yaci Store.
    const block = await fetcher.get("blocks/latest");
    if (Number.isFinite(Number(block?.time))) return Number(block.time) * 1000;
  } catch {
    // fall through to Koios
  }
  const tip = await fetcher.get("tip");
  const time = Number((Array.isArray(tip) ? tip[0] : tip)?.block_time);
  if (!Number.isFinite(time)) throw new Error("Could not read the chain tip's time");
  return time * 1000;
}

/** Everything needed to re-derive a Settings instance. */
export type SettingsDeployment = {
  seedUtxo: { txHash: string; outputIndex: number };
  /** Payment key hash allowed to propose and apply changes. */
  authKeyHash: string;
  /** Minimum ms between a proposal's validity window and its apply. */
  applyDelay: number;
};

export type SettingsState = {
  config: FundoraConfig;
  pending: { config: FundoraConfig; applyAfter: number } | null;
};

/** The Settings NFT and address the Fundora validators read. */
export type SettingsRef = { policyId: string; tokenName: string; address: string };

export function settingsParams(deployment: SettingsDeployment): SettingsParams {
  const auth = { kind: "key", hash: deployment.authKeyHash } as const;
  return {
    seedUtxo: deployment.seedUtxo,
    proposeAuth: auth,
    applyAuth: auth,
    applyDelay: deployment.applyDelay,
    settingsTokenName: SETTINGS_TOKEN_NAME,
  };
}

/** The typed variant only accepts `Constr(0, [_])`, which `ProtocolSettings` is. */
export function settingsScriptFor(deployment: SettingsDeployment) {
  return settingsTypedScript(settingsParams(deployment));
}

export function settingsRefFor(deployment: SettingsDeployment, networkId: number): SettingsRef {
  const script = settingsScriptFor(deployment);
  return {
    policyId: resolveScriptHash(script.code, script.version),
    tokenName: SETTINGS_TOKEN_NAME,
    address: settingsScriptAddress(script, networkId),
  };
}

/** `ProtocolSettings { config: FundoraConfig { .. } }` as Plutus data. */
export function protocolSettingsData(c: FundoraConfig): Data {
  return mConStr0([
    mConStr0([
      c.paused ? mConStr1([]) : mConStr0([]),
      c.admin,
      BigInt(c.intervalMs),
      BigInt(c.graceMs),
      BigInt(c.lateFeeBps),
    ]),
  ]);
}

type PJ = { constructor?: number | bigint; fields?: PJ[]; int?: number | bigint; bytes?: string };

function constrIndex(value: PJ | undefined): number | null {
  const index = value?.constructor;
  return typeof index === "number" || typeof index === "bigint" ? Number(index) : null;
}

function decodeConfig(value: PJ | undefined): FundoraConfig {
  const inner = value?.fields?.[0];
  const f = inner?.fields ?? [];
  if (constrIndex(value) !== 0 || constrIndex(inner) !== 0 || f.length !== 5) {
    throw new Error("Settings value is not a Fundora ProtocolSettings record");
  }
  return {
    paused: constrIndex(f[0]) === 1,
    admin: String(f[1]?.bytes ?? ""),
    intervalMs: Number(f[2]?.int),
    graceMs: Number(f[3]?.int),
    lateFeeBps: Number(f[4]?.int),
  };
}

const decodeOption = (value: PJ | undefined): PJ | null =>
  constrIndex(value) === 0 ? (value?.fields?.[0] ?? null) : null;

/** Decode the Settings UTxO's inline datum. */
export function decodeSettings(datumCbor: string): { state: SettingsState; datum: SettingsDatum } {
  const json = deserializeDatum<PJ>(datumCbor);
  const [current, next, nextApply] = json.fields ?? [];
  const config = decodeConfig(current);
  const nextValue = decodeOption(next);
  const nextApplyValue = decodeOption(nextApply);
  const pending =
    nextValue && nextApplyValue?.int !== undefined
      ? { config: decodeConfig(nextValue), applyAfter: Number(nextApplyValue.int) }
      : null;
  return {
    state: { config, pending },
    datum: {
      current: protocolSettingsData(config),
      next: pending ? protocolSettingsData(pending.config) : null,
      nextApply: pending ? pending.applyAfter : null,
    },
  };
}

function paymentKeyHash(address: string): string {
  const { pubKeyHash } = deserializeAddress(address);
  if (!pubKeyHash) throw new Error("The wallet's change address has no payment key");
  return pubKeyHash;
}

/** The UTxO holding the settings NFT, or undefined if it isn't on chain. */
export async function findSettingsUtxo(fetcher: IFetcher, ref: SettingsRef): Promise<UTxO | undefined> {
  const utxos = await fetcher.fetchAddressUTxOs(ref.address, ref.policyId + ref.tokenName);
  return utxos.find((u) => u.output.plutusData !== undefined);
}

export type SettingsInput = {
  provider: ChainIO;
  wallet: TxWallet;
  network: NetworkInput;
};

/**
 * Launch a new Settings instance owned by the wallet's key, holding `config`
 * (default: Cashea-like terms with the wallet as admin). Returns the built,
 * UNSIGNED transaction and the deployment to persist once it is submitted.
 */
export async function launchSettings(
  input: SettingsInput & { applyDelay?: number; config?: Partial<FundoraConfig> },
): Promise<{ built: BuiltTx; deployment: SettingsDeployment; config: FundoraConfig }> {
  const builder = new TxBuilder({ network: input.network, provider: input.provider });
  const { utxos, changeAddress } = await builder.readPayer(input.wallet);
  const seed = utxos[0];
  if (seed === undefined) throw new Error("No UTxOs found in wallet");

  const authKeyHash = paymentKeyHash(changeAddress);
  const deployment: SettingsDeployment = {
    seedUtxo: { txHash: seed.txHash, outputIndex: seed.outputIndex },
    authKeyHash,
    applyDelay: input.applyDelay ?? 0,
  };
  const config = { ...defaultConfig(authKeyHash), ...input.config };

  const parts = launchParts({
    script: settingsScriptFor(deployment),
    seedUtxo: toMeshUtxo(seed),
    datum: { current: protocolSettingsData(config), next: null, nextApply: null },
    applyAuth: { kind: "key", hash: authKeyHash },
    // Room for a pending proposal in the datum (the output's value never changes).
    minUtxoLovelace: SETTINGS_LOVELACE,
    networkId: networkConfig(input.network).networkId === 1 ? 1 : 0,
  });
  const built = await builder.build(parts, { payer: input.wallet });
  return { built, deployment, config };
}

/** A launched Settings instance: read it, propose a change, apply it. */
export class ProtocolSettings {
  readonly ref: SettingsRef;
  private readonly input: SettingsInput;
  private readonly deployment: SettingsDeployment;
  private readonly builder: TxBuilder;

  constructor(input: SettingsInput & { deployment: SettingsDeployment }) {
    this.input = input;
    this.deployment = input.deployment;
    this.ref = settingsRefFor(input.deployment, networkConfig(input.network).networkId);
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
  }

  async fetch(): Promise<{ utxo: UTxO; state: SettingsState; datum: SettingsDatum }> {
    const utxo = await findSettingsUtxo(this.input.provider, this.ref);
    if (utxo === undefined) {
      throw new Error(`Settings UTxO not found at ${this.ref.address}. Run \`just deploy\` first.`);
    }
    return { utxo, ...decodeSettings(utxo.output.plutusData!) };
  }

  async read(): Promise<SettingsState> {
    return (await this.fetch()).state;
  }

  /** Propose a new configuration. Returns the UNSIGNED tx and when it can apply. */
  async propose(config: FundoraConfig, now?: number): Promise<{ built: BuiltTx; applyAfter: number }> {
    const validFrom = now ?? (await chainTime(this.input.provider));
    const { utxo, datum } = await this.fetch();
    const timing = { validFrom, applyDelay: this.deployment.applyDelay, ttlMs: PROPOSE_TTL_MS };
    const parts = proposeParts({
      ...timing,
      script: settingsScriptFor(this.deployment),
      settingsUtxo: utxo,
      datum,
      newValue: protocolSettingsData(config),
      proposeAuth: { kind: "key", hash: this.deployment.authKeyHash },
    });
    const built = await this.builder.build(parts, { payer: this.input.wallet });
    return { built, applyAfter: proposalTiming(timing).nextApply };
  }

  /** Propose the current configuration with `paused` flipped. */
  async proposePaused(paused: boolean, now?: number) {
    const { config } = await this.read();
    return this.propose({ ...config, paused }, now);
  }

  /** Make the pending proposal current. Returns the UNSIGNED tx. */
  async apply(now?: number): Promise<BuiltTx> {
    const validFrom = now ?? (await chainTime(this.input.provider));
    const { utxo, datum } = await this.fetch();
    const parts = applyParts({
      script: settingsScriptFor(this.deployment),
      settingsUtxo: utxo,
      datum,
      validFrom,
      applyAuth: { kind: "key", hash: this.deployment.authKeyHash },
    });
    return this.builder.build(parts, { payer: this.input.wallet });
  }
}
