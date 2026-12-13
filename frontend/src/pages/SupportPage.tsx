import { useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, Github, IconLifebuoy, Sparkles } from "../components/icons";

import type { Nav } from "../App";
import { PageHeader, Panel, SectionTitle } from "../components/ui";
import { tt } from "../i18n";
import { explorerTx } from "../lib/chain";
import { useFundora } from "../lib/store";
import { planStatus } from "fundora-off-chain";

type Topic = "payment" | "late" | "frozen" | "wallet";

const TOPICS: { id: Topic; label: string }[] = [
  { id: "payment", label: tt("No veo mi pago") },
  { id: "late", label: tt("Tengo una cuota vencida") },
  { id: "frozen", label: tt("Mi perfil está congelado") },
  { id: "wallet", label: tt("No puedo conectar mi wallet") },
];

function SupportAssistant({ nav }: { nav: Nav }) {
  const { activity, plans, profile, demo } = useFundora();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [applied, setApplied] = useState(false);
  const overdue = plans.find(({ plan }) => ["late", "default"].includes(planStatus(plan, Date.now())));
  const lastPayment = activity.find((item) => item.kind === "payment");

  const reply = topic === "payment"
    ? lastPayment
      ? tt("Veo un registro de cuota pagada en tu actividad. Abre el hash para comprobar el estado de la transacción en Cardanoscan.")
      : tt("No encuentro un pago reciente en la actividad de esta wallet. Revisa si la wallet confirmó el envío y vuelve a cargar la app.")
    : topic === "late"
      ? overdue
        ? tt("Encontré un acuerdo con cuota vencida. Puedes pagar desde Mis cuotas; el recargo aparece antes de firmar.")
        : tt("No veo cuotas vencidas en este momento. Revisa el calendario de Mis cuotas para tu próximo vencimiento.")
      : topic === "frozen"
        ? profile?.profile.frozen
          ? tt("El contrato marca tu perfil como congelado. Las compras nuevas están bloqueadas; soporte puede orientarte sobre los pasos disponibles.")
          : tt("Tu perfil no aparece congelado en la información disponible. Si el estado no coincide, vuelve a sincronizar la wallet.")
        : topic === "wallet"
          ? tt("Comprueba que la wallet esté en preprod, desbloqueada y que el navegador permita la extensión. Después intenta conectarla otra vez.")
          : tt("Elige el tema que quieres resolver y te guío con la información disponible en tu cuenta.");

  const action = topic === "payment" && lastPayment
    ? { label: tt("Abrir Cardanoscan"), onClick: () => window.open(explorerTx(lastPayment.txHash), "_blank", "noopener,noreferrer") }
    : topic === "late" || topic === "frozen"
      ? { label: topic === "frozen" ? tt("Revisar mis cuotas") : tt("Ir a Mis cuotas"), onClick: () => nav.go("cuotas") }
      : topic === "payment"
        ? { label: tt("Ver actividad"), onClick: () => nav.go("actividad") }
        : topic === "wallet"
          ? { label: tt("Abrir wallet"), onClick: nav.openWallet }
          : null;

  const choose = (next: Topic) => { setTopic(next); setApplied(false); };
  const apply = () => {
    if (!topic || !action) return;
    setApplied(true);
    action.onClick();
  };

  return (
    <section className="card mb-5 overflow-hidden" aria-label={tt("Asistente de soporte")}>
      <div className="relative overflow-hidden bg-ink px-5 py-5 text-white sm:px-6">
        <div className="absolute -right-2 -top-8 opacity-35" aria-hidden><IconLifebuoy size={125} /></div>
        <div className="relative flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-neon text-ink"><Sparkles size={22} /></span>
          <div>
            <p className="font-display text-[19px] font-extrabold">{tt("Asistente Fundora")}</p>
            <p className="mt-0.5 max-w-xl text-[13px] leading-relaxed text-white/70">{tt("Cuéntame qué pasó. Revisaré el estado visible de tu cuenta y te llevaré al siguiente paso.")}</p>
          </div>
        </div>
        <span className="relative mt-3 inline-flex rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white/75">{demo ? tt("Simulación local") : tt("Ayuda guiada")}</span>
      </div>

      <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-slate">{tt("Elige un tema")}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {TOPICS.map((item) => (
              <button key={item.id} onClick={() => choose(item.id)} className={`flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[13px] font-semibold transition ${topic === item.id ? "border-ink bg-ink text-white" : "border-mist bg-white hover:border-slate/40"}`}>
                {item.label}<ArrowRight size={15} />
              </button>
            ))}
          </div>
        </div>

        <div className="flex min-h-[205px] flex-col rounded-2xl bg-fog p-4">
          <div className="flex items-center gap-2 text-[12px] font-bold text-moss"><span className="h-2 w-2 rounded-full bg-neon-2" />{tt("Respuesta")}</div>
          {topic ? (
            <>
              <p className="mt-3 self-end rounded-2xl rounded-br-sm bg-white px-3.5 py-2.5 text-[13px] font-semibold shadow-sm">{TOPICS.find((x) => x.id === topic)?.label}</p>
              <p className="mt-2 max-w-[95%] rounded-2xl rounded-tl-sm bg-mint px-3.5 py-3 text-[13px] leading-relaxed">{reply}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                <p className="text-[11px] leading-snug text-slate">{tt("El asistente no modifica transacciones ni contratos. Las acciones reales requieren tu wallet.")}</p>
                {action && <button onClick={apply} className="btn-ink inline-flex h-9 shrink-0 items-center gap-2 px-3.5 text-[12px]">{applied ? <><CheckCircle2 size={15} />{tt("Abierto")}</> : <>{action.label}<ArrowRight size={14} /></>}</button>}
              </div>
            </>
          ) : <p className="my-auto text-[13px] leading-relaxed text-slate">{tt("Selecciona una opción para recibir una guía basada en la actividad y el estado de tu perfil.")}</p>}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  [tt("Conecta tu wallet"), tt("Cualquier wallet Cardano CIP-30 en preprod. Recarga fUSD de prueba gratis.")],
  [tt("Abre tu perfil"), tt("Un NFT de perfil guarda tu nivel, tus puntos y tus líneas. Empiezas en Semilla.")],
  [tt("Compra con inicial"), tt("Pagas la inicial de tu nivel; el pool paga el resto al comercio al instante.")],
  [tt("Paga tus cuotas"), tt("Cada 15 días, sin intereses. A tiempo ganas puntos y subes de nivel.")],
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
        <SupportAssistant nav={nav} />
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
