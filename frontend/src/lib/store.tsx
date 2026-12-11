import type { BuiltTx, TxWallet } from "@meshsdk/core";
import {
  Fundora,
  type FundoraConfig,
  LP_TOKEN,
  type Merchant,
  type Plan,
  type PoolView,
  type Profile,
} from "fundora-off-chain";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { type Activity, type ActivityKind, loadActivity, pushActivity } from "./activity";
import { createProvider, DEPLOYMENT, explorerTx, NETWORK } from "./chain";

// App state: the protocol as the chain shows it, the connected CIP-30 wallet,
// and `run`, which builds, signs (in the wallet) and submits a transaction,
// then refreshes once the chain has it.

export type WalletInfo = { key: string; name: string; icon: string };

export type Located<T> = { utxo: Parameters<Fundora["pay"]>[0] } & T;

export type Toast = { id: number; tone: "success" | "error" | "info"; title: string; body?: string; href?: string };

type Snapshot = {
  pool: PoolView | null;
  config: FundoraConfig | null;
  merchants: Located<{ merchant: Merchant }>[];
  profile: Located<{ profile: Profile }> | null;
  plans: Located<{ plan: Plan }>[];
  balance: Record<string, bigint>;
  address: string | null;
  keyHash: string | null;
};

const EMPTY: Snapshot = {
  pool: null,
  config: null,
  merchants: [],
  profile: null,
  plans: [],
  balance: {},
  address: null,
  keyHash: null,
};

type RunOptions = { kind: ActivityKind; title: string; detail?: string; amount?: string; success: string };

