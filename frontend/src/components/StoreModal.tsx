import { parseUnits } from "fundora-off-chain";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

import type { Nav } from "../App";
import { customProduct, MERCHANT_BRAND, MERCHANT_NAMES } from "../lib/catalog";
import { usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { MerchantLogo } from "./Art";
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink, Link2 } from "./icons";
import { Modal } from "./ui";
import { tt } from "../i18n";

const hexToText = (hex: string) => new TextDecoder().decode(new Uint8Array(hex.match(/../g)?.map((b) => parseInt(b, 16)) ?? []));

/** The merchants a buyer can pay at: the registered ones, or the demo list before deployment. */
export function useMerchantIds() {
  const { merchants } = useFundora();
  return merchants.length > 0 ? merchants.map((m) => hexToText(m.merchant.merchantId)) : Object.keys(MERCHANT_NAMES);
}

/** A payment link a merchant shares (or shows as a QR): it opens checkout with the amount filled in. */
export function paymentLink(merchantId: string, amount: string, description: string) {
  const params = new URLSearchParams({ m: merchantId, a: amount });
  if (description.trim()) params.set("d", description.trim());
  return `${window.location.origin}${window.location.pathname}#/pagar?${params.toString()}`;
}

/** Read `#/pagar?m=…&a=…&d=…` from the address bar. */
export function readPaymentLink(hash: string) {
  const query = hash.split("?")[1];
  if (!query) return null;
  const params = new URLSearchParams(query);
  const m = params.get("m");
  const a = Number(params.get("a"));
  if (!m || !MERCHANT_NAMES[m] || !(a > 0) || a > 100_000) return null;
  return customProduct(m, parseUnits(String(Math.round(a * 100) / 100)), params.get("d") ?? undefined);
}

export { MerchantLogo };

/** Pay in a store: pick the merchant and the amount on the till, then finance it. */
export function StoreModal({ onClose, nav }: { onClose: () => void; nav: Nav }) {
  const ids = useMerchantIds();
  const [merchant, setMerchant] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  const value = Number(amount);

  const fromLink = () => {
    const product = readPaymentLink(link);
    if (product) {
      onClose();
      nav.buy(product);
    }
  };

  return (
    <Modal title={tt("Pagar en tienda")} onClose={onClose}>
      {!merchant ? (
        <>
          <p className="text-[14.5px] leading-relaxed text-slate">{tt("Elige el comercio donde estás comprando. Pagas la inicial y el resto en cuotas; el comercio cobra al instante.")}</p>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {ids.map((id) => (
              <button key={id} onClick={() => setMerchant(id)} className="card card-hover flex flex-col items-center gap-2 p-3 text-center">
                <MerchantLogo id={id} size="md" />
                <span className="text-[12.5px] font-semibold leading-tight">{MERCHANT_NAMES[id] ?? id}</span>
              </button>
            ))}
          </div>
          <div className="mt-5 rounded-[1.25rem] bg-sky-soft p-4">
            <p className="flex items-center gap-2 text-[14px] font-bold">
              <Link2 size={17} className="text-sky-ink" />{" "}{tt("¿El comercio te envió un enlace de cobro?")}</p>
            <div className="mt-2.5 flex gap-2">
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder={tt("Pega el enlace aquí")} aria-label={tt("Enlace de cobro")} className="field h-11 min-w-0 flex-1 text-[14px] font-medium" />
              <button onClick={fromLink} disabled={!readPaymentLink(link)} className="btn-ink h-11 px-5 text-[14px]">{tt("Abrir")}</button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <button onClick={() => setMerchant(null)} className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-slate hover:text-ink">
            <ArrowLeft size={15} />{" "}{tt("Cambiar comercio")}</button>
          <div className="flex items-center gap-3">
            <MerchantLogo id={merchant} size="sm" />
            <div>
              <p className="font-display text-lg font-bold">{MERCHANT_NAMES[merchant]}</p>
              <p className="text-sm text-slate">{MERCHANT_BRAND[merchant]?.tagline}</p>
            </div>
          </div>
          <label className="block">
            <span className="text-[14px] font-semibold text-slate">{tt("Monto que marca la caja")}</span>
            <div className="mt-1 flex items-baseline gap-1 border-b-2 border-mist pb-1 focus-within:border-ink">
              <span className="font-display text-3xl font-bold text-slate">$</span>
              <input autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.00" className="tabular w-full bg-transparent font-display text-[42px] font-bold leading-none outline-none" />
            </div>
          </label>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={tt("¿Qué compras? (opcional)")} aria-label={tt("Descripción de la compra")} className="field text-[14.5px] font-medium" />
          <button
            disabled={!(value >= 5)}
            onClick={() => {
              onClose();
              nav.buy(customProduct(merchant, parseUnits(String(Math.round(value * 100) / 100)), note));
            }}
            className="btn-neon inline-flex h-13 min-h-[52px] items-center justify-center gap-2 px-5 text-[15.5px]"
          >{tt("Continuar")}{" "}{value >= 5 ? tt("con {0}", usd(parseUnits(String(Math.round(value * 100) / 100)))) : ""} <ArrowRight size={17} />
          </button>
          {value > 0 && value < 5 && <p className="text-xs text-slate">{tt("El monto mínimo es $5.")}</p>}
        </div>
      )}
    </Modal>
  );
}

