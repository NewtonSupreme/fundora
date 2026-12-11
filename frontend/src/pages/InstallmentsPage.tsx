import { nextDueAmount, planSchedule, planStatus } from "fundora-off-chain";
import { CalendarCheck2 } from "lucide-react";

import type { Nav } from "../App";
import { planLabel, usePay } from "../components/PlanRow";
import { ConnectPrompt, Empty, PageHeader, Panel, StatusChip, TxButton } from "../components/ui";
import { date, until, usd } from "../lib/format";
import { useFundora } from "../lib/store";

export function InstallmentsPage({ nav }: { nav: Nav }) {
  const { wallet, plans, merchants, config } = useFundora();
  const pay = usePay();
  const rows = plans
    .flatMap((located) =>
      planSchedule(located.plan).map((s, i) => ({ located, ...s, next: i === 0 })),
    )
    .sort((a, b) => a.dueAt - b.dueAt);
  const grace = (config?.graceMs ?? 3 * 86_400_000) / 86_400_000;
  return (
    <>
      <PageHeader
        title="Mis cuotas"
        subtitle={`Paga antes del vencimiento (más ${grace} días de gracia) para ganar 2 puntos por cada $1 y subir de nivel. Puedes adelantar cuotas cuando quieras.`}
      />
      <Panel>
        {!wallet ? (
          <ConnectPrompt onConnect={nav.openWallet} />
        ) : rows.length === 0 ? (
          <Empty icon={<CalendarCheck2 size={22} />} art="spiral_calendar" title="No tienes pagos pendientes" body="¡Estás al día! Financia tu próxima compra cuando quieras." action="Explorar ofertas" onAction={() => nav.go("explorar")} />
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper text-[12px] uppercase tracking-wide text-slate">
                <tr>
                  <th className="px-5 py-3">Vence</th>
                  <th className="px-5 py-3">Compra</th>
                  <th className="px-5 py-3">Cuota</th>
                  <th className="px-5 py-3">Monto</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-mist">
                {rows.map(({ located, index, dueAt, amount, next }) => {
                  const name = merchants.find((m) => m.merchant.merchantId === located.plan.merchantId)?.merchant.name;
                  const label = planLabel(located.plan, name);
                  return (
                    <tr key={`${located.plan.planId}-${index}`} className={next ? "" : "text-slate"}>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-ink">{date(dueAt)}</p>
                        <p className="text-[12px]">{until(dueAt)}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-ink">{label.title}</p>
                        <p className="text-[12px]">{label.merchant}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        {index} / {located.plan.installmentsTotal} {next && <StatusChip status={planStatus(located.plan, Date.now())} />}
                      </td>
                      <td className="px-5 py-3.5 font-extrabold text-ink">{usd(next ? nextDueAmount(located.plan) : amount)}</td>
                      <td className="px-5 py-3.5 text-right">
                        {next && <TxButton label="Pagar cuota" busyKey={`pay-${located.plan.planId}`} onClick={() => void pay(located)} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
