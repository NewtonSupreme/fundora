import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { config as loadDotenv } from "dotenv";
import {
  BlockfrostProvider,
  customNetwork,
  KoiosProvider,
  MeshWallet,
  type NetworkInput,
  YaciProvider,
} from "@meshsdk/core";

import { Fundora, type FundoraDeployment, fundoraScripts } from "./fundora.js";
import { chainTime } from "./settings.js";

// Node-only helpers: configuration from the environment, the deployment file,
// a provider + mnemonic wallet. Frontends import the package root instead.

const NETWORK_IDS = { preview: 0, preprod: 0, mainnet: 1 } as const;
export type Network = keyof typeof NETWORK_IDS;

// Demeter's Blockfrost-compatible API, authenticated by the key in the hostname.
const demeterUrl = (network: Network, apiKey: string) =>
  `https://${apiKey}.cardano-${network}.blockfrost-m1.demeter.run/api/v0`;

// How this project reaches the chain, first match wins:
//   • INDEXER_URL           → a local devnet (Yaci DevKit), via the shared ../.env seam
//   • BLOCKFROST_PROJECT_ID → Blockfrost
//   • DEMETER_API_KEY       → Demeter's Blockfrost-compatible endpoint
//   • otherwise             → Koios public API (no key, rate-limited)
export type ChainProvider = BlockfrostProvider | YaciProvider | KoiosProvider;

export type ProviderConfig =
  | { kind: "yaci"; url: string; adminUrl?: string }
  | { kind: "blockfrost"; url: string }
  | { kind: "blockfrost-key"; projectId: string }
  | { kind: "koios"; network: Network; token?: string };

export type FundoraEnv = {
  network: Network;
  networkId: 0 | 1;
  provider: ProviderConfig;
  mnemonic: string[];
  /** "devnet" on a local devnet, else the public network's name. */
  deploymentName: string;
};

export type EnvResult = { ok: true; env: FundoraEnv } | { ok: false; missing: string[] };

/**
 * Load configuration from the shared `../.env` (network + infrastructure) and
 * the gitignored `.env.local` (secrets), never overriding `process.env`.
 */
export function loadEnv(envFiles = ["../.env", ".env.local", ".env"]): EnvResult {
  for (const path of envFiles) {
    if (existsSync(path)) loadDotenv({ path, override: false, quiet: true } as never);
  }
  const network = (process.env.CARDANO_NETWORK ?? "preprod") as Network;
  const mnemonicRaw = process.env.MNEMONIC ?? "";
  const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
  const blockfrost = (process.env.BLOCKFROST_PROJECT_ID ?? "").trim();
  const demeter = (process.env.DEMETER_API_KEY ?? "").trim();
  const koiosToken = (process.env.KOIOS_API_TOKEN ?? "").trim();

  const missing: string[] = [];
  if (!(network in NETWORK_IDS)) missing.push("CARDANO_NETWORK (one of preview|preprod|mainnet)");
  const net: Network = network in NETWORK_IDS ? network : "preprod";

  let provider: ProviderConfig;
  if (indexerUrl) {
    const adminUrl = (process.env.YACI_ADMIN_URL ?? "").trim();
    provider = { kind: "yaci", url: indexerUrl, adminUrl: adminUrl || undefined };
  } else if (blockfrost) {
    provider = { kind: "blockfrost-key", projectId: blockfrost };
  } else if (demeter) {
    provider = { kind: "blockfrost", url: demeterUrl(net, demeter) };
  } else {
    provider = { kind: "koios", network: net, token: koiosToken || undefined };
  }

  if (!mnemonicRaw.trim()) missing.push("MNEMONIC");
  if (missing.length > 0) return { ok: false, missing };
  return {
    ok: true,
    env: {
      network: net,
      networkId: NETWORK_IDS[net],
      provider,
      mnemonic: mnemonicRaw.trim().split(/\s+/),
      deploymentName: provider.kind === "yaci" ? "devnet" : net,
    },
  };
}

/** Construct the chain provider described by the resolved environment. */
export function createProvider(config: ProviderConfig): ChainProvider {
  switch (config.kind) {
    case "yaci":
      return config.adminUrl ? new YaciProvider(config.url, config.adminUrl) : new YaciProvider(config.url);
    case "blockfrost":
      return new BlockfrostProvider(config.url);
    case "blockfrost-key":
      return new BlockfrostProvider(config.projectId);
    case "koios":
      return new KoiosProvider(config.network === "mainnet" ? "api" : config.network, config.token ?? "");
  }
}

export function describeProvider(config: ProviderConfig): string {
  switch (config.kind) {
    case "yaci":
      return `local devnet (${config.url})`;
    case "blockfrost":
      return "Demeter (Blockfrost-compatible)";
    case "blockfrost-key":
      return "Blockfrost";
    case "koios":
      return "Koios";
  }
}

/**
 * The network to build for. A public network is known by name. A local
 * devnet is described as a `customNetwork` with its own slot clock (it
 * restarts with a new genesis): its slot length and epoch length from the
 * indexer's `/genesis` when it serves one (else 1 s slots), and its start from
 * the latest block's time and slot.
 */
