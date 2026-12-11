import { levelInfo, lineLimit } from "fundora-off-chain";
import { Crown, ShoppingBag } from "lucide-react";

import type { Nav } from "../App";
import { PlanRow } from "../components/PlanRow";
import { ConnectPrompt, Empty, PageHeader, Panel, Progress, SectionTitle } from "../components/ui";
import { usd } from "../lib/format";
import { useFundora } from "../lib/store";

export function FinancingPage({ nav }: { nav: Nav }) {
  const { wallet, profile, plans, run } = useFundora();
  const p = profile?.profile;
  const level = p?.level ?? 1;
  const info = levelInfo(level);
  const lines = [
    { name: "Línea principal", hint: "Tecnología, hogar, moda, educación y más", used: p?.usedMain ?? 0n, limit: lineLimit("main", level) },
    { name: "Línea cotidiana", hint: "Mercado, farmacia y restaurantes (1/3 de la principal)", used: p?.usedDaily ?? 0n, limit: lineLimit("daily", level) },
  ];
  return (
    <>
      <PageHeader title="Mi financiación" subtitle="Tus líneas de crédito y los acuerdos que tienes activos. Sin intereses: solo pagas el precio del producto." />
      <Panel>
        {!wallet ? (
          <ConnectPrompt onConnect={nav.openWallet} />
        ) : !p ? (
          <Empty
            icon={<Crown size={22} />}
            art="seedling"
            title="Abre tu perfil Fundora"
            body="Tu perfil vive on-chain: guarda tu nivel, tus puntos y tus líneas de crédito. Empiezas en el nivel Semilla con $100 de línea principal."
            action="Abrir perfil"
            onAction={() => void run("profile", (c) => c.openProfile(), { kind: "profile", title: "Perfil Fundora abierto", detail: "Nivel 1 · Semilla", success: "Perfil creado" })}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {lines.map((l) => (
                <div key={l.name} className="card p-5">
                  <p className="font-bold">{l.name}</p>
                  <p className="text-[12.5px] text-slate">{l.hint}</p>
                  <p className="mt-3 text-2xl font-extrabold">
                    {usd(l.limit - l.used)} <span className="text-sm font-semibold text-slate">disponibles</span>
                  </p>
                  <Progress value={Number(l.used) / Number(l.limit || 1n)} className="mt-3" />
                  <p className="mt-1.5 text-[12.5px] text-slate">
                    Usado {usd(l.used)} de {usd(l.limit)}
                  </p>
                </div>
              ))}
              <div className="card-dark p-5">
                <p className="text-sm text-white/70">Tu nivel</p>
                <p className="mt-1 text-2xl font-extrabold">
                  {level} · {info.name}
                </p>
                <p className="mt-2 text-sm text-white/75">
                  Inicial mínima {Number(info.downPaymentBps) / 100}% · {info.installments} cuotas
                </p>
                <button onClick={() => nav.go("club")} className="btn-neon mt-4 px-4 py-2 text-sm">
                  Ver Fundora Club
                </button>
              </div>
            </div>
            <div className="card mt-5 px-5 pb-2 pt-4">
              <SectionTitle title="Acuerdos activos" action="Financiar algo nuevo" onAction={() => nav.go("explorar")} />
              <div className="divide-y divide-mist border-t border-mist">
                {plans.map((x) => (
                  <PlanRow key={x.plan.planId} located={x} />
                ))}
                {plans.length === 0 && (
                  <div className="py-5">
                    <Empty icon={<ShoppingBag size={22} />} art="shopping_bags" title="Sin acuerdos activos" body="Cuando financies una compra la verás aquí." action="Explorar ofertas" onAction={() => nav.go("explorar")} />
                  </div>
                )}
              </div>
            </div>
            {p.frozen && (
              <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
                Tu perfil está congelado por un acuerdo que pasó a mora. Comunícate con soporte para regularizarlo.
              </div>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
