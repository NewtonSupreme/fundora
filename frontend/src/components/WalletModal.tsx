import { ExternalLink, Loader2 } from "lucide-react";

import { NETWORK } from "../lib/chain";
import { useFundora } from "../lib/store";
import { Modal } from "./ui";

export function WalletModal({ onClose }: { onClose: () => void }) {
  const { wallets, connect, connecting, wallet } = useFundora();
  return (
    <Modal title="Conecta tu wallet" onClose={onClose}>
      <p className="text-sm text-slate">
        Fundora funciona con cualquier wallet Cardano compatible con CIP-30. Configúrala en la red <b>{NETWORK}</b>.
      </p>
      <div className="mt-4 flex flex-col gap-2">
        {wallets.length === 0 && (
          <div className="rounded-xl bg-paper p-4 text-sm">
            No encontramos wallets instaladas. Instala{" "}
            <a className="font-semibold text-moss underline" href="https://www.lace.io" target="_blank" rel="noreferrer">
              Lace
            </a>{" "}
            o{" "}
            <a className="font-semibold text-moss underline" href="https://eternl.io" target="_blank" rel="noreferrer">
              Eternl
            </a>{" "}
            y recarga la página.
          </div>
        )}
        {wallets.map((w) => (
          <button
            key={w.key}
            disabled={connecting}
            onClick={async () => {
              await connect(w.key);
              onClose();
            }}
            className="flex items-center gap-3 rounded-xl border border-mist px-4 py-3 text-left font-semibold transition hover:border-neon hover:bg-emerald-50"
          >
            <img src={w.icon} alt="" className="h-8 w-8 rounded-lg" />
            <span className="flex-1">{w.name}</span>
            {wallet?.key === w.key && <span className="text-xs font-bold text-moss">Conectada</span>}
            {connecting && <Loader2 size={16} className="animate-spin text-slate" />}
          </button>
        ))}
      </div>
      <a
        href="https://docs.cardano.org/cardano-testnets/tools/faucet"
        target="_blank"
        rel="noreferrer"
        className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-moss hover:underline"
      >
        ¿Sin tADA? Pide fondos de prueba en el faucet <ExternalLink size={13} />
      </a>
    </Modal>
  );
}
