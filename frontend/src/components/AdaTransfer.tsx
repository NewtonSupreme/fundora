import { useState } from "react";
import { NETWORK_LABEL } from "../lib/chain";
import { tt } from "../i18n";
import { Copy, ExternalLink, Wallet } from "./icons";
import { QrTile } from "./QrTile";

/** CIP-13 transfers decimal ADA to a public address. FundOra plans use CIP-30. */
export function AdaTransfer({ address }: { address: string }) {
  const [amount, setAmount] = useState("");
  const [copied, setCopied] = useState(false);
  const normalized = amount.trim().replace(",", ".");
  const valid = !normalized || (/^\d{1,9}(?:\.\d{1,6})?$/.test(normalized) && Number(normalized) > 0);
  const uri = valid ? `web+cardano:${address}${normalized ? `?amount=${normalized}` : ""}` : "";

  return (
    <section className="grid gap-4 rounded-2xl border border-mist bg-paper p-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:p-5">
      <div>
        <div className="mb-2 flex items-center gap-2 text-moss"><Wallet size={19} aria-hidden /><span className="text-xs font-bold">{NETWORK_LABEL} · CIP-13</span></div>
        <h3 className="font-display text-lg font-extrabold">{tt("Transferencia directa de ADA")}</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate">{tt("Escanea con una wallet compatible o copia la dirección y envía desde tu wallet en la misma red. Es una transferencia independiente de las cuotas.")}</p>
        <label className="mt-3 block text-xs font-bold">{tt("Importe en ADA (opcional)")}
          <input inputMode="decimal" placeholder="0.00" value={amount} maxLength={16} onChange={(event) => setAmount(event.target.value)} aria-invalid={!valid} className="field mt-1 min-h-11 w-full text-sm" />
        </label>
        {!valid && <p className="mt-1 text-xs text-bad">{tt("Escribe un monto positivo con hasta seis decimales.")}</p>}
        <code className="mt-3 block break-all rounded-lg bg-white p-2 text-[11px]">{address}</code>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-ghost inline-flex min-h-10 items-center gap-1.5 px-3 text-xs" onClick={async () => {
            try { await navigator.clipboard.writeText(address); setCopied(true); } catch { setCopied(false); }
          }}><Copy size={14} aria-hidden />{copied ? tt("Copiado") : tt("Copiar dirección")}</button>
          {uri && <a href={uri} className="btn-ink inline-flex min-h-10 items-center gap-1.5 px-3 text-xs"><ExternalLink size={14} aria-hidden />{tt("Abrir wallet externa")}</a>}
        </div>
      </div>
      <div className="self-center"><QrTile value={uri} label={tt("QR para transferencia de ADA")} /></div>
    </section>
  );
}