export async function resolveNetwork(
  env: FundoraEnv,
  provider: ChainProvider,
): Promise<NetworkInput> {
  if (env.provider.kind !== "yaci") return env.network;

  let slotLengthMs = 1000;
  let epochLength = 432000;
  let magic: number | undefined;
  try {
    const genesis = await provider.get("genesis");
    if (Number(genesis?.slot_length) > 0) slotLengthMs = Number(genesis.slot_length) * 1000;
    if (Number(genesis?.epoch_length) > 0) epochLength = Number(genesis.epoch_length);
    if (Number.isSafeInteger(genesis?.network_magic)) magic = genesis.network_magic;
  } catch {
    // No genesis endpoint (Yaci Store): keep the devnet default of 1 s slots.
  }
  const block = await provider.get("blocks/latest");
  const slot = Number(block?.slot);
  const time = Number(block?.time);
  if (!Number.isFinite(slot) || !Number.isFinite(time)) {
    throw new Error("The devnet returned no latest block to derive its slot timing");
  }
  return customNetwork({
    name: "devnet",
    magic,
    systemStart: time * 1000 - slot * slotLengthMs,
    slotLengthMs,
    epochLength,
  });
}

/**
 * Where a deployment is recorded: ../deployments/<name>.json, beside the
 * README that quotes it. It names public chain data only, so it is committed
 * for public networks (the frontend reads it); devnet.json is gitignored.
 */
export const deploymentPath = (name: string) => `../deployments/${name}.json`;

export function loadDeployment(name: string): FundoraDeployment | null {
  const path = deploymentPath(name);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf-8")) as FundoraDeployment;
}

export function saveDeployment(name: string, deployment: FundoraDeployment): void {
  const path = deploymentPath(name);
  mkdirSync(dirname(path), { recursive: true });
  const networkId = name === "mainnet" ? 1 : 0;
  const ok = deployment.poolSeed.txHash.length === 64;
  const derived = ok ? fundoraScripts(deployment, networkId) : null;
  const record: FundoraDeployment = {
    ...deployment,
    ...(derived && {
      scriptHash: derived.policyId,
      address: derived.address,
      settingsPolicyId: derived.settings.policyId,
      settingsAddress: derived.settings.address,
    }),
  };
  writeFileSync(path, `${JSON.stringify(record, null, 2)}\n`);
}

/** A provider and an initialised mnemonic wallet sharing it (shared UTxO cache). */
export async function createWalletFromEnv(env: FundoraEnv): Promise<{
  wallet: MeshWallet;
  provider: ChainProvider;
}> {
  const provider = createProvider(env.provider);
  const wallet = new MeshWallet({
    networkId: env.networkId,
    fetcher: provider,
    submitter: provider,
    key: { type: "mnemonic", words: env.mnemonic },
  });
  await wallet.init();
  return { wallet, provider };
}

/** Provider, wallet, network and the Fundora client for a recorded deployment. */
export async function createFundoraFromEnv(env: FundoraEnv, deployment: FundoraDeployment) {
  const { wallet, provider } = await createWalletFromEnv(env);
  const network = await resolveNetwork(env, provider);
  const txTtlMs = env.provider.kind === "yaci" ? 120_000 : undefined;
  const fundora = new Fundora({ provider, network, wallet, deployment, txTtlMs });
  return { fundora, wallet, provider, network };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Wait until a submitted tx is on chain (its outputs are queryable). Indexers
 * return 404 for a not-yet-included tx, so errors are retried. With `address`,
 * also wait until that address lists the tx's outputs: a public indexer can
 * serve a tx before its address index catches up, and the next command would
 * see a stale wallet.
 */
export async function waitForTx(
  provider: ChainProvider,
  txHash: string,
  address?: string,
  timeoutMs = 180_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if (
        (await provider.fetchUTxOs(txHash)).length > 0 &&
        (address === undefined ||
          (await provider.fetchAddressUTxOs(address)).some((u) => u.input.txHash === txHash))
      )
        return;
    } catch {
      // not indexed yet
    }
    await wait(2000);
  }
  throw new Error(`tx ${txHash} was not confirmed in time`);
}

/**
 * Wait until the chain (its latest block) reaches `time` (POSIX ms), so a
 * validity range starting there is accepted.
 */
export async function waitUntil(
  provider: ChainProvider,
  time: number,
  timeoutMs = 600_000,
): Promise<void> {
  const ms = time - Date.now();
  if (ms > 0) await wait(ms);
  const deadline = Date.now() + timeoutMs;
  while ((await chainTime(provider)) < time) {
    if (Date.now() > deadline) throw new Error("the chain did not advance in time");
    await wait(2000);
  }
}

/**
 * On a local Yaci devnet, fund an address from the built-in faucet so a fresh
 * wallet has something to spend. No-op on Demeter (use a pre-funded wallet
 * there). Requires YACI_ADMIN_URL to have been published to ../.env by the
 * devnet's `just dev`.
 *
 * `ada` is the amount in **ADA** (Yaci's topup unit), not lovelace.
 */
export async function topupOnDevnet(
  provider: ChainProvider,
  address: string,
  ada: string,
): Promise<boolean> {
  if (provider instanceof YaciProvider) {
    await provider.addressTopup(address, ada);
    return true;
  }
  return false;
}
