import { installments, levelInfo, lineLimit, nextDueAmount, quote, UNIT } from "fundora-off-chain";
import { type ReactNode, useEffect, useMemo, useState } from "react";

import type { Nav } from "../App";
import { Doodle, MerchantLogo } from "../components/Art";
import {
  type AppIcon,
  ArrowRight,
  Check,
  ChevronRight,
  IconCar,
  IconCertificate,
  IconCountdown,
  IconHandshake,
  IconHeartbeat,
  IconHouse,
  IconLifebuoy,
  IconLotus,
  IconMoto,
  IconShield,
  IconUmbrella,
  Info,
  ShieldCheck,
} from "../components/icons";
import { usePay } from "../components/PlanRow";
import { FlowSteps, Modal, PageHeader, Panel, Progress, SectionTitle, StickyFooter, TxButton } from "../components/ui";
import type { Product } from "../lib/catalog";
import { date, usd } from "../lib/format";
import {
  INSURANCE_LINES,
  type InsuranceGroup,
  type InsuranceKind,
  insurerById,
  insurerOption,
  INSURERS,
  lineOf,
  loadPolicies,
  type Policy,
  type PolicyOption,
  POLICY_STATE,
  policyState,
  quoteAccidents,
  quoteFuneral,
  quoteHealth,
  quoteHome,
  quoteLife,
  quoteVehicle,
  usdUnits,
  VEHICLE_LIMITS,
  type VehicleType,
} from "../lib/insurance";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

const FEE_BPS = 500;

export const INSURANCE_ICON: Record<InsuranceKind, AppIcon> = {
  auto: IconCar,
  moto: IconMoto,
  salud: IconHeartbeat,
  vida: IconUmbrella,
  accidentes: IconLifebuoy,
  funerario: IconLotus,
  hogar: IconHouse,
};

const GROUPS: { id: InsuranceGroup | "todos"; label: string }[] = [
  { id: "todos", label: tt("Todos") },
  { id: "vehiculos", label: tt("Vehículos") },
  { id: "personas", label: tt("Personas") },
  { id: "hogar", label: tt("Hogar") },
];

const pictureFor = (kind: InsuranceKind) => (kind === "auto" || kind === "moto" ? "cars" : kind === "hogar" ? "bed" : "checkup");

/** The policies issued from this browser for the connected key, kept fresh. */
export function usePolicies(): Policy[] {
  const { keyHash } = useFundora();
  const [list, setList] = useState<Policy[]>(() => loadPolicies(keyHash));
  useEffect(() => {
    const load = () => setList(loadPolicies(keyHash));
    load();
    window.addEventListener("fundora:policies", load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener("fundora:policies", load);
      window.removeEventListener("storage", load);
    };
  }, [keyHash]);
  return list;
}

