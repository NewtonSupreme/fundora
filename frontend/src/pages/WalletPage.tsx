import { formatUnits, parseUnits } from "fundora-off-chain";
import { Copy, Droplets, ExternalLink, LogOut } from "lucide-react";

import type { Nav } from "../App";
import { ConnectPrompt, PageHeader, Panel, SectionTitle, TxButton } from "../components/ui";
import { explorerAddress, FAUCET_URL } from "../lib/chain";
import { ada, usd } from "../lib/format";
import { useFundora } from "../lib/store";

export function WalletPage({ nav }: { nav: Nav }) {
  const { wallet, address, balance, stableUnit, lpUnit, run, disconnect, notify, demo } = useFundora();
  if (!wallet) {
    return (
      <>
        <PageHeader title="Wallet" />
        <Panel>
          <ConnectPrompt onConnect={nav.openWallet} />
        </Panel>
      </>
    );
  }
  const rows = [
    { name: "ADA (tADA)", value: ada(balance.lovelace ?? 0n), note: "Paga las comisiones de red" },
    { name: "fUSD", value: usd(balance[stableUnit] ?? 0n), note: "Stablecoin de prueba para comprar y pagar cuotas" },
    { name: "fLP", value: formatUnits(balance[lpUnit] ?? 0n), note: "Participación en el pool de liquidez" },
  ];
  return (
    <>
      <PageHeader title="Wallet" subtitle={`Conectada con ${wallet.name}.`}>
        <button onClick={disconnect} className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/5">
          <LogOut size={16} /> Desconectar
        </button>
      </PageHeader>
      <Panel>
        <div className="card p-5">
          <p className="text-sm text-slate">Dirección</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <code className="break-all text-sm font-semibold">{address}</code>
            <button
              aria-label="Copiar dirección"
              onClick={() => {
                void navigator.clipboard.writeText(address ?? "");
                notify({ tone: "info", title: "Dirección copiada" });
              }}
              className="text-moss"
            >
              <Copy size={16} />
            </button>
            {address && !demo && (
              <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="text-moss">
                <ExternalLink size={16} />
              </a>
            )}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {rows.map((r) => (
            <div key={r.name} className="card p-5">
              <p className="text-sm font-semibold text-slate">{r.name}</p>
              <p className="mt-1 text-2xl font-extrabold">{r.value}</p>
              <p className="mt-1 text-xs text-slate">{r.note}</p>
            </div>
          ))}
        </div>
        <div className="card mt-5 p-6">
          <SectionTitle title="Fondos de prueba" />
          <div className="flex flex-wrap gap-3">
            {["100", "1000", "10000"].map((n) => (
              <TxButton
                key={n}
                label={
                  <>
                    <Droplets size={16} /> Recibir {Number(n).toLocaleString("en-US")} fUSD
                  </>
                }
                busyKey={`faucet-${n}`}
                className="btn-neon px-4 py-2.5 text-sm"
                onClick={() => void run(`faucet-${n}`, (c) => c.faucet(parseUnits(n)), { kind: "faucet", title: "Recarga de fUSD de prueba", amount: usd(parseUnits(n)), success: "fUSD en camino" })}
              />
            ))}
            <a href={FAUCET_URL} target="_blank" rel="noreferrer" className="btn-ghost inline-flex items-center gap-2 px-4 py-2.5 text-sm">
              Pedir tADA (faucet oficial) <ExternalLink size={14} />
            </a>
          </div>
          <p className="mt-3 text-xs text-slate">fUSD solo existe en redes de prueba: su política de acuñación permite a cualquiera acuñar hasta 10,000 por transacción.</p>
        </div>
      </Panel>
    </>
  );
}
