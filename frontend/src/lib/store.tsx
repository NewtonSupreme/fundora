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

import { type Activity, type ActivityKind, type PlanSnapshot, loadActivity, pushActivity } from "./activity";
import { asset } from "./catalog";
import { createProvider, DEPLOYMENT, explorerTx, NETWORK } from "./chain";
import { DEMO_KEY, DEMO_LP, DEMO_STABLE, DemoLedger } from "./demo";
import { tt } from "../i18n";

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

type RunOptions = {
  kind: ActivityKind;
  title: string;
  detail?: string;
  amount?: string;
  method?: string;
  success: string;
  planId?: string;
  installmentNumber?: number;
  installmentsTotal?: number;
  lateFee?: string;
  onTime?: boolean;
  planSnapshot?: PlanSnapshot;
};

const activityFields = (opts: RunOptions): Omit<Activity, "txHash" | "at"> => ({
  kind: opts.kind,
  title: opts.title,
  detail: opts.detail,
  amount: opts.amount,
  method: opts.method,
  planId: opts.planId,
  installmentNumber: opts.installmentNumber,
  installmentsTotal: opts.installmentsTotal,
  lateFee: opts.lateFee,
  onTime: opts.onTime,
  planSnapshot: opts.planSnapshot,
});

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
  connect: (key: string) => Promise<boolean>;
  refreshWallets: () => void;
  disconnect: () => void;
  refresh: () => Promise<void>;
  run: (label: string, build: (c: Fundora) => Promise<BuiltTx>, opts: RunOptions) => Promise<string | null>;
  notify: (t: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
  stableUnit: string;
  lpUnit: string;
  /** Demo mode: the protocol simulated locally, no wallet needed. */
  demo: boolean;
  enterDemo: () => void;
  exitDemo: () => void;
  demoAdvance: (days: number) => void;
  demoReset: () => void;
};

const Ctx = createContext<Store | null>(null);

export const useFundora = () => {
  const store = useContext(Ctx);
  if (!store) throw new Error("useFundora outside FundoraProvider");
  return store;
};

const WALLET_KEY = "fundora.wallet";
const DEMO_FLAG = "fundora.demo";
const DEMO_WALLET: WalletInfo = { key: "demo", name: tt("Wallet demo"), icon: asset("img/mark.png") };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function installedWallets(): WalletInfo[] {
  const cardano = window.cardano ?? {};
  return Object.entries(cardano)
    .filter(([, w]) => w && typeof w.enable === "function" && w.name && w.icon)
    .map(([key, w]) => ({ key, name: w!.name, icon: w!.icon }))
    .filter((w, i, all) => all.findIndex((x) => x.name === w.name) === i);
}