export function InsurancePage({ nav }: { nav: Nav }) {
  const { profile } = useFundora();
  const level = profile?.profile.level ?? 1;
  const [group, setGroup] = useState<InsuranceGroup | "todos">("todos");
  const [quoting, setQuoting] = useState<InsuranceKind | null>(null);
  const policies = usePolicies();
  const lines = INSURANCE_LINES.filter((l) => group === "todos" || l.group === group);

  return (
    <>
      <PageHeader title={tt("Seguros")} subtitle={tt("Protege tu carro, tu salud y tu hogar, y paga la prima en cuotas sin intereses. La aseguradora cobra completo hoy; tú pagas cada 14 días.")} />
      <Panel>
        <section className="card-dark on-dark relative overflow-hidden px-5 py-6 md:px-10 md:py-9">
          <div className="relative z-10 max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-bold uppercase tracking-wider text-neon">
              <ShieldCheck size={15} weight="bold" />{" "}{tt("Fundora Seguros")}</span>
            <h2 className="mt-3 font-display text-[28px] font-bold leading-[1.08] tracking-tight md:text-[40px]">{tt("Tu póliza,")}{" "}<span className="text-neon">{tt("en cuotas sin intereses.")}</span>
            </h2>
            <p className="mt-3 hidden text-[15px] leading-relaxed text-white/75 sm:block">{tt("Cotiza en segundos, paga solo la inicial y quedas protegido desde hoy. Tu póliza digital llega al instante y su estado sigue tus pagos.")}</p>
            <div className="mt-4 flex flex-wrap gap-2 sm:mt-5 sm:gap-2.5">
              {[tt("Vigente desde el día 1"), tt("0% de interés"), tt("Póliza digital al instante")].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12.5px] font-semibold sm:text-[13px]">
                  <Check size={14} weight="bold" className="text-neon" /> {t}
                </span>
              ))}
            </div>
          </div>
          <Doodle name="levitate" ink="#ffffff" className="pointer-events-none absolute -bottom-3 right-2 hidden h-[92%] w-[34%] md:block" />
        </section>

        <div className="mt-7 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-[22px] font-bold tracking-tight md:text-[24px]">{tt("Elige qué proteger")}</h2>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label={tt("Tipo de seguro")}>
            {GROUPS.map((g) => (
              <button key={g.id} role="tab" aria-selected={group === g.id} aria-pressed={group === g.id} onClick={() => setGroup(g.id)} className="chip h-10 px-4 text-[14px]">
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {lines.map((l) => {
            const Icon = INSURANCE_ICON[l.kind];
            const q = quote(level, usdUnits(l.from), FEE_BPS);
            return (
              <button key={l.kind} onClick={() => setQuoting(l.kind)} className="card card-hover group flex flex-col p-5 text-left">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-mint">
                  <Icon duo size={32} />
                </span>
                <p className="mt-4 font-display text-[18px] font-bold leading-tight">{l.name}</p>
                <p className="mt-1 text-[14px] leading-snug text-slate">{l.headline}</p>
                <div className="mt-auto pt-5">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[12.5px] text-slate">{tt("Desde")}</p>
                      <p className="tabular font-display text-[22px] font-bold leading-none">
                        {usd(usdUnits(l.from), 0)}
                        <span className="text-[13px] font-semibold text-slate"> {tt("/año")}</span>
                      </p>
                    </div>
                    <span className="inline-flex h-10 items-center gap-1 rounded-full bg-ink px-4 text-[13.5px] font-bold text-white transition group-hover:bg-moss">{tt("Cotizar")}{" "}<ChevronRight size={15} weight="bold" />
                    </span>
                  </div>
                  <p className="tabular mt-2.5 border-t border-mist pt-2.5 text-[13px] text-slate">
                    <b className="text-ink">{usd(q.downPayment)}</b>{" "}{tt("hoy + {0} cuotas de {1}", q.installments, usd(q.installment))}</p>
                </div>
              </button>
            );
          })}
        </div>

        <MyPolicies policies={policies} onQuote={() => setQuoting("auto")} />

        <section className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[
            [IconCertificate, tt("Cotiza y elige"), tt("Compara coberturas, sumas aseguradas y deducibles. Ves la inicial y cada cuota antes de decidir.")],
            [IconHandshake, tt("Paga solo la inicial"), tt("La aseguradora recibe la prima completa al instante desde el pool de Fundora. Tú pagas el resto en cuotas, sin intereses.")],
            [IconCountdown, tt("Protegido mientras pagas"), tt("Con tus cuotas al día la póliza sigue vigente. Si te atrasas más de 3 días se suspende hasta que pagues.")],
          ].map(([Icon, title, body], i) => {
            const I = Icon as AppIcon;
            return (
              <div key={title as string} className="card flex gap-4 p-5">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-soft">
                  <I duo size={28} className="duo-sky" />
                </span>
                <div>
                  <p className="text-[12px] font-bold uppercase tracking-wider text-slate">{tt("Paso")}{" "}{i + 1}</p>
                  <p className="font-display text-[16px] font-bold">{title as string}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-slate">{body as string}</p>
                </div>
              </div>
            );
          })}
        </section>

        <p className="mt-6 flex items-start gap-2 text-[12.5px] leading-relaxed text-slate">
          <Info size={16} className="mt-0.5" />{tt("Escudo, Ceiba y Brújula Seguros son aseguradoras ficticias de demostración, registradas como comercios en Fundora (comisión de 4.5% a 5.5%). Las tarifas son ilustrativas: en producción las primas, coberturas y condiciones las emite cada aseguradora aliada.")}</p>
      </Panel>

      {quoting && <QuoteModal kind={quoting} level={level} nav={nav} onClose={() => setQuoting(null)} />}
    </>
  );
}

// ------------------------------------------------------------------ my policies

