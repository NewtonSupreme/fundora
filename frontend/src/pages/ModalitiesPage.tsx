import { LEVELS, parseUnits, quote } from "fundora-off-chain";
import { useState } from "react";

import type { Nav } from "../App";
import { LevelBadge } from "../components/Art";
import {
  type AppIcon,
  ArrowRight,
  ChevronRight,
  IconBasket,
  IconCalendar,
  IconChart,
  IconCoins,
  IconHandCoins,
  IconPercent,
  IconScan,
  IconShield,
  IconStore,
} from "../components/icons";
import { PageHeader, Panel, SectionTitle } from "../components/ui";
import { usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

type Modality = { icon: AppIcon; tone: string; title: string; tag: string; body: string; facts: string[]; cta: string; go: (nav: Nav) => void };

const MODALITIES: Modality[] = [
  {
    icon: IconStore,
    tone: "bg-mint",
    title: tt("Compra en cuotas"),
    tag: tt("Línea principal"),
    body: tt("Tecnología, hogar, moda, educación, deportes y seguros. Pagas una inicial y el resto en cuotas."),
    facts: [tt("Inicial desde 20%"), tt("3 a 6 cuotas"), tt("Cada 14 días"), tt("0% de interés")],
    cta: tt("Explorar ofertas"),
    go: (nav) => nav.go("explorar"),
  },
  {
    icon: IconBasket,
    tone: "bg-sky-soft",
    title: tt("Línea cotidiana"),
    tag: tt("Mercado · farmacia · comida"),
    body: tt("Un tercio de tu línea principal para el día a día. Se libera con cada cuota que pagas."),
    facts: [tt("Mismas reglas de inicial"), tt("Comisión baja para el comercio"), tt("Se recarga al pagar")],
    cta: tt("Ver comercios"),
    go: (nav) => nav.go("comercios"),
  },
  {
    icon: IconScan,
    tone: "bg-lav-soft",
    title: tt("Pago en tienda"),
    tag: tt("QR o enlace de cobro"),
    body: tt("El comercio te muestra un QR o te envía un enlace con el monto. Lo financias desde tu wallet en segundos."),
    facts: [tt("Monto fijado por el comercio"), tt("Cobro inmediato"), tt("Sin tarjeta")],
    cta: tt("Pagar en tienda"),
    go: (nav) => nav.payInStore(),
  },
  {
    icon: IconShield,
    tone: "bg-mint",
    title: tt("Seguros en cuotas"),
    tag: tt("Vehículos · personas · hogar"),
    body: tt("La prima anual de tu póliza, en cuotas sin intereses. Vigente desde el primer día mientras pagues a tiempo."),
    facts: [tt("RCV y cobertura amplia"), tt("Salud, vida y funerario"), tt("Póliza digital")],
    cta: tt("Cotizar un seguro"),
    go: (nav) => nav.go("seguros"),
  },
  {
    icon: IconPercent,
    tone: "bg-[#fff1c2]",
    title: tt("Inicial flexible"),
    tag: tt("Tú decides cuánto"),
    body: tt("Paga más que el mínimo para cuotas más pequeñas o para que la compra quepa en tu línea. Cada dólar de inicial suma 1 punto."),
    facts: [tt("Mínimo según tu nivel"), tt("Más inicial = cuotas menores"), tt("1 punto por dólar")],
    cta: tt("Simular compra"),
    go: (nav) => nav.simulate(),
  },
  {
    icon: IconCalendar,
    tone: "bg-sky-soft",
    title: tt("Adelanta cuotas"),
    tag: tt("Sin penalidad"),
    body: tt("Paga antes de la fecha cuando quieras. Cuenta como pago a tiempo, libera tu línea y suma 2 puntos por dólar."),
    facts: [tt("Sin cargos extra"), tt("Libera tu línea al instante"), tt("2 puntos por dólar")],
    cta: tt("Ver mis cuotas"),
    go: (nav) => nav.go("cuotas"),
  },
];

const RULES: [string, string][] = [
  [tt("Calendario"), tt("Las cuotas vencen cada 14 días desde la compra. Tienes 3 días de gracia después de cada fecha.")],
  [tt("Pago tardío"), tt("Fuera de la gracia la cuota lleva un recargo del 5%, bajas un nivel y tus puntos vuelven al mínimo de ese nivel.")],
  [tt("Mora de 28 días"), tt("El plan pasa a pérdida: el pool absorbe lo pendiente, tu perfil queda congelado en nivel 1 y no puedes hacer nuevas compras.")],
  [tt("Puntos y niveles"), tt("1 punto por dólar de inicial y 2 por dólar de cuota pagada a tiempo. Con más puntos subes de nivel: menos inicial, más cuotas y más línea.")],
  [tt("Comisión del comercio"), tt("El comercio paga su comisión (MDR): 3% cotidiano, 4% general, 5% restaurantes y seguros. Tú no pagas intereses ni comisiones.")],
  [tt("De dónde sale el rendimiento"), tt("Las comisiones de los comercios y los recargos por mora van al pool de liquidez, que reparte el valor entre quienes depositan (fLP).")],
  [tt("Pausa de emergencia"), tt("El administrador puede pausar nuevas compras, perfiles y depósitos. Nunca puede bloquear pagos de cuotas ni retiros.")],
  [tt("Transparencia"), tt("Cada regla está en un contrato inteligente en Cardano (Aiken). Los parámetros se cambian con propuesta y un retraso público.")],
];

export function ModalitiesPage({ nav }: { nav: Nav }) {
  const { profile } = useFundora();
  const myLevel = profile?.profile.level ?? 1;
  const [price, setPrice] = useState("700");
  const [level, setLevel] = useState(myLevel);
  const fee = 400;
  const q = quote(level, parseUnits(price), fee);

  return (
    <>
      <PageHeader doodle="sitting" title={tt("Cómo funciona")} subtitle={tt("Modalidades de financiamiento y las reglas que las hacen cumplir. Todo vive en un contrato inteligente en Cardano: nadie puede cambiar tu acuerdo después de firmarlo.")} />
      <Panel>
        <SectionTitle title={tt("Modalidades")} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {MODALITIES.map((m) => (
            <article key={m.title} className="card flex flex-col p-5">
              <div className="flex items-start gap-3.5">
                <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${m.tone}`}>
                  <m.icon duo size={32} />
                </span>
                <div>
                  <p className="text-[12px] font-bold uppercase tracking-wider text-slate">{m.tag}</p>
                  <h3 className="font-display text-[19px] font-bold leading-tight">{m.title}</h3>
                </div>
              </div>
              <p className="mt-3 text-[14.5px] leading-relaxed text-slate">{m.body}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {m.facts.map((f) => (
                  <span key={f} className="rounded-full bg-fog px-2.5 py-1 text-[12.5px] font-semibold">
                    {f}
                  </span>
                ))}
              </div>
              <button onClick={() => m.go(nav)} className="link mt-auto inline-flex w-fit items-center gap-1 pt-4 text-[14.5px]">
                {m.cta} <ChevronRight size={15} weight="bold" />
              </button>
            </article>
          ))}
        </div>

        <section className="mt-9">
          <SectionTitle title={tt("Tu nivel define tus condiciones")} />
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-mist text-[12.5px] text-slate">
                  <th className="px-5 py-3 font-semibold">{tt("Nivel")}</th>
                  <th className="px-3 py-3 font-semibold">{tt("Desde")}</th>
                  <th className="px-3 py-3 font-semibold">{tt("Inicial mínima")}</th>
                  <th className="px-3 py-3 font-semibold">{tt("Cuotas")}</th>
                  <th className="px-3 py-3 font-semibold">{tt("Línea principal")}</th>
                  <th className="px-5 py-3 font-semibold">{tt("Línea cotidiana")}</th>
                </tr>
              </thead>
              <tbody>
                {LEVELS.map((l) => {
                  const mine = l.level === myLevel;
                  return (
                    <tr key={l.level} className={`border-b border-mist last:border-0 ${mine ? "bg-mint/60" : ""}`}>
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2.5 font-semibold">
                          <LevelBadge level={l.level} size={30} />
                          {l.level} · {l.name}
                          {mine && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white">{tt("Tú")}</span>}
                        </span>
                      </td>
                      <td className="tabular px-3 py-3">{tt("{0} pts", l.threshold.toLocaleString("en-US"))}</td>
                      <td className="tabular px-3 py-3 font-semibold">{Number(l.downPaymentBps) / 100}%</td>
                      <td className="tabular px-3 py-3 font-semibold">{l.installments}</td>
                      <td className="tabular px-3 py-3">{usd(l.mainLimit, 0)}</td>
                      <td className="tabular px-5 py-3">{usd(l.dailyLimit, 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-9">
          <SectionTitle title={tt("¿Quién paga qué? Un ejemplo")} />
          <div className="card p-5 md:p-6">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <p className="mb-1.5 text-[13px] font-semibold">{tt("Precio de la compra")}</p>
                <div className="flex flex-wrap gap-2">
                  {["100", "300", "700", "1500"].map((v) => (
                    <button key={v} aria-pressed={price === v} onClick={() => setPrice(v)} className="chip h-10 px-4 text-[14px]">
                      ${Number(v).toLocaleString("en-US")}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[13px] font-semibold">{tt("Nivel")}</p>
                <div className="flex flex-wrap gap-2">
                  {LEVELS.map((l) => (
                    <button key={l.level} aria-pressed={level === l.level} onClick={() => setLevel(l.level)} className="chip h-10 w-10 justify-center px-0 text-[14px]" aria-label={tt("Nivel {0}", l.level)}>
                      {l.level}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-stretch">
              <Flow icon={IconHandCoins} title={tt("Tú")} tone="bg-mint" lines={[[tt("Hoy (inicial)"), usd(q.downPayment)], [tt("{0} cuotas cada 14 días", q.installments), usd(q.installment)], [tt("Intereses"), "$0.00"]]} total={[tt("Pagas en total"), usd(q.price)]} />
              <Arrow />
              <Flow icon={IconStore} title={tt("Comercio")} tone="bg-sky-soft" lines={[[tt("Precio"), usd(q.price)], [tt("Comisión ({0}%)", fee / 100), `−${usd(q.merchantFee)}`]]} total={[tt("Recibe hoy"), usd(q.price - q.merchantFee)]} />
              <Arrow />
              <Flow icon={IconCoins} title={tt("Pool de liquidez")} tone="bg-lav-soft" lines={[[tt("Adelanta al comercio"), usd(q.poolPayout)], [tt("Recupera con tus cuotas"), usd(q.principal)]]} total={[tt("Gana (comisión)"), `+${usd(q.merchantFee)}`]} />
            </div>
            <p className="mt-4 text-[13px] text-slate">{tt("Con nivel {0} la inicial mínima es", level)}{" "}{Number(LEVELS[level - 1]!.downPaymentBps) / 100}{tt("%. Si pagas a tiempo ganas {0} puntos por la inicial y {1} por las cuotas.", q.points.toString(), ((q.principal / 1_000_000n) * 2n).toString())}</p>
          </div>
        </section>

        <section className="mt-9 grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <SectionTitle title={tt("Reglas del contrato")} />
            <div className="card divide-y divide-mist">
              {RULES.map(([title, body]) => (
                <details key={title} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold">
                    {title}
                    <ChevronRight size={17} weight="bold" className="shrink-0 transition group-open:rotate-90" />
                  </summary>
                  <p className="mt-2 text-[14px] leading-relaxed text-slate">{body}</p>
                </details>
              ))}
            </div>
          </div>
          <div className="card-dark on-dark flex flex-col p-6">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-neon">
              <IconChart size={26} className="text-ink" />
            </span>
            <h3 className="mt-4 font-display text-[22px] font-bold leading-tight">{tt("¿Tienes liquidez? Financia a la comunidad")}</h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-white/75">{tt("Deposita en el pool y gana con las comisiones de los comercios y los recargos por mora. Sin bloqueo: retiras cuando quieras al valor del fLP.")}</p>
            <button onClick={() => nav.go("invertir")} className="btn-neon mt-auto inline-flex h-12 w-fit items-center gap-2 px-6 text-[15px]">{tt("Ir a Fundora Earn")}{" "}<ArrowRight size={17} weight="bold" />
            </button>
          </div>
        </section>
      </Panel>
    </>
  );
}

function Flow({ icon: Icon, title, tone, lines, total }: { icon: AppIcon; title: string; tone: string; lines: [string, string][]; total: [string, string] }) {
  return (
    <div className="flex flex-col rounded-2xl border border-mist p-4">
      <div className="flex items-center gap-2.5">
        <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}>
          <Icon duo size={24} />
        </span>
        <p className="font-display text-[16px] font-bold">{title}</p>
      </div>
      <dl className="mt-3 space-y-1.5 text-[13.5px]">
        {lines.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-slate">{k}</dt>
            <dd className="tabular font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto flex justify-between gap-3 border-t border-mist pt-2.5 text-[14px]">
        <span className="font-semibold">{total[0]}</span>
        <span className="tabular font-display font-bold">{total[1]}</span>
      </div>
    </div>
  );
}

function Arrow() {
  return (
    <div className="hidden items-center justify-center text-slate lg:flex" aria-hidden>
      <ArrowRight size={22} weight="bold" />
    </div>
  );
}
