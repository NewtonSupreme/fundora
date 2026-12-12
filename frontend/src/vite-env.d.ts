/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CARDANO_NETWORK?: string;
  readonly VITE_BLOCKFROST_PROJECT_ID?: string;
  readonly VITE_DEMETER_API_KEY?: string;
  readonly VITE_CHAIN_PROXY?: string;
  readonly VITE_KOIOS_API_TOKEN?: string;
}

type Cip30Api = Record<string, (...args: never[]) => Promise<unknown>>;

interface CardanoWalletEntry {
  name: string;
  icon: string;
  apiVersion?: string;
  enable: () => Promise<Cip30Api>;
  isEnabled?: () => Promise<boolean>;
}

interface Window {
  cardano?: Record<string, CardanoWalletEntry | undefined>;
}
