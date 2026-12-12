import { ExternalLink, History } from "../components/icons";

import type { Nav } from "../App";
import { ConnectPrompt, Empty, PageHeader, Panel } from "../components/ui";
import { explorerTx } from "../lib/chain";
import { dateTime, shortHash } from "../lib/format";
import { useFundora } from "../lib/store";
import { ActivityItem } from "./HomePage";
import { tt } from "../i18n";

export function ActivityPage({ nav }: { nav: Nav }) {
  const { activity, wallet } = useFundora();
  return (
    <>
      <PageHeader doodle="coffee" title={tt("Actividad")} subtitle={tt("Cada acción es una transacción en Cardano. Ábrela en el explorador para verificarla.")} />
      <Panel>
        {!wallet ? (
          <ConnectPrompt onConnect={nav.openWallet} />
        ) : activity.length === 0 ? (
          <Empty doodle="reading" title={tt("Sin actividad todavía")} body={tt("Recarga fUSD de prueba, abre tu perfil y financia tu primera compra.")} action={tt("Explorar ofertas")} onAction={() => nav.go("explorar")} />
        ) : (
          <div className="card divide-y divide-mist px-5">
            {activity.map((a) => (
              <div key={a.txHash} className="flex flex-wrap items-center gap-3">
                <div className="min-w-[260px] flex-1">
                  <ActivityItem a={a} />
                </div>
                <span className="text-xs text-slate">{dateTime(a.at)}</span>
                <a href={explorerTx(a.txHash)} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-mono text-xs font-semibold text-moss hover:underline">
                  {shortHash(a.txHash)} <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}