const errorText = (e: unknown) => {
  const raw = e instanceof Error ? e.message : typeof e === "object" && e && "info" in e ? String((e as { info: unknown }).info) : String(e);
  if (/declined|refused|cancel|reject/i.test(raw)) return tt("Firma cancelada en la wallet.");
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
  const [demo, setDemo] = useState(() => {
    // `?demo` in the URL opens the app straight in demo mode (a shareable link).
    if (new URLSearchParams(window.location.search).has("demo")) localStorage.setItem(DEMO_FLAG, "1");
    return localStorage.getItem(DEMO_FLAG) === "1";
  });
  const [demoTick, setDemoTick] = useState(0);
  const ledger = useRef<DemoLedger | null>(null);
  if (demo && !ledger.current) ledger.current = new DemoLedger(() => setDemoTick((t) => t + 1));

  const client = useMemo(
    () => (DEPLOYMENT ? new Fundora({ provider, network: NETWORK, deployment: DEPLOYMENT, wallet: api ?? undefined }) : null),
    [provider, api],
  );

  const notify = useCallback((t: Omit<Toast, "id">) => {
    const id = ++toastId.current;
    setToasts((all) => [...all, { ...t, id }].slice(-3));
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

  const refreshWallets = useCallback(() => {
    const list = installedWallets();
    setWallets((previous) => previous.length === list.length && previous.every((wallet, index) => wallet.key === list[index]?.key) ? previous : list);
  }, []);

  // Wallet extensions can inject after load or when the user returns to the tab.
  useEffect(() => {
    refreshWallets();
    const timers = [300, 1000, 2500].map((ms) => setTimeout(refreshWallets, ms));
    window.addEventListener("focus", refreshWallets);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("focus", refreshWallets);
    };
  }, [refreshWallets]);

  const connect = useCallback(
    async (key: string) => {
      const entry = window.cardano?.[key];
      if (!entry) {
        refreshWallets();
        return false;
      }
      setConnecting(true);
      try {
        const enabled = (await entry.enable()) as unknown as TxWallet & { getNetworkId: () => Promise<number> };
        const networkId = await enabled.getNetworkId();
        if (networkId !== (NETWORK === "mainnet" ? 1 : 0)) {
          throw new Error(tt("Cambia tu wallet a la red {0} y vuelve a conectar.", NETWORK));
        }
        setApi(enabled);
        setWallet({ key, name: entry.name, icon: entry.icon });
        localStorage.setItem(WALLET_KEY, key);
        notify({ tone: "success", title: tt("{0} conectada", entry.name), body: tt("Red {0}", NETWORK) });
        return true;
      } catch (e) {
        notify({ tone: "error", title: tt("No se pudo conectar la wallet"), body: errorText(e) });
        return false;
      } finally {
        setConnecting(false);
      }
    },
    [notify, refreshWallets],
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
      if (demo && ledger.current) {
        setBusy(label);
        try {
          await sleep(650);
          const built = await build(ledger.current as unknown as Fundora);
          await built.sign();
          await sleep(350);
          await built.submit();
          pushActivity(DEMO_KEY, { ...activityFields(opts), txHash: built.txHash, at: Date.now() });
          setDemoTick((t) => t + 1);
          notify({ tone: "success", title: opts.success, body: tt("Simulado en modo demo, sin blockchain.") });
          return built.txHash;
        } catch (e) {
          notify({ tone: "error", title: tt("No se pudo completar"), body: errorText(e) });
          return null;
        } finally {
          setBusy(null);
        }
      }
      if (!client || !api) {
        notify({ tone: "info", title: tt("Conecta tu wallet"), body: tt("Necesitas una wallet CIP-30 en preprod.") });
        return null;
      }
      setBusy(label);
      try {
        const built = await build(client);
        await built.sign();
        await built.submit();
        const hash = built.txHash;
        if (snap.keyHash) {
          setActivity(pushActivity(snap.keyHash, { ...activityFields(opts), txHash: hash, at: Date.now() }));
        }
        notify({ tone: "success", title: opts.success, body: tt("Confirmando en la blockchain…"), href: explorerTx(hash) });
        // Refresh as soon as the transaction is on chain.
        void (async () => {
          for (let i = 0; i < 45; i++) {
            await new Promise((r) => setTimeout(r, 4000));
            const seen = await provider.fetchUTxOs(hash).then((u) => u.length > 0, () => false);
            if (seen) {
              await refresh();
              window.dispatchEvent(new CustomEvent("fundora:payment-confirmed", { detail: { hash } }));
              return;
            }
          }
          await refresh();
        })();
        return hash;
      } catch (e) {
        notify({ tone: "error", title: tt("La transacción no se envió"), body: errorText(e) });
        return null;
      } finally {
        setBusy(null);
      }
    },
    [client, api, notify, provider, refresh, snap.keyHash, demo],
  );

  const enterDemo = useCallback(() => {
    localStorage.setItem(DEMO_FLAG, "1");
    if (!ledger.current) ledger.current = new DemoLedger(() => setDemoTick((t) => t + 1));
    setDemo(true);
    notify({ tone: "info", title: tt("Modo demo activado"), body: tt("Datos de ejemplo simulados en tu navegador con las reglas del contrato.") });
  }, [notify]);

  const exitDemo = useCallback(() => {
    localStorage.removeItem(DEMO_FLAG);
    setDemo(false);
  }, []);

  const demoAdvance = useCallback(
    (days: number) => {
      ledger.current?.advance(days);
      notify({ tone: "info", title: tt("Avanzaste {0} días", days), body: tt("Las fechas de tus cuotas se acercaron. Paga tarde y verás el recargo.") });
    },
    [notify],
  );
  const demoReset = useCallback(() => ledger.current?.reset(), []);

  // In demo mode the snapshot comes from the local ledger.
  const demoSnap = useMemo(() => (demo && ledger.current ? ledger.current.snapshot() : null), [demo, demoTick]);
  const demoActivity = useMemo(() => (demo ? loadActivity(DEMO_KEY) : []), [demo, demoTick]);

  const value: Store = {
    ...snap,
    ...(demoSnap ?? {}),
    deployed: demoSnap ? true : DEPLOYMENT !== null,
    providerName: demoSnap ? tt("Simulador local") : providerName,
    loading: demoSnap ? false : loading,
    error: demoSnap ? null : error,
    client,
    wallet: demoSnap ? DEMO_WALLET : wallet,
    wallets,
    refreshWallets,
    connecting,
    busy,
    activity: demo ? demoActivity : activity,
    toasts,
    connect,
    disconnect: demo ? exitDemo : disconnect,
    refresh,
    run,
    notify,
    dismiss,
    stableUnit: demoSnap ? DEMO_STABLE : (client?.stableUnit ?? ""),
    lpUnit: demoSnap ? DEMO_LP : client ? client.policyId + LP_TOKEN : "",
    demo,
    enterDemo,
    exitDemo,
    demoAdvance,
    demoReset,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