function MyPolicies({ policies, onQuote }: { policies: Policy[]; onQuote: () => void }) {
  const { plans } = useFundora();
  const pay = usePay();
  const now = Date.now();
  if (policies.length === 0) {
    return (
      <section className="mt-8">
        <SectionTitle title={tt("Mis pólizas")} />
        <div className="card flex flex-col items-center gap-2 p-8 text-center">
          <Doodle name="reading" className="h-32 w-40" />
          <p className="font-display text-[18px] font-bold">{tt("Aún no tienes pólizas")}</p>
          <p className="max-w-sm text-[14px] text-slate">{tt("Cotiza tu primer seguro: lo pagas en cuotas y queda vigente desde hoy.")}</p>
          <button onClick={onQuote} className="btn-ink mt-2 h-11 px-6 text-[14.5px]">{tt("Cotizar seguro de carro")}</button>
        </div>
      </section>
    );
  }
  return (
    <section className="mt-8">
      <SectionTitle title={tt("Mis pólizas")} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {policies.map((p) => {
          const located = plans.find((l) => l.plan.planId === p.planId);
          const state = policyState(p, located?.plan, now);
          const s = POLICY_STATE[state];
          const Icon = INSURANCE_ICON[p.kind];
          const elapsed = (now - p.issuedAt) / (p.endsAt - p.issuedAt);
          const tone = { ok: "bg-mint text-deal", warn: "bg-[#fff1c2] text-[#7a5600]", bad: "bg-[#ffe2d9] text-[#a4300f]", muted: "bg-fog text-slate" }[s.tone];
          return (
            <article key={p.number} className="card overflow-hidden">
              <div className="flex items-start gap-4 p-5">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-mint">
                  <Icon duo size={32} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-[17px] font-bold leading-tight">{p.name}</p>
                    <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold ${tone}`}>{s.label}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[14px] text-slate">{p.insured}</p>
                  <p className="tabular mt-1 text-[12.5px] font-semibold tracking-wide text-ink/70">{tt("N.º {0} · {1}", p.number, insurerById(p.insurerId).name)}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-px border-y border-mist bg-mist text-center">
                {[
                  [tt("Suma asegurada"), usd(p.sumInsured, 0)],
                  [tt("Deducible"), p.deductible === 0n ? tt("Sin deducible") : usd(p.deductible, 0)],
                  [tt("Prima anual"), usd(p.premium)],
                ].map(([k, v]) => (
                  <div key={k} className="bg-white px-2 py-3">
                    <p className="text-[11.5px] text-slate">{k}</p>
                    <p className="tabular font-display text-[15px] font-bold">{v}</p>
                  </div>
                ))}
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between text-[12.5px] text-slate">
                  <span>{tt("Desde {0}", date(p.issuedAt))}</span>
                  <span>{tt("Hasta {0}", date(p.endsAt))}</span>
                </div>
                <Progress value={elapsed} className="mt-1.5" tone={s.tone === "bad" ? "bg-[#f0714d]" : "bg-ink"} />
                <p className="mt-2 text-[13px] text-slate">{s.detail}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  {located ? (
                    <p className="text-[13.5px]">{tt("Próxima cuota")}{" "}<b className="tabular">{usd(nextDueAmount(located.plan))}</b> · {date(Number(located.plan.nextDue))}
                    </p>
                  ) : (
                    <p className="text-[13.5px] text-slate">{tt("Prima pagada por completo")}</p>
                  )}
                  {located && (
                    <TxButton
                      label={state === "suspendida" ? tt("Pagar y reactivar") : tt("Pagar cuota")}
                      busyKey={`pay-${located.plan.planId}`}
                      onClick={() => void pay(located)}
                      className="btn-ink h-10 px-5 text-[14px]"
                    />
                  )}
                </div>
                <details className="group mt-4 rounded-2xl bg-fog px-4 py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-[14px] font-semibold">{tt("Coberturas incluidas")}{" "}<ChevronRight size={16} weight="bold" className="transition group-open:rotate-90" />
                  </summary>
                  <ul className="mt-2 space-y-1.5">
                    {p.coverages.map((c) => (
                      <li key={c} className="flex items-start gap-2 text-[13.5px]">
                        <Check size={15} weight="bold" className="mt-0.5 text-deal" /> {c}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

// --------------------------------------------------------------------- quoting

const CAR_BRANDS = ["Toyota", "Chevrolet", "Ford", "Hyundai", "Kia", "Mitsubishi", "Renault", "Chery", tt("Otra")];
const MOTO_BRANDS = ["Bera", "Empire Keeway", "Suzuki", "Yamaha", "Honda", tt("Otra")];

function Field({ label, children, hint, error }: { label: string; children: ReactNode; hint?: string; error?: string | null }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13.5px] font-semibold">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-[12.5px] font-semibold text-red-700">{error}</span> : hint && <span className="mt-1 block text-[12px] text-slate">{hint}</span>}
    </label>
  );
}

function Chips<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button type="button" key={v} aria-pressed={value === v} onClick={() => onChange(v)} className="chip h-10 px-4 text-[14px]">
          {label}
        </button>
      ))}
    </div>
  );
}

function Stepper({ value, min, max, onChange, unit }: { value: number; min: number; max: number; onChange: (v: number) => void; unit: string }) {
  return (
    <div className="flex items-center gap-3">
      <button type="button" aria-label={tt("Menos")} onClick={() => onChange(Math.max(min, value - 1))} className="grid h-11 w-11 place-items-center rounded-full bg-fog text-[20px] font-bold">
        −
      </button>
      <span className="tabular min-w-[96px] text-center font-display text-[18px] font-bold">
        {value} {unit}
      </span>
      <button type="button" aria-label={tt("Más")} onClick={() => onChange(Math.min(max, value + 1))} className="grid h-11 w-11 place-items-center rounded-full bg-fog text-[20px] font-bold">
        +
      </button>
    </div>
  );
}

const num = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;

type QStep = "datos" | "cobertura" | "aseguradora" | "resumen";
const Q_STEPS: QStep[] = ["datos", "cobertura", "aseguradora", "resumen"];
const Q_LABEL: Record<QStep, string> = { datos: tt("Tus datos"), cobertura: tt("Cobertura"), aseguradora: tt("Aseguradora"), resumen: tt("Resumen") };
const DAY_MS = 86_400_000;

/** The cheapest premium any insurer offers for a coverage. */
const fromPremium = (o: PolicyOption) => INSURERS.map((i) => insurerOption(o, i).premium).reduce((m, p) => (p < m ? p : m));

function QuoteModal({ kind, level, nav, onClose }: { kind: InsuranceKind; level: number; nav: Nav; onClose: () => void }) {
  const year = new Date().getFullYear();
  const moto = kind === "moto";
  const vehicle = kind === "auto" || kind === "moto";
  const [vType, setVType] = useState<VehicleType>(moto ? "moto" : "auto");
  const [brand, setBrand] = useState(moto ? "Bera" : "Toyota");
  const [model, setModel] = useState(moto ? "SBR 150" : "Corolla");
  const [vYear, setVYear] = useState(year - 5);
  const [value, setValue] = useState(moto ? 1_800 : 14_000);
  const [use, setUse] = useState<"particular" | "trabajo">("particular");
  const [age, setAge] = useState(32);
  const [deps, setDeps] = useState(1);
  const [risk, setRisk] = useState<"oficina" | "campo">("oficina");
  const [members, setMembers] = useState(4);
  const [homeType, setHomeType] = useState<"casa" | "apartamento">("apartamento");
  const [building, setBuilding] = useState(45_000);
  const [contents, setContents] = useState(8_000);
  const [step, setStep] = useState(0);
  const at = Q_STEPS[step]!;
  const { profile, config } = useFundora();

  const { options, insured } = useMemo((): { options: PolicyOption[]; insured: string } => {
    switch (kind) {
      case "auto":
      case "moto":
        return { options: quoteVehicle({ type: vType, brand, model, year: vYear, value, use }, year), insured: `${brand === tt("Otra") ? "" : `${brand} `}${model} ${vYear}`.trim() };
      case "salud":
        return { options: quoteHealth({ age, dependents: deps }), insured: deps > 0 ? tt("Titular de {0} años + {1} {2}", age, deps, deps === 1 ? tt("familiar") : tt("familiares")) : tt("Titular de {0} años", age) };
      case "vida":
        return { options: quoteLife(age), insured: tt("Asegurado de {0} años", age) };
      case "accidentes":
        return { options: quoteAccidents(age, risk), insured: tt("Asegurado de {0} años · trabajo de {1}", age, risk) };
      case "funerario":
        return { options: quoteFuneral(members), insured: tt("Grupo familiar de {0}", members) };
      case "hogar":
        return { options: quoteHome({ type: homeType, building, contents }), insured: `${homeType === "casa" ? tt("Casa") : tt("Apartamento")} · ${usd(usdUnits(building + contents), 0)}` };
    }
  }, [kind, vType, brand, model, vYear, value, use, year, age, deps, risk, members, homeType, building, contents]);

  // Coverage first, then the insurer: each step narrows the one before.
  const open = options.filter((o) => o.available);
  const [tier, setTier] = useState<string | undefined>();
  const base = open.find((o) => o.tier === tier) ?? open.find((o) => o.recommended) ?? open[0];
  const offers = base ? INSURERS.map((i) => ({ insurer: i, option: insurerOption(base, i) })) : [];
  const cheapest = offers.length ? offers.reduce((m, o) => (o.option.premium < m.option.premium ? o : m)) : undefined;
  const fastest = Math.min(...INSURERS.map((i) => i.claimDays));
  const [insurerId, setInsurerId] = useState<string | undefined>();
  const offer = offers.find((o) => o.insurer.id === insurerId) ?? cheapest;
  const chosen = offer?.option;
  const insurer = offer?.insurer ?? INSURERS[0]!;
  const q = chosen ? quote(level, chosen.premium, insurer.feeBps) : null;
  const count = installments(level);
  const used = profile?.profile.usedMain ?? 0n;
  const available = lineLimit("main", level) > used ? lineLimit("main", level) - used : 0n;
  const interval = config?.intervalMs ?? 14 * DAY_MS;
  const minFrom = open.length ? open.map(fromPremium).reduce((m, p) => (p < m ? p : m)) : null;

  const limits = VEHICLE_LIMITS[vType];
  const valueError = vehicle && (value < limits.min || value > limits.max) ? tt("Escribe un valor entre {0} y {1}.", usd(usdUnits(limits.min), 0), usd(usdUnits(limits.max), 0)) : null;
  const modelError = vehicle && model.trim().length < 2 ? tt("Escribe el modelo del vehículo.") : null;
  const canGo = at === "datos" ? !valueError && !modelError && open.length > 0 : Boolean(chosen);

  const finance = () => {
    if (!chosen) return;
    const product: Product = {
      id: `policy:${kind}:${chosen.tier}`,
      name: tt("Póliza {0} · {1}", chosen.name, insured),
      merchantId: insurer.id,
      price: chosen.premium,
      image: pictureFor(kind),
      blurb: tt("{0} de {1}: {2}. Vigencia de 12 meses.", lineOf(kind).name, insurer.name, chosen.coverages.slice(0, 2).join(", ")),
      policy: { kind, tier: chosen.tier, name: chosen.name, insured, premium: chosen.premium, sumInsured: chosen.sumInsured, deductible: chosen.deductible, coverages: chosen.coverages, insurerId: insurer.id },
    };
    onClose();
    nav.buy(product);
  };
  const next = () => (at === "resumen" ? finance() : setStep((n) => n + 1));
  const Icon = INSURANCE_ICON[kind];

  return (
    <Modal title={lineOf(kind).name} onClose={onClose} wide="xl">
      <div className="flex items-center gap-3">
        <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-2xl bg-mint sm:grid">
          <Icon duo size={26} />
        </span>
        <div className="min-w-0 flex-1">
          <FlowSteps steps={Q_STEPS.map((s) => Q_LABEL[s])} at={step} onJump={setStep} />
        </div>
      </div>

      <div key={at} className="rise mt-6">
        {at === "datos" && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
            <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), canGo && next())}>
              <StepHead title={vehicle ? tt("Cuéntanos de tu vehículo") : kind === "hogar" ? tt("Cuéntanos de tu vivienda") : tt("Cuéntanos a quién proteges")} body={tt("Con estos datos calculamos tu precio al instante. No pedimos documentos para cotizar.")} />
              {vehicle && (
                <>
                  {!moto && (
                    <Field label={tt("Tipo de vehículo")}>
                      <Chips value={vType} onChange={setVType} options={[["auto", tt("Carro")], ["pickup", tt("Camioneta")]]} />
                    </Field>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label={tt("Marca")}>
                      <select value={brand} onChange={(e) => setBrand(e.target.value)} className="field h-12 w-full px-3.5 text-[15px]">
                        {(moto ? MOTO_BRANDS : CAR_BRANDS).map((b) => (
                          <option key={b}>{b}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label={tt("Modelo")} error={modelError}>
                      <input value={model} onChange={(e) => setModel(e.target.value.slice(0, 24))} className="field h-12 w-full px-3.5 text-[15px]" />
                    </Field>
                    <Field label={tt("Año")}>
                      <select value={vYear} onChange={(e) => setVYear(Number(e.target.value))} className="field h-12 w-full px-3.5 text-[15px]">
                        {Array.from({ length: 31 }, (_, i) => year + 1 - i).map((y) => (
                          <option key={y}>{y}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label={tt("Valor de mercado (USD)")} error={valueError} hint={tt("Entre {0} y {1}", usd(usdUnits(limits.min), 0), usd(usdUnits(limits.max), 0))}>
                      <input inputMode="numeric" value={value.toLocaleString("en-US")} onChange={(e) => setValue(num(e.target.value))} className="field tabular h-12 w-full px-3.5 text-[15px]" />
                    </Field>
                  </div>
                  <Field label={tt("Uso")}>
                    <Chips value={use} onChange={setUse} options={[["particular", tt("Particular")], ["trabajo", tt("Trabajo / taxi")]]} />
                  </Field>
                </>
              )}
              {(kind === "salud" || kind === "vida" || kind === "accidentes") && (
                <Field label={tt("Edad del titular")}>
                  <Stepper value={age} min={18} max={80} onChange={setAge} unit={tt("años")} />
                </Field>
              )}
              {kind === "salud" && (
                <Field label={tt("Familiares incluidos")} hint={tt("Cónyuge e hijos. Se cotizan con 15% de descuento familiar.")}>
                  <Stepper value={deps} min={0} max={6} onChange={setDeps} unit={deps === 1 ? tt("familiar") : tt("familiares")} />
                </Field>
              )}
              {kind === "accidentes" && (
                <Field label={tt("Tipo de trabajo")}>
                  <Chips value={risk} onChange={setRisk} options={[["oficina", tt("Oficina / comercio")], ["campo", tt("Campo / obra")]]} />
                </Field>
              )}
              {kind === "funerario" && (
                <Field label={tt("Personas del grupo familiar")}>
                  <Stepper value={members} min={1} max={8} onChange={setMembers} unit={members === 1 ? tt("persona") : tt("personas")} />
                </Field>
              )}
              {kind === "hogar" && (
                <>
                  <Field label={tt("Tipo de vivienda")}>
                    <Chips value={homeType} onChange={setHomeType} options={[["apartamento", tt("Apartamento")], ["casa", tt("Casa")]]} />
                  </Field>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label={tt("Valor del inmueble (USD)")}>
                      <input inputMode="numeric" value={building.toLocaleString("en-US")} onChange={(e) => setBuilding(num(e.target.value))} className="field tabular h-12 w-full px-3.5 text-[15px]" />
                    </Field>
                    <Field label={tt("Contenidos (USD)")}>
                      <input inputMode="numeric" value={contents.toLocaleString("en-US")} onChange={(e) => setContents(num(e.target.value))} className="field tabular h-12 w-full px-3.5 text-[15px]" />
                    </Field>
                  </div>
                </>
              )}
              <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
            </form>

            {/* The live price, as the person types. */}
            <aside className="card-dark on-dark relative overflow-hidden p-5" aria-live="polite">
              <p className="text-[12px] font-bold uppercase tracking-wider text-neon">{tt("Tu cotización")}</p>
              {minFrom !== null ? (
                <>
                  <p className="mt-2 text-[13px] text-white/70">{tt("Desde")}</p>
                  <p className="tabular font-display text-[34px] font-bold leading-none">
                    {usd(minFrom)}
                    <span className="text-[14px] font-semibold text-white/60"> {tt("/año")}</span>
                  </p>
                  {(() => {
                    const lq = quote(level, minFrom, FEE_BPS);
                    return <p className="tabular mt-2 text-[13.5px] text-white/80">{tt("o {0} hoy + {1} cuotas de {2}", usd(lq.downPayment), lq.installments, usd(lq.installment))}</p>;
                  })()}
                </>
              ) : (
                <p className="mt-2 text-[14px] text-white/80">{tt("Con estos datos no hay coberturas disponibles. Revisa el año o el valor.")}</p>
              )}
              <ul className="relative z-10 mt-4 space-y-1.5 text-[13px] text-white/85">
                {[tt("0% de interés"), tt("Vigente desde el día 1"), tt("{0} aseguradoras para comparar", INSURERS.length)].map((t) => (
                  <li key={t} className="flex items-center gap-2"><Check size={14} weight="bold" className="text-neon" />{t}</li>
                ))}
              </ul>
              <Doodle name="levitate" ink="#ffffff" className="pointer-events-none -mb-6 ml-auto mt-2 h-28 w-40 opacity-95" />
            </aside>
          </div>
        )}

        {at === "cobertura" && (
          <div>
            <StepHead title={tt("Elige cuánto proteger")} body={tt("Precios desde la aseguradora más económica. En el siguiente paso comparas las tres.")} />
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3" role="radiogroup" aria-label={tt("Coberturas")}>
              {options.map((o) => {
                const on = base?.tier === o.tier;
                const from = fromPremium(o);
                const fq = quote(level, from, FEE_BPS);
                return (
                  <button
                    key={o.tier}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={!o.available}
                    onClick={() => (setTier(o.tier), setInsurerId(undefined))}
                    className={`relative flex flex-col rounded-[1.25rem] border-[1.5px] p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-55 ${on ? "border-ink bg-white shadow-[0_14px_30px_-20px_rgba(14,19,17,0.5)] ring-1 ring-ink" : "border-mist bg-white hover:border-ink/40"}`}
                  >
                    {o.recommended && o.available && (
                      <span className="absolute -top-3 left-5 rounded-full bg-ink px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-neon">{tt("Recomendado")}</span>
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-[18px] font-bold leading-tight">{o.name}</p>
                      <Radio on={on} />
                    </div>
                    <p className="mt-3 text-[12px] text-slate">{tt("Desde")}</p>
                    <p className="tabular font-display text-[28px] font-bold leading-none">
                      {usd(from)}
                      <span className="text-[13px] font-semibold text-slate"> {tt("/año")}</span>
                    </p>
                    {o.available ? (
                      <p className="tabular mt-2 rounded-xl bg-mint px-3 py-2 text-[13px] text-moss">
                        <b>{usd(fq.downPayment)}</b> {tt("hoy + {0} cuotas de", fq.installments)} <b>{usd(fq.installment)}</b>
                      </p>
                    ) : (
                      <p className="mt-2 text-[13px] font-semibold text-[#a4300f]">{o.reason}</p>
                    )}
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-[12.5px]">
                      <div className="rounded-xl bg-fog px-3 py-2">
                        <dt className="text-slate">{tt("Suma asegurada")}</dt>
                        <dd className="tabular font-bold">{usd(o.sumInsured, 0)}</dd>
                      </div>
                      <div className="rounded-xl bg-fog px-3 py-2">
                        <dt className="text-slate">{tt("Deducible")}</dt>
                        <dd className="tabular font-bold">{o.deductible === 0n ? tt("Sin deducible") : usd(o.deductible, 0)}</dd>
                      </div>
                    </dl>
                    <ul className="mt-3 space-y-1.5 border-t border-mist pt-3">
                      {o.coverages.map((c) => (
                        <li key={c} className="flex items-start gap-2 text-[13px] leading-snug">
                          <Check size={14} weight="bold" className="mt-0.5 shrink-0 text-deal" /> {c}
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {at === "aseguradora" && base && (
          <div>
            <StepHead title={tt("Compara aseguradoras")} body={tt("Misma cobertura ({0}), distinto precio, deducible y rapidez para pagar siniestros.", base.name)} />
            <div className="mt-4 space-y-3" role="radiogroup" aria-label={tt("Aseguradora")}>
              {offers.map(({ insurer: i, option }) => {
                const on = i.id === insurer.id;
                const oq = quote(level, option.premium, i.feeBps);
                return (
                  <button
                    key={i.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setInsurerId(i.id)}
                    className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-[1.25rem] border-[1.5px] p-4 text-left transition sm:p-5 ${on ? "border-ink bg-white ring-1 ring-ink" : "border-mist bg-white hover:border-ink/40"}`}
                  >
                    <MerchantLogo id={i.id} size="md" />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-1.5 text-[15.5px] font-bold leading-tight">
                        {i.name}
                        {cheapest?.insurer.id === i.id && <span className="whitespace-nowrap rounded-full bg-mint px-2 py-0.5 text-[11px] font-bold text-deal">{tt("Mejor precio")}</span>}
                        {i.claimDays === fastest && <span className="whitespace-nowrap rounded-full bg-lav-soft px-2 py-0.5 text-[11px] font-bold text-lav-ink">{tt("Más rápida")}</span>}
                      </p>
                      <p className="mt-1 text-[13px] text-slate">{tt("★ {0} · siniestros en {1} días", i.rating.toFixed(1), i.claimDays)} · {option.deductible === 0n ? tt("sin deducible") : tt("deducible {0}", usd(option.deductible, 0))}</p>
                      <p className="mt-0.5 hidden text-[12.5px] text-slate sm:block">{i.network}</p>
                    </div>
                    <div className="text-right">
                      <p className="tabular font-display text-[20px] font-bold leading-none">{usd(option.premium)}</p>
                      <p className="tabular mt-1 text-[12px] text-slate">{tt("{0} hoy", usd(oq.downPayment))}</p>
                    </div>
                    <div className="col-span-3 flex flex-wrap gap-1.5 sm:col-span-2 sm:col-start-2">
                      {i.perks.map((p) => (
                        <span key={p} className="rounded-full bg-fog px-2.5 py-1 text-[12px] font-semibold text-ink/80">{p}</span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {at === "resumen" && chosen && q && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_320px]">
            <div className="rounded-[1.25rem] border border-mist">
              <div className="flex items-center gap-4 border-b border-dashed border-mist p-5">
                <MerchantLogo id={insurer.id} size="md" />
                <div className="min-w-0">
                  <p className="text-[12px] font-bold uppercase tracking-wider text-slate">{tt("Tu póliza")}</p>
                  <p className="font-display text-[19px] font-bold leading-tight">{lineOf(kind).name} · {chosen.name}</p>
                  <p className="truncate text-[14px] text-slate">{insured} · {insurer.name}</p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-px bg-mist sm:grid-cols-4">
                {[
                  [tt("Suma asegurada"), usd(chosen.sumInsured, 0)],
                  [tt("Deducible"), chosen.deductible === 0n ? tt("Sin deducible") : usd(chosen.deductible, 0)],
                  [tt("Prima anual"), usd(chosen.premium)],
                  [tt("Vigencia"), tt("Hasta {0}", date(Date.now() + 365 * DAY_MS))],
                ].map(([k, v]) => (
                  <div key={k} className="bg-white px-4 py-3">
                    <dt className="text-[12px] text-slate">{k}</dt>
                    <dd className="tabular text-[14px] font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="p-5">
                <p className="text-[13px] font-bold">{tt("Coberturas incluidas")}</p>
                <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {chosen.coverages.map((c) => (
                    <li key={c} className="flex items-start gap-2 text-[13.5px]">
                      <Check size={15} weight="bold" className="mt-0.5 shrink-0 text-deal" /> {c}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-[1.25rem] bg-fog p-5">
                <p className="text-[13px] font-bold">{tt("Cómo la pagas")}</p>
                <p className="tabular mt-2 font-display text-[28px] font-bold leading-none">{usd(q.downPayment)} <span className="text-[14px] font-semibold text-slate">{tt("hoy")}</span></p>
                <p className="tabular mt-1.5 text-[13.5px] text-slate">
                  {tt("Luego {0} cuotas de {1} cada {2} días. La primera, el {3}.", q.installments, usd(q.installment), Math.round(interval / DAY_MS), date(Date.now() + interval))}
                </p>
                <p className="mt-3 flex items-center gap-1.5 text-[13px] font-bold text-deal"><Check size={15} weight="bold" />{" "}{tt("0% de interés · total {0}", usd(chosen.premium))}</p>
              </div>
              {q.principal > available && (
                <p className="flex gap-2 rounded-2xl bg-[#fff3d6] p-3.5 text-[13px] font-semibold text-[#7a4a00]" role="alert">
                  <Info size={16} className="mt-0.5 shrink-0" />
                  {chosen.premium - available <= chosen.premium - BigInt(count) * UNIT
                    ? tt("Para tu línea disponible ({0}) la inicial sería {1}.", usd(available, 0), usd(chosen.premium - available))
                    : tt("Supera tu línea disponible: paga cuotas para liberarla o sube de nivel.")}
                </p>
              )}
              <p className="flex gap-2 rounded-2xl bg-sky-soft p-3.5 text-[13px] leading-relaxed text-sky-ink">
                <ShieldCheck size={16} className="mt-0.5 shrink-0" />
                {tt("Quedas protegido en cuanto pagas la inicial. Si una cuota se atrasa más de 3 días, la póliza se suspende hasta que pagues.")}
              </p>
            </div>
          </div>
        )}
      </div>

      <StickyFooter>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="min-w-0 flex-1">
            {at === "datos" ? (
              minFrom !== null && <p className="tabular truncate text-[14px]"><span className="text-slate">{tt("Desde")}</span> <b>{usd(minFrom)}</b> <span className="text-slate">{tt("/año")}</span></p>
            ) : chosen && q ? (
              <>
                <p className="truncate text-[12.5px] text-slate">{chosen.name}{at !== "cobertura" ? ` · ${insurer.name}` : ""}</p>
                <p className="tabular truncate text-[14.5px]"><b>{usd(q.downPayment)}</b> {tt("hoy + {0} cuotas de {1}", q.installments, usd(q.installment))}</p>
              </>
            ) : null}
          </div>
          <div className="flex gap-2 [&>*:last-child]:flex-1 sm:[&>*:last-child]:flex-none">
          {step > 0 && (
            <button type="button" onClick={() => setStep((n) => n - 1)} className="btn-ghost h-12 shrink-0 px-4 text-[14.5px] sm:px-5">{tt("Atrás")}</button>
          )}
          <button type="button" disabled={!canGo} onClick={next} className="btn-neon inline-flex h-12 shrink-0 items-center justify-center gap-2 px-5 text-[14.5px] disabled:opacity-45 sm:px-6">
            {at === "resumen" ? tt("Continuar al pago") : at === "datos" ? tt("Ver coberturas") : at === "cobertura" ? tt("Comparar aseguradoras") : tt("Ver resumen")}
            <ArrowRight size={17} weight="bold" />
          </button>
          </div>
        </div>
      </StickyFooter>
    </Modal>
  );
}

function StepHead({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h3 className="font-display text-[21px] font-bold leading-tight tracking-tight">{title}</h3>
      <p className="mt-1 text-[14px] text-slate">{body}</p>
    </div>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-ink bg-ink" : "border-mist"}`}>
      {on && <span className="h-2 w-2 rounded-full bg-neon" />}
    </span>
  );
}
