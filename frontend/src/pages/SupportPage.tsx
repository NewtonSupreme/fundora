import { ChevronDown, Github } from "../components/icons";

import type { Nav } from "../App";
import { PageHeader, Panel, SectionTitle } from "../components/ui";
import { tt } from "../i18n";

const STEPS = [
  [tt("Conecta tu wallet"), tt("Cualquier wallet Cardano CIP-30 en preprod. Recarga fUSD de prueba gratis.")],
  [tt("Abre tu perfil"), tt("Un NFT de perfil guarda tu nivel, tus puntos y tus líneas. Empiezas en Semilla.")],
  [tt("Compra con inicial"), tt("Pagas la inicial de tu nivel; el pool paga el resto al comercio al instante.")],
  [tt("Paga tus cuotas"), tt("Cada 14 días, sin intereses. A tiempo ganas puntos y subes de nivel.")],
];

const FAQ = [
  [tt("¿Cobran intereses?"), tt("No. Pagas exactamente el precio del producto. Fundora gana con la comisión que paga el comercio (como una tarjeta), y con recargos solo si pagas tarde.")],
  [tt("¿Qué pasa si pago tarde?"), tt("Hay días de gracia. Después, la cuota lleva un recargo del 5% y bajas un nivel. Tras 28 días de mora el acuerdo se castiga y el perfil se congela.")],
  [tt("¿Quién guarda mi dinero?"), tt("Nadie: tus fondos están en tu wallet y el crédito vive en contratos inteligentes auditables en Cardano. El comercio cobra en la misma transacción en que compras.")],
  [tt("¿Qué es la línea cotidiana?"), tt("Una segunda línea, igual a un tercio de la principal, para compras del día a día: mercado, farmacia, restaurantes.")],
  [tt("¿Por qué Cardano?"), tt("Contratos deterministas (eUTxO): sabes antes de firmar exactamente qué hará la transacción y cuánto cuesta. Comisiones bajas y finalidad rápida.")],
  [tt("¿Puedo invertir?"), tt("Sí. Deposita fUSD en el pool y recibe fLP. El valor de cada fLP sube con las comisiones de los comercios y los recargos por mora.")],
];

export function SupportPage({ nav }: { nav: Nav }) {
  return (
    <>
      <PageHeader doodle="loving" title={tt("Soporte")} subtitle={tt("Cómo funciona Fundora y respuestas a las preguntas frecuentes.")} />
      <Panel>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {STEPS.map(([t, b], i) => (
            <div key={t} className="card p-5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-sm font-extrabold text-neon">{i + 1}</span>
              <p className="mt-3 font-bold">{t}</p>
              <p className="text-sm text-slate">{b}</p>
            </div>
          ))}
        </div>
        <div className="card mt-5 p-5">
          <SectionTitle title={tt("Preguntas frecuentes")} />
          <div className="divide-y divide-mist">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
                  {q}
                  <ChevronDown size={18} className="transition group-open:rotate-180" />
                </summary>
                <p className="mt-2 text-sm text-slate">{a}</p>
              </details>
            ))}
          </div>
        </div>
        <div className="card-dark mt-5 flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="font-display text-lg font-bold">{tt("Fundora es código abierto")}</p>
            <p className="text-sm text-white/75">{tt("Contratos Aiken, librería MeshJS y esta app. Construido por el equipo Newton para el Cardano DevX Hackathon.")}</p>
          </div>
          <div className="flex gap-3">
            <a href="https://github.com/NewtonSupreme/fundora" target="_blank" rel="noreferrer" className="btn-neon inline-flex items-center gap-2 px-4 py-2.5 text-sm">
              <Github size={16} />{" "}{tt("Ver en GitHub")}</a>
            <button onClick={() => nav.go("explorar")} className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-white">{tt("Empezar")}</button>
          </div>
        </div>
      </Panel>
    </>
  );
}
