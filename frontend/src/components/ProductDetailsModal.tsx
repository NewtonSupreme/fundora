import { installments, quote } from "fundora-off-chain";

import type { Product } from "../lib/catalog";
import { MERCHANT_BRAND, MERCHANT_NAMES } from "../lib/catalog";
import { usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { BadgeCheck, CheckCircle2, ShieldCheck } from "./icons";
import { Doodle, ProductPhoto } from "./Art";
import { Modal } from "./ui";
import { intlLocale, tt } from "../i18n";

export function ProductDetailsModal({ product, onClose, onBuy }: { product: Product; onClose: () => void; onBuy: () => void }) {
  const { profile, merchants } = useFundora();
  const merchant = merchants.find((m) => m.merchant.merchantId === product.merchantId || m.merchant.name === MERCHANT_NAMES[product.merchantId])?.merchant;
  const level = profile?.profile.level ?? 1;
  const estimate = quote(level, product.price, Number(merchant?.feeBps ?? 0n));
  const count = installments(level);
  const brand = MERCHANT_BRAND[product.merchantId];
  const regular = product.was && product.was > product.price ? Math.round(Number((product.was - product.price) * 10_000n / product.was) / 100) : 0;
  const dueDate = (installmentNumber: number) => new Intl.DateTimeFormat(intlLocale, { day: "numeric", month: "short" }).format(new Date(Date.now() + installmentNumber * 15 * 86_400_000));
  return <Modal title={tt("Detalles del producto")} onClose={onClose} wide>
    <div className="grid gap-5 md:grid-cols-[1fr_0.9fr] md:gap-7">
      <div className="relative overflow-hidden rounded-[1.5rem] bg-fog">
        <ProductPhoto image={product.image} alt={product.name} className="aspect-square w-full md:aspect-[1.05]" eager />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold shadow-sm"><BadgeCheck size={15} className="text-deal"/>{merchant?.name ?? MERCHANT_NAMES[product.merchantId]}</span>
        {brand && <span className="absolute bottom-3 left-3 rounded-lg px-2.5 py-1.5 text-[10px] font-extrabold tracking-[.12em] shadow-sm" style={{ background: brand.bg, color: brand.fg }}>{brand.logo.replace("\n", " ")}</span>}
      </div>
      <div className="flex min-w-0 flex-col">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-moss">{tt("Disponible en Fundora")}</p>
        <h2 className="mt-2 font-display text-[25px] font-extrabold leading-tight tracking-tight">{product.name}</h2>
        <p className="mt-3 text-[14px] leading-relaxed text-slate">{product.blurb}</p>
        <div className="mt-5 flex items-end gap-3"><p className="font-display text-[32px] font-extrabold tabular">{usd(product.price)}</p>{regular > 0 && <><p className="pb-1 text-[14px] text-slate line-through">{usd(product.was!)}</p><span className="mb-1 rounded-full bg-mint px-2 py-1 text-[11px] font-extrabold text-moss">-{regular}%</span></>}</div>
        <div className="mt-4 overflow-hidden rounded-[1.2rem] border border-mist bg-[#f8fbf9]"><div className="flex items-center justify-between gap-3 border-b border-dashed border-[#cadbd0] px-4 py-3"><p className="text-[10px] font-extrabold uppercase tracking-[.15em] text-moss">{tt("Así se divide tu compra")}</p><span className="rounded-full bg-[#dff9e9] px-2.5 py-1 text-[10px] font-extrabold text-[#086b3e]">0% {tt("interés")}</span></div><div className="grid grid-cols-[1fr_auto] items-end gap-2 px-4 py-3"><div><p className="text-[11px] font-bold text-slate">{tt("Inicial hoy")}</p><p className="mt-0.5 font-display text-[27px] font-extrabold leading-none">{usd(estimate.downPayment)}</p></div><p className="text-right text-[11px] text-slate">{tt("Nivel {0}", level)}</p></div><div className="space-y-1.5 px-4 pb-4 text-[12px]"><div className="flex justify-between gap-3"><span>{tt("Primera cuota · {0}", dueDate(1))}</span><strong>{usd(estimate.installment)}</strong></div><div className="flex justify-between gap-3 text-slate"><span>{tt("Última cuota · {0}", dueDate(count))}</span><strong className="text-ink">{usd(estimate.lastInstallment)}</strong></div><p className="pt-1 text-[10px] text-slate">{tt("{0} cuotas en total, una cada 15 días. Fechas exactas en el siguiente paso.", count)}</p></div></div>
        <ul className="mt-4 space-y-2 text-[12px] text-ink/75"><li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-deal"/>{tt("Recibes el producto al completar la compra")}</li><li className="flex items-center gap-2"><ShieldCheck size={16} className="text-deal"/>{tt("Sin intereses; las fechas quedan claras antes de firmar")}</li></ul>
        <button className="btn-ink mt-5 h-12 w-full text-[14px]" onClick={onBuy}>{tt("Continuar con esta compra")}</button>
        <p className="mt-2 text-center text-[10px] leading-relaxed text-slate">{tt("La inicial y el monto final se confirman en el siguiente paso según tu wallet y tu línea disponible.")}</p>
      </div>
    </div>
    <Doodle name="unboxing" className="pointer-events-none absolute bottom-2 right-24 hidden h-16 w-16 opacity-20 md:block"/>
  </Modal>;
}
