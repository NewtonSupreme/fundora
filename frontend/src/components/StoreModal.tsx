import { parseUnits } from "fundora-off-chain";
import { lazy, Suspense, useState } from "react";

import type { Nav } from "../App";
import { MERCHANT_BRAND, MERCHANT_NAMES } from "../lib/catalog";
import { dateTime, usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { orderLink, orderProduct, readOrderLink, type StoreOrder, validSaleAmount } from "../lib/storeOrders";
import { MerchantLogo } from "./Art";
import { ArrowLeft, ArrowRight, Copy, IconScan, Link2, QrCode } from "./icons";
import { QrTile } from "./QrTile";
import { Modal } from "./ui";
import { tt } from "../i18n";

const StoreScanner = lazy(() => import("./StoreScanner").then(({ StoreScanner }) => ({ default: StoreScanner })));
const hexToText = (hex: string) => new TextDecoder().decode(new Uint8Array(hex.match(/../g)?.map((b) => parseInt(b, 16)) ?? []));

export function useMerchantIds() {
  const { merchants } = useFundora();
  const registered = merchants.map((item) => hexToText(item.merchant.merchantId)).filter((id) => Object.hasOwn(MERCHANT_NAMES, id));
  return registered.length ? registered : Object.keys(MERCHANT_NAMES);
}
export { MerchantLogo };

export function StoreModal({ onClose, nav, initialOrder }: { onClose: () => void; nav: Nav; initialOrder?: StoreOrder | null }) {
  const ids = useMerchantIds();
  const { demo, enterDemo, exitDemo } = useFundora();
  const [order, setOrder] = useState<StoreOrder | null>(initialOrder ?? null);
  const [amount, setAmount] = useState(initialOrder?.amount ?? "");
  const [note, setNote] = useState(initialOrder?.note ?? "");
  const [link, setLink] = useState("");
  const [scanner, setScanner] = useState(false);
  const [demoQR, setDemoQR] = useState("");
  const [message, setMessage] = useState(initialOrder === null ? tt("El enlace de cobro no es válido.") : "");
  const merchant = order?.merchant;
  const lockedAmount = Boolean(order?.amount);
  const expired = order?.expiresAt !== undefined && order.expiresAt <= Date.now();

  function selectOrder(next: StoreOrder | null) {
    setOrder(next);
    setAmount(next?.amount ?? "");
    setNote(next?.note ?? "");
    setScanner(false);
    setMessage("");
  }

  function openLink(value: string) {
    const next = readOrderLink(value);
    if (!next) {
      setMessage(tt("El enlace de cobro no es válido."));
      return false;
    }
    selectOrder(next);
    return true;
  }

  function continueOrder() {
    if (!order) return;
    const product = orderProduct({ ...order, amount, note, mode: order.mode ?? (demo ? "demo" : "live") });
    if (!product) {
      setMessage(tt("La orden venció o el importe no es válido."));
      return;
    }
    if (order.mode === "demo" && !demo) enterDemo();
    if (order.mode === "live" && demo) exitDemo();
    onClose();
    nav.buy(product);
  }

  return (
    <Modal title={merchant ? tt("Orden de tienda") : tt("Escanea y compra")} onClose={onClose}>
      {message && <p className="mb-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900" role="alert">{message}</p>}
      {!merchant ? <>
        <div className="mb-4 rounded-2xl bg-ink p-4 text-white">
          <p className="font-display text-lg font-extrabold">{tt("Abre tu orden de compra")}</p>
          <p className="mt-1 text-xs leading-relaxed text-white/70">{tt("Escanea el código de la caja o pega el enlace del comercio.")}</p>
          <button className="btn-neon mt-3 inline-flex min-h-11 items-center gap-2 px-4 text-sm" onClick={() => setScanner(true)} disabled={scanner}>
            <IconScan size={19} aria-hidden />{tt("Escanear QR")}
          </button>
        </div>
        {scanner && <Suspense fallback={<p className="mb-3 text-sm" role="status">{tt("Cargando escáner…")}</p>}><StoreScanner onScan={openLink} onCancel={() => setScanner(false)} /></Suspense>}
        <form className="mb-5 flex gap-2" onSubmit={(event) => { event.preventDefault(); openLink(link); }}>
          <input value={link} onChange={(event) => setLink(event.target.value)} placeholder={tt("Pega el enlace aquí")} aria-label={tt("Enlace de cobro")} className="field min-h-11 min-w-0 flex-1 text-sm" />
          <button type="submit" disabled={!link.trim()} className="btn-ink inline-flex min-h-11 items-center gap-1.5 px-4 text-sm"><Link2 size={15} aria-hidden />{tt("Abrir")}</button>
        </form>
        {!demoQR ? <button className="btn-ghost mb-4 inline-flex min-h-11 items-center gap-2 px-4 text-sm" onClick={() => setDemoQR(orderLink("techstore", { amount: "120.00", note: tt("Compra de accesorios"), demo: true, dynamic: true }))}>
          <QrCode size={17} aria-hidden />{tt("Mostrar un QR de ejemplo")}
        </button> : <div className="mb-5 rounded-2xl border border-mist bg-mint/60 p-4 text-center">
          <p className="mb-2 text-sm font-bold">{tt("Demo · TechStore · $120.00")}</p>
          <QrTile value={demoQR} label={tt("QR escaneable de la orden demo")} />
          <button className="btn-ink mt-3 min-h-11 px-4 text-sm" onClick={() => openLink(demoQR)}>{tt("Simular escaneo")}</button>
        </div>}
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate">{tt("Seleccionar tienda")}</p>
        <div className="grid grid-cols-3 gap-2">
          {ids.map((id) => <button key={id} onClick={() => selectOrder({ merchant: id, amount: "", note: "", mode: null })} className="card card-hover flex min-w-0 flex-col items-center gap-2 p-3 text-center">
            <MerchantLogo id={id} size="sm" /><span className="text-xs font-semibold leading-tight">{MERCHANT_NAMES[id]}</span>
          </button>)}
        </div>
      </> : <>
        <button type="button" onClick={() => selectOrder(null)} className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-slate"><ArrowLeft size={15} aria-hidden />{tt("Cambiar comercio")}</button>
        <div className="rounded-2xl border border-mist bg-mint/60 p-4">
          <div className="flex items-center gap-3">
            <MerchantLogo id={merchant} size="md" />
            <div>
              <p className="font-display text-lg font-bold">{MERCHANT_NAMES[merchant]}</p>
              <p className="text-xs text-slate">{order?.mode === "demo" ? tt("Modo demo") : MERCHANT_BRAND[merchant]?.tagline}</p>
            </div>
          </div>
          {order?.reference && <p className="mt-3 text-xs font-semibold text-slate">{tt("Referencia {0}", order.reference)}{order.expiresAt ? ` · ${tt("Vence el {0}", dateTime(order.expiresAt))}` : ""}</p>}
        </div>
        <label className="mt-4 block text-sm font-bold">{tt("Monto que marca la caja")}
          <input value={amount} readOnly={lockedAmount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="0.00" maxLength={10} className="field tabular mt-1 min-h-12 w-full text-lg" />
        </label>
        {lockedAmount ? (note && <p className="mt-2 break-words text-sm text-slate">{note}</p>) : <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={100} aria-label={tt("Descripción de la compra")} placeholder={tt("¿Qué compras? (opcional)")} className="field mt-3 w-full text-sm" />}
        <p className="mt-3 text-xs text-slate" role="status">{expired ? tt("La orden venció. Solicita un código nuevo.") : tt("Revisa el comercio y el monto antes de elegir tu plan.")}</p>
        <button disabled={expired || !validSaleAmount(amount)} onClick={continueOrder} className="btn-neon mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 px-4 text-sm disabled:opacity-55">
          {order?.mode === "demo" ? tt("Continuar en demo") : tt("Ver plan de cuotas")}<ArrowRight size={17} aria-hidden />
        </button>
      </>}
    </Modal>
  );
}

export function ChargeCard({ initialMerchant, compact = false }: { initialMerchant?: string; compact?: boolean }) {
  const ids = useMerchantIds();
  const { demo } = useFundora();
  const [selected, setSelected] = useState(initialMerchant ?? "");
  const merchant = ids.includes(selected) ? selected : ids[0] ?? "techstore";
  const [kind, setKind] = useState<"open" | "fixed">(compact ? "open" : "fixed");
  const [amount, setAmount] = useState("120");
  const [note, setNote] = useState("");
  const [generated, setGenerated] = useState("");
  const [copied, setCopied] = useState("");
  const url = kind === "open" ? orderLink(merchant, { demo }) : generated;
  const details = url ? readOrderLink(url) : null;

  return (
    <div className={`grid gap-4 ${compact ? "" : "card p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_15rem]"}`}>
      <div className="min-w-0">
        {!compact && <h3 className="font-display text-xl font-extrabold">{tt("QR de caja")}</h3>}
        <p className="mt-1 text-sm text-slate">{tt("Comparte el QR abierto de tu tienda o genera una orden con importe fijo.")}</p>
        {!compact && <label className="mt-3 block text-sm font-bold">{tt("Comercio")}
          <select value={merchant} onChange={(event) => { setSelected(event.target.value); setGenerated(""); }} className="field mt-1 min-h-11 w-full">
            {ids.map((id) => <option key={id} value={id}>{MERCHANT_NAMES[id]}</option>)}
          </select>
        </label>}
        <div className="my-3 grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={kind === "open"} className={`${kind === "open" ? "btn-ink" : "btn-ghost"} min-h-11 px-2 text-xs`} onClick={() => setKind("open")}>{tt("QR abierto")}</button>
          <button type="button" aria-pressed={kind === "fixed"} className={`${kind === "fixed" ? "btn-ink" : "btn-ghost"} min-h-11 px-2 text-xs`} onClick={() => setKind("fixed")}>{tt("Orden con importe")}</button>
        </div>
        {kind === "fixed" && <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          const value = validSaleAmount(amount);
          if (value) setGenerated(orderLink(merchant, { amount: value, note, demo, dynamic: true }));
        }}>
          <label className="block text-xs font-bold">{tt("Monto ($)")}<input className="field mt-1 min-h-11 w-full" inputMode="decimal" value={amount} maxLength={10} onChange={(event) => { setAmount(event.target.value); setGenerated(""); }} /></label>
          <label className="block text-xs font-bold">{tt("Descripción")}<input className="field mt-1 min-h-11 w-full" value={note} maxLength={100} onChange={(event) => { setNote(event.target.value); setGenerated(""); }} /></label>
          <button disabled={!validSaleAmount(amount)} className="btn-neon min-h-11 px-4 text-sm disabled:opacity-55">{generated ? tt("Renovar código") : tt("Generar orden")}</button>
        </form>}
        {url && <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(url); } catch { setCopied(""); } }} className="btn-ghost inline-flex min-h-11 items-center gap-2 px-4 text-sm"><Copy size={15} aria-hidden />{copied === url ? tt("Copiado") : tt("Copiar enlace")}</button>
          <a href={url} target="_blank" rel="noreferrer" className="btn-ink inline-flex min-h-11 items-center px-4 text-sm">{tt("Abrir orden")}</a>
        </div>}
      </div>
      <div className="self-center text-center">
        <QrTile value={url} label={tt("QR de cobro")} />
        <p className="mt-2 text-xs font-semibold text-slate">{MERCHANT_NAMES[merchant]}{details?.amount ? ` · ${usd(parseUnits(details.amount))}` : ""}{demo ? ` · ${tt("Modo demo")}` : ""}</p>
        {details?.expiresAt && <p className="mt-1 text-xs text-slate">{tt("Vence el {0}", dateTime(details.expiresAt))}</p>}
      </div>
    </div>
  );
}
