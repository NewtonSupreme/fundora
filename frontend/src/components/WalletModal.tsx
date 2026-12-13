import { useState } from "react";
import { Copy, ExternalLink, FlaskConical, Loader2, QrCode, RotateCcw } from "./icons";
import { QrTile } from "./QrTile";

import { NETWORK } from "../lib/chain";
import { useFundora } from "../lib/store";
import { Modal } from "./ui";
import { tt } from "../i18n";

export function WalletModal({ onClose, handoff }: { onClose: () => void; handoff?: string }) {
  const { wallets, refreshWallets, connect, connecting, wallet, enterDemo, exitDemo, demo } = useFundora();
  const [showHandoff, setShowHandoff] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = handoff ?? new URL(window.location.pathname + "#/wallet", window.location.origin).href;
  return (
    <Modal title={tt("Conecta tu wallet")} onClose={onClose}>
      <p className="text-sm text-slate">{tt("Fundora funciona con cualquier wallet Cardano compatible con CIP-30. Configúrala en la red")}{" "}<b>{NETWORK}</b>.
      </p>
      <div className="mt-4 flex flex-col gap-2">
        {wallets.length === 0 && (
          <div className="rounded-xl bg-paper p-4 text-sm">{tt("No encontramos wallets instaladas. Instala")}{" "}<a className="font-semibold text-moss underline" href="https://www.lace.io" target="_blank" rel="noreferrer">{tt("Lace")}</a>{" "}{tt("o")}{" "}<a className="font-semibold text-moss underline" href="https://eternl.io" target="_blank" rel="noreferrer">{tt("Eternl")}</a>{" "}{tt("y recarga la página.")}</div>
        )}
        {wallets.map((w) => (
          <button
            key={w.key}
            disabled={connecting}
            onClick={async () => {
              if (await connect(w.key)) {
                if (demo) exitDemo();
                onClose();
              }
            }}
            className="flex items-center gap-3 rounded-xl border border-mist px-4 py-3 text-left font-semibold transition hover:border-ink hover:bg-mint"
          >
            <img src={w.icon} alt="" className="h-8 w-8 rounded-lg" />
            <span className="flex-1">{w.name}</span>
            {wallet?.key === w.key && <span className="text-xs font-bold text-moss">{tt("Conectada")}</span>}
            {connecting && <Loader2 size={16} className="animate-spin text-slate" />}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={refreshWallets} className="btn-ghost inline-flex min-h-10 items-center gap-1.5 px-3 text-xs"><RotateCcw size={14} aria-hidden />{tt("Detectar wallets")}</button>
        <button type="button" aria-expanded={showHandoff} onClick={() => setShowHandoff(!showHandoff)} className="btn-ghost inline-flex min-h-10 items-center gap-1.5 px-3 text-xs"><QrCode size={15} aria-hidden />{tt("Abrir en otro dispositivo")}</button>
      </div>
      {showHandoff && <div className="mt-3 rounded-2xl bg-mint/55 p-4 text-center">
        <p className="mb-3 text-xs text-ink/75">{tt("Escanea el QR. Luego abre el enlace en el navegador de tu wallet compatible con CIP-30 y elige la red indicada.")}</p>
        <QrTile value={url} label={tt("QR para abrir FundOra en otro dispositivo")} />
        <button type="button" className="btn-ink mt-3 inline-flex min-h-10 items-center gap-1.5 px-3 text-xs" onClick={async () => {
          try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); }
        }}><Copy size={14} aria-hidden />{copied ? tt("Copiado") : tt("Copiar enlace")}</button>
      </div>}
      <a
        href="https://docs.cardano.org/cardano-testnets/tools/faucet"
        target="_blank"
        rel="noreferrer"
        className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-moss hover:underline"
      >{tt("¿Sin tADA? Pide fondos de prueba en el faucet")}{" "}<ExternalLink size={13} />
      </a>
      {!demo && (
        <button
          onClick={() => {
            enterDemo();
            onClose();
          }}
          className="mt-5 flex w-full items-center gap-3 rounded-xl border border-dashed border-ink/30 bg-mint/60 px-4 py-3 text-left transition hover:bg-mint"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink text-neon">
            <FlaskConical size={18} />
          </span>
          <span>
            <span className="block text-sm font-bold">{tt("¿Sin wallet? Prueba el modo demo")}</span>
            <span className="block text-xs text-slate">{tt("Recorre todo el flujo con datos de ejemplo simulados en tu navegador.")}</span>
          </span>
        </button>
      )}
    </Modal>
  );
}