/** For merchants: a payment link and its QR code, to charge with Fundora. */
export function ChargeCard({ nav }: { nav: Nav }) {
  const ids = useMerchantIds();
  const [merchant, setMerchant] = useState(ids[0] ?? "techstore");
  const [amount, setAmount] = useState("120");
  const [note, setNote] = useState("");
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const url = Number(amount) >= 5 ? paymentLink(merchant, amount, note) : "";

  useEffect(() => {
    if (!url) return setQr("");
    void QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#0e1311", light: "#ffffff" } }).then(setQr);
  }, [url]);

  return (
    <div className="card grid gap-6 p-6 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <p className="font-display text-[21px] font-bold tracking-tight">{tt("Cobra con Fundora")}</p>
          <p className="mt-1 text-[14.5px] leading-relaxed text-slate">{tt("Genera un QR o un enlace de cobro. Tu cliente lo abre, paga la inicial y tú recibes el resto al instante.")}</p>
        </div>
        <label className="text-[14px] font-semibold">{tt("Comercio")}<select value={merchant} onChange={(e) => setMerchant(e.target.value)} className="field mt-1.5 text-[14.5px]">
            {ids.map((id) => (
              <option key={id} value={id}>
                {MERCHANT_NAMES[id] ?? id}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-3">
          <label className="text-[14px] font-semibold">{tt("Monto ($)")}<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} className="field tabular mt-1.5 text-[14.5px]" />
          </label>
          <label className="text-[14px] font-semibold">{tt("Descripción")}<input value={note} onChange={(e) => setNote(e.target.value)} placeholder={tt("Ej. Nevera 12 pies")} className="field mt-1.5 text-[14.5px]" />
          </label>
        </div>
        {url && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                void navigator.clipboard.writeText(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="btn-ghost inline-flex h-11 items-center gap-1.5 px-5 text-[14px]"
            >
              {copied ? <Check size={15} className="text-moss" /> : <Copy size={15} />} {copied ? tt("Copiado") : tt("Copiar enlace")}
            </button>
            <button
              onClick={() => {
                const product = readPaymentLink(url);
                if (product) nav.buy(product);
              }}
              className="btn-ink inline-flex h-11 items-center gap-1.5 px-5 text-[14px]"
            >
              <ExternalLink size={15} />{" "}{tt("Probar checkout")}</button>
          </div>
        )}
      </div>
      <div className="grid place-items-center">
        <div className="rounded-[1.4rem] border-[3px] border-neon bg-white p-3">
          {qr ? <img src={qr} alt={tt("QR de cobro")} className="h-44 w-44" /> : <div className="grid h-44 w-44 place-items-center text-center text-xs text-slate">{tt("Monto mínimo $5")}</div>}
        </div>
        <p className="mt-2 text-xs font-semibold text-slate">{url ? `${MERCHANT_NAMES[merchant]} · ${usd(parseUnits(String(Math.round(Number(amount) * 100) / 100)))}` : ""}</p>
      </div>
    </div>
  );
}
