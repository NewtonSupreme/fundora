import QRCode from "qrcode";
import { useEffect, useState } from "react";

import type { Plan } from "fundora-off-chain";
import { usd } from "../lib/format";
import { explorerAsset } from "../lib/chain";
import { tt } from "../i18n";
import { CheckCircle2, Copy, ExternalLink, IconShare, QrCode } from "./icons";
import { Modal } from "./ui";

export function PlanShareCard({
  plan,
  title,
  merchant,
  policyId,
  demo,
  onClose,
}: {
  plan: Plan;
  title: string;
  merchant: string;
  policyId: string | null;
  demo: boolean;
  onClose: () => void;
}) {
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const link = !demo && policyId ? explorerAsset(`${policyId}${plan.planId}`) : "";
  const nativeShare = (navigator as unknown as { share?: (data: ShareData) => Promise<void> }).share;

  useEffect(() => {
    let active = true;
    if (link) void QRCode.toDataURL(link, { margin: 1, width: 320, color: { dark: "#0e1311", light: "#ffffff" } }).then((data) => active && setQr(data));
    return () => { active = false; };
  }, [link]);

  const share = async () => {
    if (!link) return;
    if (nativeShare) {
      await nativeShare.call(navigator, { title: tt("Plan Fundora"), text: tt("Plan de cuotas en Cardano · {0}", title), url: link }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(link).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <Modal title={tt("Tarjeta del plan NFT")} onClose={onClose} wide>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_230px]">
        <article className="relative overflow-hidden rounded-[1.5rem] bg-ink p-5 text-white sm:p-6">
          <div className="absolute -right-4 -top-5 h-36 w-36 rounded-full bg-neon/10 blur-2xl" aria-hidden />
          <div className="relative flex items-center justify-between gap-3">
            <span className="rounded-full bg-neon px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink">{demo ? tt("Demo local") : tt("NFT de Cardano")}</span>
            {!demo && <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/65"><CheckCircle2 size={15} />{tt("Plan on-chain")}</span>}
          </div>
          <p className="relative mt-8 text-[11px] font-bold uppercase tracking-[0.18em] text-white/55">{tt("Compra en {0}", merchant)}</p>
          <h3 className="relative mt-1 max-w-lg font-display text-[27px] font-extrabold leading-tight sm:text-[34px]">{title}</h3>
          <div className="relative mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-white/55">{tt("Precio de compra")}</p>
              <p className="mt-1 font-display text-[20px] font-extrabold tabular">{usd(plan.price)}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-white/55">{tt("Cuotas")}</p>
              <p className="mt-1 font-display text-[20px] font-extrabold tabular">{plan.installmentsPaid}/{plan.installmentsTotal}</p>
            </div>
          </div>
          <p className="relative mt-4 text-[12px] leading-relaxed text-white/65">{demo ? tt("Ejemplo de la demo. No existe como NFT ni como transacción en Cardano.") : tt("La tarjeta enlaza al activo público y a su metadata en Cardano.")}</p>
          <p className="relative mt-4 font-mono text-[10px] text-white/35">{tt("Plan #{0}", plan.planId.slice(0, 12))}</p>
        </article>

        <div className="flex flex-col items-center justify-center rounded-[1.5rem] border border-mist bg-paper p-4 text-center">
          {qr ? <img src={qr} alt={tt("Código QR del NFT del plan") } className="h-44 w-44 rounded-2xl bg-white p-2" /> : <div className="grid h-44 w-44 place-items-center rounded-2xl bg-white text-slate"><QrCode size={45} /></div>}
          <p className="mt-3 text-[12px] font-semibold text-slate">{demo ? tt("No hay enlace on-chain en modo demo") : tt("Escanea para abrir el NFT")}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {link && <a className="btn-ghost inline-flex h-10 items-center gap-2 px-4 text-[13px]" href={link} target="_blank" rel="noreferrer">{tt("Ver NFT en Cardanoscan")} <ExternalLink size={15} /></a>}
        {link && <button className="btn-ink inline-flex h-10 items-center gap-2 px-4 text-[13px]" onClick={() => void share()}>{copied ? <CheckCircle2 size={16} /> : nativeShare ? <IconShare size={16} /> : <Copy size={16} />}{copied ? tt("Enlace copiado") : nativeShare ? tt("Compartir tarjeta") : tt("Copiar enlace")}</button>}
      </div>
    </Modal>
  );
}
