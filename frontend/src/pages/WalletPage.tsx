import { formatUnits, parseUnits } from "fundora-off-chain";
import { useState } from "react";
import { Copy, Droplets, ExternalLink, LogOut, QrCode } from "../components/icons";
import { AdaTransfer } from "../components/AdaTransfer";

import type { Nav } from "../App";
import { ConnectPrompt, Modal, PageHeader, Panel, SectionTitle, TxButton } from "../components/ui";
import { explorerAddress, FAUCET_URL } from "../lib/chain";
import { ada, usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

export function WalletPage({ nav }: { nav: Nav }) {
  const { wallet, address, balance, stableUnit, lpUnit, run, disconnect, notify, demo } = useFundora();
  const [receive, setReceive] = useState(false);
  if (!wallet) {
    return (
      <>
        <PageHeader title={tt("Wallet")} />
        <Panel>
          <ConnectPrompt onConnect={nav.openWallet} />
        </Panel>
      </>
    );
  }
  const rows = [
    { name: "ADA (tADA)", value: ada(balance.lovelace ?? 0n), note: tt("Paga las comisiones de red") },
    { name: "fUSD", value: usd(balance[stableUnit] ?? 0n), note: tt("Stablecoin de prueba para comprar y pagar cuotas") },
    { name: "fLP", value: formatUnits(balance[lpUnit] ?? 0n), note: tt("Participación en el pool de liquidez") },
  ];
  return (
    <>
      <PageHeader doodle="meditating" title={tt("Wallet")} subtitle={tt("Conectada con {0}.", wallet.name)}>
        <button onClick={disconnect} className="btn-ghost flex h-11 items-center gap-2 px-5 text-[14px]">
          <LogOut size={16} />{" "}{tt("Desconectar")}</button>
      </PageHeader>
      <Panel>
        <div className="card p-5">
          <p className="text-sm text-slate">{tt("Dirección")}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <code className="break-all text-sm font-semibold">{address}</code>
            <button
              aria-label={tt("Copiar dirección")}
              onClick={() => {
                void navigator.clipboard.writeText(address ?? "");
                notify({ tone: "info", title: tt("Dirección copiada") });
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
          {address && !demo && <button type="button" onClick={() => setReceive(true)} className="btn-ink mt-3 inline-flex min-h-11 items-center gap-2 px-4 text-sm"><QrCode size={17} aria-hidden />{tt("Recibir ADA por QR")}</button>}
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {rows.map((r) => (
            <div key={r.name} className="card p-5">
              <p className="text-sm font-semibold text-slate">{r.name}</p>
              <p className="font-display mt-1 text-2xl font-bold">{r.value}</p>
              <p className="mt-1 text-xs text-slate">{r.note}</p>
            </div>
          ))}
        </div>
        <div className="card mt-5 p-6">
          <SectionTitle title={tt("Fondos de prueba")} />
          <div className="flex flex-wrap gap-3">
            {["100", "1000", "10000"].map((n) => (
              <TxButton
                key={n}
                label={
                  <>
                    <Droplets size={16} />{" "}{tt("Recibir {0} fUSD", Number(n).toLocaleString("en-US"))}</>
                }
                busyKey={`faucet-${n}`}
                className="btn-neon px-4 py-2.5 text-sm"
                onClick={() => void run(`faucet-${n}`, (c) => c.faucet(parseUnits(n)), { kind: "faucet", title: tt("Recarga de fUSD de prueba"), amount: usd(parseUnits(n)), success: tt("fUSD en camino") })}
              />
            ))}
            <a href={FAUCET_URL} target="_blank" rel="noreferrer" className="btn-ghost inline-flex items-center gap-2 px-4 py-2.5 text-sm">{tt("Pedir tADA (faucet oficial)")}{" "}<ExternalLink size={14} />
            </a>
          </div>
          <p className="mt-3 text-xs text-slate">{tt("fUSD solo existe en redes de prueba: su política de acuñación permite a cualquiera acuñar hasta 10,000 por transacción.")}</p>
        </div>
      </Panel>
      {address && !demo && receive && <Modal title={tt("Recibir ADA por QR")} onClose={() => setReceive(false)}><AdaTransfer address={address} /></Modal>}
    </>
  );
}
