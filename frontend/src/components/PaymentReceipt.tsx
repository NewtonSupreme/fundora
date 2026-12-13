import { useEffect, useState } from "react";

import { Doodle } from "./Art";
import { CheckCircle2, Copy, ExternalLink, IconHourglass, Info } from "./icons";
import { Modal } from "./ui";
import { explorerTx, NETWORK_LABEL } from "../lib/chain";
import { usd } from "../lib/format";
import { tt } from "../i18n";

export type PaymentReceiptData = {
  hash: string;
  title: string;
  amount: string;
  baseAmount: string;
  lateFee: string;
  onTime: boolean;
  levelBefore: number;
  levelAfter: number;
  installmentNumber: number;
  installmentsTotal: number;
  demo: boolean;
};

export function PaymentReceipt({ receipt, onClose }: { receipt: PaymentReceiptData; onClose: () => void }) {
  const [confirmed, setConfirmed] = useState(receipt.demo);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setConfirmed(receipt.demo);
    if (receipt.demo) return;
    const onConfirmed = (event: Event) => {
      const detail = (event as CustomEvent<{ hash: string }>).detail;
      if (detail?.hash === receipt.hash) setConfirmed(true);
    };
    window.addEventListener("fundora:payment-confirmed", onConfirmed);
    return () => window.removeEventListener("fundora:payment-confirmed", onConfirmed);
  }, [receipt.hash, receipt.demo]);

  const copyHash = async () => {
    try {
      await navigator.clipboard.writeText(receipt.hash);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  const paid = receipt.demo || confirmed;

  return (
    <Modal title={receipt.demo ? tt("Pago simulado") : tt("Comprobante de pago")} onClose={onClose}>
      <div className={`relative isolate overflow-hidden rounded-[1.6rem] px-5 pb-5 pt-4 sm:px-6 ${paid ? "bg-[linear-gradient(145deg,#d7fae8_0%,#ecfff5_58%,#d2f7e4_100%)]" : "bg-[linear-gradient(145deg,#e9e4ff_0%,#f8f5ff_58%,#e4edff_100%)]"}`}>
        <div className={`absolute -right-10 -top-12 -z-10 h-48 w-48 rounded-full blur-2xl ${paid ? "bg-neon/35" : "bg-violet-300/40"}`} aria-hidden />
        <div className="absolute right-4 top-3 h-[138px] w-[146px] sm:right-6 sm:top-2 sm:h-[156px] sm:w-[164px]" aria-hidden>
          <span className={`absolute right-1 top-3 h-[112px] w-[112px] rounded-full sm:h-[128px] sm:w-[128px] ${paid ? "bg-white/75" : "bg-white/80"}`} />
          <Doodle name={paid ? "dancing" : "sprinting"} className="relative h-full w-full drop-shadow-[0_8px_8px_rgba(14,19,17,0.08)]" />
          {paid && <span className="absolute right-2 top-3 grid h-9 w-9 place-items-center rounded-full bg-ink text-neon shadow-lg ring-4 ring-white/80"><CheckCircle2 size={21} /></span>}
        </div>

        <div className="relative z-10 max-w-[56%] sm:max-w-[58%]">
          <span className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-extrabold uppercase tracking-[0.12em] ${paid ? "bg-white/75 text-moss" : "bg-white/80 text-violet-800"}`}>
            <span className={`h-2 w-2 rounded-full ${paid ? "bg-moss" : "animate-pulse bg-violet-600"}`} />
            {receipt.demo ? tt("Simulación local") : confirmed ? tt("Verificado en Cardano") : tt("Esperando confirmación")}
          </span>
          <h3 className="mt-4 text-balance font-display text-[21px] font-extrabold leading-[1.08] tracking-tight sm:text-[24px]">
            {receipt.demo ? tt("Pago aplicado en la demo") : confirmed ? tt("Pago recibido y verificado") : tt("Pago enviado a Cardano")}
          </h3>
          <p className="mt-2 max-w-[19rem] text-[12.5px] leading-relaxed text-ink/70 sm:text-[13px]">
            {receipt.demo
              ? tt("Este movimiento solo existe en el simulador local.")
              : confirmed
                ? tt("La transacción ya aparece en la red {0}.", NETWORK_LABEL)
                : tt("Tu wallet lo envió. Estamos esperando la confirmación de la red.")}
          </p>
        </div>

        {!receipt.demo && (
          <div className="relative z-10 mt-5 flex items-center gap-2" aria-label={tt("Progreso del pago")}>
            {[
              { label: tt("Enviado"), done: true },
              { label: tt("En la red"), done: confirmed },
              { label: tt("Verificado"), done: confirmed },
            ].map((step) => (
              <div key={step.label} className="flex min-w-0 flex-1 items-center gap-1.5">
                <span className={`h-1.5 min-w-0 flex-1 rounded-full ${step.done ? "bg-moss" : "bg-white/80"}`} />
                <span className={`whitespace-nowrap text-[9px] font-bold sm:text-[10px] ${step.done ? "text-moss" : "text-slate"}`}>{step.label}</span>
                <span className="sr-only">{step.done ? tt("Completado") : tt("Pendiente")}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 rounded-[1.35rem] border border-mist bg-white p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate">{tt("Cuota {0} de {1}", receipt.installmentNumber, receipt.installmentsTotal)}</p>
            <p className="mt-1 truncate text-[14px] font-bold">{receipt.title}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-display text-[23px] font-extrabold leading-none tabular">{usd(BigInt(receipt.amount))}</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate">{tt("Total pagado")}</p>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate">
            <span>{tt("Progreso de tus cuotas")}</span>
            <span className="tabular">{Math.min(receipt.installmentNumber, receipt.installmentsTotal)}/{receipt.installmentsTotal}</span>
          </div>
          <div className="flex gap-1.5" aria-hidden>
            {Array.from({ length: Math.min(receipt.installmentsTotal, 12) }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < receipt.installmentNumber ? "bg-neon-2" : "bg-mist"}`} />
            ))}
          </div>
        </div>

        {BigInt(receipt.lateFee) > 0n && (
          <div className="mt-3 flex justify-between border-t border-mist pt-3 text-[12px]">
            <span className="text-slate">{tt("Incluye recargo por mora")}</span>
            <span className="font-bold text-red-700">{usd(BigInt(receipt.lateFee))}</span>
          </div>
        )}
        {!receipt.onTime && receipt.levelBefore > receipt.levelAfter && (
          <div className="mt-3 flex gap-2 rounded-xl bg-amber-50 p-3 text-[12px] leading-relaxed text-amber-900">
            <Info size={17} />
            <p>{tt("El pago fuera de plazo reduce tu nivel de {0} a {1}.", receipt.levelBefore, receipt.levelAfter)}</p>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3 rounded-[1.15rem] bg-fog px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate">{receipt.demo ? tt("Referencia demo") : tt("Hash de transacción")}</p>
          <p className="mt-1 truncate font-mono text-[11px] text-ink/75">{receipt.hash}</p>
        </div>
        {!receipt.demo && <button onClick={() => void copyHash()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-ink ring-1 ring-black/5 hover:bg-mist" aria-label={copied ? tt("Hash copiado") : tt("Copiar hash")} title={copied ? tt("Hash copiado") : tt("Copiar hash")}>{copied ? <CheckCircle2 size={19} /> : <Copy size={18} />}</button>}
      </div>

      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button className="btn-ink h-11 w-full px-5 text-[13px] sm:w-auto" onClick={onClose}>{tt("Listo")}</button>
        {!receipt.demo && <a className="btn-ghost inline-flex h-11 w-full items-center justify-center gap-2 px-4 text-[13px] sm:w-auto" href={explorerTx(receipt.hash)} target="_blank" rel="noreferrer">{tt("Ver en Cardanoscan")} <ExternalLink size={15} /></a>}
      </div>
    </Modal>
  );
}