type Store = Snapshot & {
  deployed: boolean;
  providerName: string;
  loading: boolean;
  error: string | null;
  client: Fundora | null;
  wallet: WalletInfo | null;
  wallets: WalletInfo[];
  connecting: boolean;
  busy: string | null;
  activity: Activity[];
  toasts: Toast[];
  connect: (key: string) => Promise<void>;
  disconnect: () => void;
  refresh: () => Promise<void>;
  run: (label: string, build: (c: Fundora) => Promise<BuiltTx>, opts: RunOptions) => Promise<string | null>;
  notify: (t: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
  stableUnit: string;
  lpUnit: string;
};

const Ctx = createContext<Store | null>(null);

export const useFundora = () => {
  const store = useContext(Ctx);
  if (!store) throw new Error("useFundora outside FundoraProvider");
  return store;
};

const WALLET_KEY = "fundora.wallet";

function installedWallets(): WalletInfo[] {
  const cardano = window.cardano ?? {};
  return Object.entries(cardano)
    .filter(([, w]) => w && typeof w.enable === "function" && w.name && w.icon)
    .map(([key, w]) => ({ key, name: w!.name, icon: w!.icon }))
    .filter((w, i, all) => all.findIndex((x) => x.name === w.name) === i);
}

const errorText = (e: unknown) => {
  const raw = e instanceof Error ? e.message : typeof e === "object" && e && "info" in e ? String((e as { info: unknown }).info) : String(e);
  if (/declined|refused|cancel|reject/i.test(raw)) return "Firma cancelada en la wallet.";
  return raw.length > 280 ? `${raw.slice(0, 280)}…` : raw;
};

export function FundoraProvider({ children }: { children: ReactNode }) {
  const { provider, name: providerName } = useMemo(createProvider, []);
  const [api, setApi] = useState<TxWallet | null>(null);
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [wallets, setWallets] = useState<WalletInfo[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [snap, setSnap] = useState<Snapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const client = useMemo(
    () => (DEPLOYMENT ? new Fundora({ provider, network: NETWORK, deployment: DEPLOYMENT, wallet: api ?? undefined }) : null),
    [provider, api],
  );

  const notify = useCallback((t: Omit<Toast, "id">) => {
    const id = ++toastId.current;
    setToasts((all) => [...all, { ...t, id }]);
    setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), t.tone === "error" ? 12_000 : 8_000);
  }, []);
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((x) => x.id !== id)), []);

  const refresh = useCallback(async () => {
    if (!client) {
      setLoading(false);
      return;
    }
    try {
      const [pool, config] = await Promise.all([client.pool().catch(() => null), client.config().catch(() => null)]);
      let me: Pick<Snapshot, "address" | "keyHash" | "balance"> = { address: null, keyHash: null, balance: {} };
      if (api) {
        const key = await client.walletKey();
        me = { address: key.address, keyHash: key.keyHash, balance: key.balance };
      }
      const [{ merchants, plans }, profile] = await Promise.all([
        client.snapshot(me.keyHash ?? "__none__"),
        me.keyHash ? client.profile(me.keyHash) : Promise.resolve(null),
      ]);
      setSnap({ pool, config, merchants, plans, profile, ...me });
      setActivity(loadActivity(me.keyHash));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [client, api]);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 30_000);
    return () => clearInterval(t);
  }, [refresh]);

  // Wallet extensions inject themselves after load: look a few times.
  useEffect(() => {
    const scan = () => setWallets(installedWallets());
    scan();
    const timers = [300, 1000, 2500].map((ms) => setTimeout(scan, ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  const connect = useCallback(
    async (key: string) => {
      const entry = window.cardano?.[key];
      if (!entry) return;
      setConnecting(true);
      try {
        const enabled = (await entry.enable()) as unknown as TxWallet & { getNetworkId: () => Promise<number> };
        const networkId = await enabled.getNetworkId();
        if (networkId !== (NETWORK === "mainnet" ? 1 : 0)) {
          throw new Error(`Cambia tu wallet a la red ${NETWORK} y vuelve a conectar.`);
        }
        setApi(enabled);
        setWallet({ key, name: entry.name, icon: entry.icon });
        localStorage.setItem(WALLET_KEY, key);
        notify({ tone: "success", title: `${entry.name} conectada`, body: `Red ${NETWORK}` });
      } catch (e) {
        notify({ tone: "error", title: "No se pudo conectar la wallet", body: errorText(e) });
      } finally {
        setConnecting(false);
      }
    },
    [notify],
  );

  // Reconnect silently to the wallet used last time.
  useEffect(() => {
    const last = localStorage.getItem(WALLET_KEY);
    if (!last) return;
    const t = setTimeout(async () => {
      const entry = window.cardano?.[last];
      if (entry?.isEnabled && (await entry.isEnabled().catch(() => false))) void connect(last);
    }, 600);
    return () => clearTimeout(t);
  }, [connect]);

  const disconnect = useCallback(() => {
    setApi(null);
    setWallet(null);
    setSnap((s) => ({ ...s, profile: null, plans: [], balance: {}, address: null, keyHash: null }));
    localStorage.removeItem(WALLET_KEY);
  }, []);

  const run = useCallback<Store["run"]>(
    async (label, build, opts) => {
      if (!client || !api) {
        notify({ tone: "info", title: "Conecta tu wallet", body: "Necesitas una wallet CIP-30 en preprod." });
        return null;
      }
      setBusy(label);
      try {
        const built = await build(client);
        await built.sign();
        await built.submit();
        const hash = built.txHash;
        if (snap.keyHash) {
          setActivity(pushActivity(snap.keyHash, { kind: opts.kind, title: opts.title, detail: opts.detail, amount: opts.amount, txHash: hash, at: Date.now() }));
        }
        notify({ tone: "success", title: opts.success, body: "Confirmando en la blockchain…", href: explorerTx(hash) });
        // Refresh as soon as the transaction is on chain.
        void (async () => {
          for (let i = 0; i < 45; i++) {
            await new Promise((r) => setTimeout(r, 4000));
            const seen = await provider.fetchUTxOs(hash).then((u) => u.length > 0, () => false);
            if (seen) break;
          }
          await refresh();
        })();
        return hash;
      } catch (e) {
        notify({ tone: "error", title: "La transacción no se envió", body: errorText(e) });
        return null;
      } finally {
        setBusy(null);
      }
    },
    [client, api, notify, provider, refresh, snap.keyHash],
  );

  const value: Store = {
    ...snap,
    deployed: DEPLOYMENT !== null,
    providerName,
    loading,
    error,
    client,
    wallet,
    wallets,
    connecting,
    busy,
    activity,
    toasts,
    connect,
    disconnect,
    refresh,
    run,
    notify,
    dismiss,
    stableUnit: client?.stableUnit ?? "",
    lpUnit: client ? client.policyId + LP_TOKEN : "",
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
