import { BadgePercent, Building2, CheckCircle2, Zap } from "lucide-react";

import type { Nav } from "../App";
import { Emblem } from "../components/Art";
import { ChargeCard } from "../components/StoreModal";
import { PageHeader, Panel, SectionTitle, Skeleton } from "../components/ui";
import { CATEGORIES, MERCHANT_BRAND, MERCHANT_CATEGORY } from "../lib/catalog";
import { shortHash } from "../lib/format";
import { useFundora } from "../lib/store";

const hexToText = (hex: string) => new TextDecoder().decode(new Uint8Array(hex.match(/../g)?.map((b) => parseInt(b, 16)) ?? []));

export function MerchantsPage({ nav }: { nav: Nav }) {
  const { merchants, loading, demo } = useFundora();
  return (
    <>
      <PageHeader title="Comercios" subtitle="Comercios aprobados en el registro on-chain de Fundora. Reciben el precio completo al instante, menos su comisión, y Fundora asume el riesgo de cobro." />
      <Panel>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {loading && merchants.length === 0 && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-48" />)}
          {merchants.map(({ merchant, utxo }) => {
            const id = hexToText(merchant.merchantId);
            const cat = CATEGORIES.find((c) => c.id === MERCHANT_CATEGORY[id]);
            return (
              <button key={merchant.merchantId} onClick={() => nav.go("explorar", merchant.name)} className="card group overflow-hidden text-left transition hover:-translate-y-1 hover:shadow-xl">
                <div className="relative flex h-28 items-center gap-3 px-4" style={{ background: MERCHANT_BRAND[id]?.bg ?? "#eef3f1" }}>
                  <Emblem icon={MERCHANT_BRAND[id]?.icon ?? "shopping_bags"} size={72} className="art-float drop-shadow-[0_12px_16px_rgba(0,0,0,0.25)]" />
                  <span className="text-[15px] font-extrabold leading-tight" style={{ color: MERCHANT_BRAND[id]?.fg }}>
                    {MERCHANT_BRAND[id]?.tagline}
                  </span>
                </div>
                <div className="p-4">
                  <p className="text-[17px] font-extrabold">{merchant.name}</p>
                  <p className="text-[12.5px] text-slate">{cat?.label ?? "Cotidiano"} · {merchant.line === "daily" ? "Línea cotidiana" : "Línea principal"}</p>
                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1 font-semibold text-moss">
                      <CheckCircle2 size={15} /> Verificado
                    </span>
                    <span className="rounded-md bg-paper px-2 py-0.5 font-bold">MDR {Number(merchant.feeBps) / 100}%</span>
                  </div>
                  {!demo && <p className="mt-2 font-mono text-[11px] text-slate">UTxO {shortHash(utxo.input.txHash)}#{utxo.input.outputIndex}</p>}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-8">
          <ChargeCard nav={nav} />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[1.2fr_1fr]">
          <div className="card p-6">
            <SectionTitle title="¿Tienes un negocio? Vende más con Fundora" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                [Zap, "Cobro inmediato", "El pool de liquidez te paga en la misma transacción en que el cliente compra."],
                [BadgePercent, "Comisión clara", "3% cotidiano (mercado, farmacia), 4% general, 5% restaurantes, 6% online."],
                [Building2, "Sin riesgo de cobro", "Las cuotas las cobra el contrato; la mora la absorbe el pool, no tu negocio."],
              ].map(([Icon, t, b]) => {
                const I = Icon as typeof Zap;
                return (
                  <div key={t as string}>
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-moss">
                      <I size={20} />
                    </span>
                    <p className="mt-2 font-bold">{t as string}</p>
                    <p className="text-sm text-slate">{b as string}</p>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="card-dark p-6">
            <p className="text-lg font-extrabold">Cómo se aprueba un comercio</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-white/80">
              <li>Verificación del negocio (KYB) fuera de la cadena.</li>
              <li>El administrador del protocolo acuña su NFT de registro con su comisión, su línea y su dirección de cobro.</li>
              <li>Desde ese momento puede vender a crédito: el contrato exige que cada venta le pague el precio menos su comisión.</li>
            </ol>
          </div>
        </div>
      </Panel>
    </>
  );
}
