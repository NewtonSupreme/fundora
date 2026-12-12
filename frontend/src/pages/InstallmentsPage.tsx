import { nextDueAmount, planSchedule, planStatus } from "fundora-off-chain";
import { CalendarCheck2 } from "../components/icons";

import type { Nav } from "../App";
import { planLabel, usePay } from "../components/PlanRow";
import { ConnectPrompt, Empty, PageHeader, Panel, StatusChip, TxButton } from "../components/ui";
import { date, until, usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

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
        doodle="sprinting"
        title={tt("Mis cuotas")}
        subtitle={tt("Paga antes del vencimiento (más {0} días de gracia) para ganar 2 puntos por cada $1 y subir de nivel. Puedes adelantar cuotas cuando quieras.", grace)}
      />
      <Panel>
        {!wallet ? (
          <ConnectPrompt onConnect={nav.openWallet} />
        ) : rows.length === 0 ? (
          <Empty doodle="meditating" title={tt("No tienes pagos pendientes")} body={tt("¡Estás al día! Financia tu próxima compra cuando quieras.")} action={tt("Explorar ofertas")} onAction={() => nav.go("explorar")} />
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper text-[12px] uppercase tracking-wide text-slate">
                <tr>
                  <th className="px-5 py-3">{tt("Vence")}</th>
                  <th className="px-5 py-3">{tt("Compra")}</th>
                  <th className="px-5 py-3">{tt("Cuota")}</th>
                  <th className="px-5 py-3">{tt("Monto")}</th>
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
                        {next && <TxButton label={tt("Pagar cuota")} busyKey={`pay-${located.plan.planId}`} onClick={() => void pay(located)} />}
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
