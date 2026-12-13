import { BlockfrostProvider, KoiosProvider } from "@meshsdk/core";
import type { FundoraDeployment } from "fundora-off-chain";

export type PublicNetwork = "preprod" | "preview" | "mainnet";

export const NETWORK = (import.meta.env.VITE_CARDANO_NETWORK || "preprod") as PublicNetwork;
export const NETWORK_LABEL = NETWORK.charAt(0).toUpperCase() + NETWORK.slice(1);

export type ChainProvider = BlockfrostProvider | KoiosProvider;

/** The host's chain proxy, Blockfrost, Demeter or (with no key) the public Koios API. */
export function createProvider(): { provider: ChainProvider; name: string } {
  // A path such as /api/chain: the hosting Worker adds the provider key.
  const proxy = import.meta.env.VITE_CHAIN_PROXY?.trim();
  if (proxy) return { provider: new BlockfrostProvider(proxy), name: "Demeter" };
  const blockfrost = import.meta.env.VITE_BLOCKFROST_PROJECT_ID?.trim();
  if (blockfrost) return { provider: new BlockfrostProvider(blockfrost), name: "Blockfrost" };
  const demeter = import.meta.env.VITE_DEMETER_API_KEY?.trim();
  if (demeter) {
    const url = `https://${demeter}.cardano-${NETWORK}.blockfrost-m1.dmtr.host/api/v0`;
    return { provider: new BlockfrostProvider(url), name: "Demeter" };
  }
  const token = import.meta.env.VITE_KOIOS_API_TOKEN?.trim() ?? "";
  return { provider: new KoiosProvider(NETWORK === "mainnet" ? "api" : NETWORK, token), name: "Koios" };
}

// The deployment recorded by `just deploy` (../deployments/<network>.json).
const recorded = import.meta.glob<FundoraDeployment>("../../../deployments/*.json", {
  eager: true,
  import: "default",
});

export const DEPLOYMENT: FundoraDeployment | null =
  Object.entries(recorded).find(([path]) => path.endsWith(`/${NETWORK}.json`))?.[1] ?? null;

const EXPLORER = NETWORK === "mainnet" ? "https://cardanoscan.io" : `https://${NETWORK}.cardanoscan.io`;
export const explorerTx = (hash: string) => `${EXPLORER}/transaction/${hash}`;
export const explorerAddress = (address: string) => `${EXPLORER}/address/${address}`;
export const explorerPolicy = (policy: string) => `${EXPLORER}/tokenPolicy/${policy}`;
/** Cardanoscan's token route takes the policy id followed by the asset-name hex. */
export const explorerAsset = (unit: string) => `${EXPLORER}/token/${unit}`;
export const FAUCET_URL = "https://docs.cardano.org/cardano-testnets/tools/faucet";
