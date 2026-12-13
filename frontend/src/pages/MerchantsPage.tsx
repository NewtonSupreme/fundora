import { useState } from "react";
import { CheckCircle2, IconHandCoins, IconPercent, IconStore, QrCode } from "../components/icons";

import type { Nav } from "../App";
import { MerchantLogo, ProductPhoto } from "../components/Art";
import { ChargeCard } from "../components/StoreModal";
import { AdaTransfer } from "../components/AdaTransfer";
import { Modal, PageHeader, Panel, SectionTitle, Skeleton } from "../components/ui";
import { CATEGORIES, MERCHANT_BRAND, MERCHANT_CATEGORY, MERCHANT_NAMES } from "../lib/catalog";
import { NETWORK } from "../lib/chain";
import { shortHash } from "../lib/format";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

const hexToText = (hex: string) => new TextDecoder().decode(new Uint8Array(hex.match(/../g)?.map((b) => parseInt(b, 16)) ?? []));

export function MerchantsPage({ nav }: { nav: Nav }) {
  const { merchants, loading, demo } = useFundora();
  const [openQR, setOpenQR] = useState<string | null>(null);
  const [direct, setDirect] = useState(false);
  const selected = merchants.find(({ merchant }) => merchant.merchantId === openQR)?.merchant;
  const supportsDirect = !demo && NETWORK === "preprod" && Boolean(selected?.payout.startsWith("addr_test1"));
  return (
    <>
      <PageHeader doodle="groovy" title={tt("Comercios")} subtitle={tt("Comercios aprobados en el registro on-chain de Fundora. Reciben el precio completo al instante, menos su comisión, y Fundora asume el riesgo de cobro.")} />
      <Panel>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {loading && merchants.length === 0 && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-48" />)}
          {merchants.map(({ merchant, utxo }) => {
            const id = hexToText(merchant.merchantId);
            const cat = CATEGORIES.find((c) => c.id === MERCHANT_CATEGORY[id]);
            return (
              <article key={merchant.merchantId} className="card overflow-hidden text-left">
                <button type="button" onClick={() => nav.go("explorar", merchant.name)} className="group block w-full text-left">
                <div className="relative">
                  <div className="h-32 overflow-hidden bg-fog">
                    {MERCHANT_BRAND[id]?.photo && <ProductPhoto image={MERCHANT_BRAND[id].photo} alt="" className="zoom-img h-full w-full object-cover" />}
                  </div>
                  <MerchantLogo id={id} className="absolute bottom-0 left-4 translate-y-1/2 shadow-md ring-2 ring-white" />
                </div>
                <div className="p-4 pt-11">
                  <p className="font-display text-[17px] font-bold leading-tight">{merchant.name}</p>
                  {MERCHANT_BRAND[id]?.tagline && <p className="mt-0.5 text-[13px] text-slate">{MERCHANT_BRAND[id].tagline}</p>}
                  <p className="mt-1 text-[12.5px] font-medium text-slate">{cat?.label ?? tt("Cotidiano")} · {merchant.line === "daily" ? tt("Línea cotidiana") : tt("Línea principal")}</p>
                  <div className="mt-3 flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-1 font-semibold text-deal">
                      <CheckCircle2 size={16} weight="fill" />{" "}{tt("Verificado")}</span>
                    <span className="rounded-full bg-fog px-2.5 py-1 font-bold text-ink">{tt("Comisión")}{" "}{Number(merchant.feeBps) / 100}%</span>
                  </div>
                  {!demo && <p className="mt-2 font-mono text-[11px] text-slate">{tt("UTxO {0}#{1}", shortHash(utxo.input.txHash), utxo.input.outputIndex)}</p>}
                </div>
                </button>
                {Object.hasOwn(MERCHANT_NAMES, id) && <div className="border-t border-mist px-4 py-3">
                  <button type="button" onClick={() => { setDirect(false); setOpenQR(merchant.merchantId); }} className="btn-ghost inline-flex min-h-11 w-full items-center justify-center gap-2 px-3 text-sm">
                    <QrCode size={18} aria-hidden />{tt("Ver QR de tienda")}
                  </button>
                </div>}
              </article>
            );
          })}
        </div>

        <div className="mt-8">
          <ChargeCard />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[1.2fr_1fr]">
          <div className="card p-6">
            <SectionTitle title={tt("¿Tienes un negocio? Vende más con Fundora")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                [IconHandCoins, tt("Cobro inmediato"), tt("El pool de liquidez te paga en la misma transacción en que el cliente compra.")],
                [IconPercent, tt("Comisión clara"), tt("3% cotidiano (mercado, farmacia), 4% general, 5% restaurantes, 6% online.")],
                [IconStore, tt("Sin riesgo de cobro"), tt("Las cuotas las cobra el contrato; la mora la absorbe el pool, no tu negocio.")],
              ].map(([Icon, t, b]) => {
                const I = Icon as typeof IconStore;
                return (
                  <div key={t as string}>
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-mint text-ink">
                      <I duo size={28} />
                    </span>
                    <p className="mt-3 font-display text-[15px] font-bold">{t as string}</p>
                    <p className="text-sm text-slate">{b as string}</p>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="card-dark p-6">
            <p className="font-display text-lg font-bold">{tt("Cómo se aprueba un comercio")}</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-white/80">
              <li>{tt("Verificación del negocio (KYB) fuera de la cadena.")}</li>
              <li>{tt("El administrador del protocolo acuña su NFT de registro con su comisión, su línea y su dirección de cobro.")}</li>
              <li>{tt("Desde ese momento puede vender a crédito: el contrato exige que cada venta le pague el precio menos su comisión.")}</li>
            </ol>
          </div>
        </div>
      </Panel>
      {selected && <Modal title={selected.name} onClose={() => setOpenQR(null)}>
        {supportsDirect && <div className="mb-4 grid grid-cols-2 gap-2">
          <button className={`${direct ? "btn-ghost" : "btn-ink"} min-h-11 px-2 text-xs`} aria-pressed={!direct} onClick={() => setDirect(false)}>{tt("Comprar en cuotas")}</button>
          <button className={`${direct ? "btn-ink" : "btn-ghost"} min-h-11 px-2 text-xs`} aria-pressed={direct} onClick={() => setDirect(true)}>{tt("Transferencia tADA")}</button>
        </div>}
        {direct && supportsDirect ? <AdaTransfer key={selected.payout} address={selected.payout} /> : <ChargeCard key={selected.merchantId} compact initialMerchant={hexToText(selected.merchantId)} />}
      </Modal>}
    </>
  );
}
