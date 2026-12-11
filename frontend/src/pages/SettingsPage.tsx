import { ExternalLink } from "../components/icons";

import { PageHeader, Panel, SectionTitle } from "../components/ui";
import { DEPLOYMENT, explorerAddress, explorerPolicy, explorerTx, NETWORK } from "../lib/chain";
import { useFundora } from "../lib/store";

const DAY = 86_400_000;
const span = (ms: number) => (ms >= DAY ? `${ms / DAY} días` : ms >= 3_600_000 ? `${ms / 3_600_000} h` : `${ms / 1000} s`);

export function SettingsPage() {
  const { client, config, providerName, deployed } = useFundora();
  const rows: [string, string | undefined, string | undefined][] = client
    ? [
        ["Script Fundora (policy id / hash)", client.policyId, explorerPolicy(client.policyId)],
        ["Dirección del protocolo", client.address, explorerAddress(client.address)],
        ["Settings NFT (contracts-library)", client.scripts.settings.policyId, explorerPolicy(client.scripts.settings.policyId)],
        ["Dirección de Settings", client.scripts.settings.address, explorerAddress(client.scripts.settings.address)],
        ["fUSD (stablecoin de prueba)", DEPLOYMENT?.stable.policyId, DEPLOYMENT ? explorerPolicy(DEPLOYMENT.stable.policyId) : undefined],
        [
          "Script de referencia",
          DEPLOYMENT?.referenceScript ? `${DEPLOYMENT.referenceScript.txHash}#${DEPLOYMENT.referenceScript.outputIndex}` : undefined,
          DEPLOYMENT?.referenceScript ? explorerTx(DEPLOYMENT.referenceScript.txHash) : undefined,
        ],
      ]
    : [];
  return (
    <>
      <PageHeader title="Configuración" subtitle="La red, el proveedor y los contratos que usa esta app. Todo es público y verificable." />
      <Panel>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Info label="Red" value={NETWORK} />
          <Info label="Proveedor de datos" value={providerName} />
          <Info label="Estado del protocolo" value={!deployed ? "No desplegado" : config ? (config.paused ? "En pausa" : "Activo") : "…"} />
        </div>
        {config && (
          <div className="card mt-5 p-5">
            <SectionTitle title="Parámetros gobernados (contracts-library Settings)" />
            <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-4">
              <Info label="Frecuencia de cuotas" value={span(config.intervalMs)} />
              <Info label="Días de gracia" value={span(config.graceMs)} />
              <Info label="Recargo por mora" value={`${config.lateFeeBps / 100}%`} />
              <Info label="Pausa" value={config.paused ? "Sí" : "No"} />
            </div>
            <p className="mt-3 text-xs text-slate">Los cambios se proponen y aplican con un retraso público (timelock), así los usuarios ven cualquier cambio antes de que ocurra.</p>
          </div>
        )}
        <div className="card mt-5 p-5">
          <SectionTitle title="Contratos" />
          {rows.length === 0 && <p className="text-sm text-slate">Sin despliegue registrado para {NETWORK}.</p>}
          <dl className="divide-y divide-mist">
            {rows.map(([k, v, href]) => (
              <div key={k} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-sm font-semibold">{k}</dt>
                <dd className="flex items-center gap-2 break-all font-mono text-xs text-slate">
                  {v ?? "—"}
                  {href && (
                    <a href={href} target="_blank" rel="noreferrer" className="text-moss" aria-label={`Abrir ${k} en el explorador`}>
                      <ExternalLink size={13} />
                    </a>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </Panel>
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate">{label}</p>
      <p className="font-display mt-1 text-lg font-bold capitalize">{value}</p>
    </div>
  );
}
