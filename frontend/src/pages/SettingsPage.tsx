import { ExternalLink } from "../components/icons";

import { PageHeader, Panel, SectionTitle } from "../components/ui";
import { AvatarPicker } from "../components/AvatarPicker";
import { DEPLOYMENT, explorerAddress, explorerPolicy, explorerTx, NETWORK } from "../lib/chain";
import { useFundora } from "../lib/store";
import { locale, LOCALES, setLocale, tt } from "../i18n";
import { detectionNote } from "../components/LanguagePicker";
import { openTour } from "../components/Onboarding";

const DAY = 86_400_000;
const span = (ms: number) => (ms >= DAY ? tt("{0} días", ms / DAY) : ms >= 3_600_000 ? tt("{0} h", ms / 3_600_000) : tt("{0} s", ms / 1000));

export function SettingsPage() {
  const { client, config, providerName, deployed } = useFundora();
  const rows: [string, string | undefined, string | undefined][] = client
    ? [
        [tt("Script Fundora (policy id / hash)"), client.policyId, explorerPolicy(client.policyId)],
        [tt("Dirección del protocolo"), client.address, explorerAddress(client.address)],
        [tt("Settings NFT (contracts-library)"), client.scripts.settings.policyId, explorerPolicy(client.scripts.settings.policyId)],
        [tt("Dirección de Settings"), client.scripts.settings.address, explorerAddress(client.scripts.settings.address)],
        [tt("fUSD (stablecoin de prueba)"), DEPLOYMENT?.stable.policyId, DEPLOYMENT ? explorerPolicy(DEPLOYMENT.stable.policyId) : undefined],
        [
          tt("Script de referencia"),
          DEPLOYMENT?.referenceScript ? `${DEPLOYMENT.referenceScript.txHash}#${DEPLOYMENT.referenceScript.outputIndex}` : undefined,
          DEPLOYMENT?.referenceScript ? explorerTx(DEPLOYMENT.referenceScript.txHash) : undefined,
        ],
      ]
    : [];
  return (
    <>
      <PageHeader doodle="plant" title={tt("Configuración")} subtitle={tt("La red, el proveedor y los contratos que usa esta app. Todo es público y verificable.")} />
      <Panel>
        <AvatarPicker />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Info label={tt("Red")} value={NETWORK} />
          <Info label={tt("Proveedor de datos")} value={providerName} />
          <Info label={tt("Estado del protocolo")} value={!deployed ? tt("No desplegado") : config ? (config.paused ? tt("En pausa") : tt("Activo")) : "…"} />
        </div>
        <div className="card mt-5 p-5">
          <SectionTitle title={tt("Idioma")} />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={tt("Idioma")}>
            {LOCALES.map((l) => (
              <button key={l.id} lang={l.id} role="radio" aria-checked={l.id === locale} aria-pressed={l.id === locale} onClick={() => l.id !== locale && setLocale(l.id)} className="chip h-10 px-4 text-[14px]">
                {l.name}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-xs text-slate">
            {detectionNote()} {tt("Puedes compartir un enlace en otro idioma con ?lang=en, ?lang=pt, ?lang=zh…")}
          </p>
        </div>
        <div className="card mt-5 flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="font-bold">{tt("Introducción a Fundora")}</p>
            <p className="text-[13.5px] text-slate">{tt("Las cinco pantallas de bienvenida: cuotas, niveles, cashback y seguridad.")}</p>
          </div>
          <button onClick={() => (localStorage.removeItem("fundora.firststeps.hidden"), openTour())} className="btn-ghost px-5 py-2.5 text-sm">{tt("Ver la introducción")}</button>
        </div>
        {config && (
          <div className="card mt-5 p-5">
            <SectionTitle title={tt("Parámetros gobernados (contracts-library Settings)")} />
            <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-4">
              <Info label={tt("Frecuencia de cuotas")} value={span(config.intervalMs)} />
              <Info label={tt("Días de gracia")} value={span(config.graceMs)} />
              <Info label={tt("Recargo por mora")} value={`${config.lateFeeBps / 100}%`} />
              <Info label={tt("Pausa")} value={config.paused ? tt("Sí") : tt("No")} />
            </div>
            <p className="mt-3 text-xs text-slate">{tt("Los cambios se proponen y aplican con un retraso público (timelock), así los usuarios ven cualquier cambio antes de que ocurra.")}</p>
          </div>
        )}
        <div className="card mt-5 p-5">
          <SectionTitle title={tt("Contratos")} />
          {rows.length === 0 && <p className="text-sm text-slate">{tt("Sin despliegue registrado para {0}.", NETWORK)}</p>}
          <dl className="divide-y divide-mist">
            {rows.map(([k, v, href]) => (
              <div key={k} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-sm font-semibold">{k}</dt>
                <dd className="flex items-center gap-2 break-all font-mono text-xs text-slate">
                  {v ?? "—"}
                  {href && (
                    <a href={href} target="_blank" rel="noreferrer" className="text-moss" aria-label={tt("Abrir {0} en el explorador", k)}>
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
