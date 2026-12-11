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
import { Modal, PageHeader, Panel, Progress, SectionTitle, TxButton } from "../components/ui";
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

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13.5px] font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-slate">{hint}</span>}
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

function QuoteModal({ kind, level, nav, onClose }: { kind: InsuranceKind; level: number; nav: Nav; onClose: () => void }) {
  const year = new Date().getFullYear();
  const moto = kind === "moto";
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

  const [insurerId, setInsurerId] = useState(INSURERS[0]!.id);
  const insurer = insurerById(insurerId);
  const priced = useMemo(() => options.map((o) => insurerOption(o, insurer)), [options, insurer]);
  const firstPick = priced.find((o) => o.available && o.recommended) ?? priced.find((o) => o.available);
  const [tier, setTier] = useState<string | undefined>(firstPick?.tier);
  const chosen = priced.find((o) => o.tier === tier && o.available) ?? firstPick;
  const baseChosen = options.find((o) => o.tier === chosen?.tier);
  const offers = baseChosen ? INSURERS.map((i) => ({ insurer: i, option: insurerOption(baseChosen, i) })) : [];
  const cheapest = offers.reduce<bigint | null>((m, o) => (m === null || o.option.premium < m ? o.option.premium : m), null);
  const fastest = Math.min(...INSURERS.map((i) => i.claimDays));
  const count = installments(level);
  const { profile } = useFundora();
  const used = profile?.profile.usedMain ?? 0n;
  const available = lineLimit("main", level) > used ? lineLimit("main", level) - used : 0n;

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

  const limits = VEHICLE_LIMITS[vType];
  return (
    <Modal title={`Cotiza: ${lineOf(kind).name}`} onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_1.15fr]">
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          {(kind === "auto" || kind === "moto") && (
            <>
              {!moto && (
                <Field label={tt("Tipo de vehículo")}>
                  <Chips value={vType} onChange={setVType} options={[["auto", tt("Carro")], ["pickup", tt("Camioneta")]]} />
                </Field>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label={tt("Marca")}>
                  <select value={brand} onChange={(e) => setBrand(e.target.value)} className="field h-12 w-full px-3.5 text-[15px]">
                    {(moto ? MOTO_BRANDS : CAR_BRANDS).map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                </Field>
                <Field label={tt("Modelo")}>
                  <input value={model} onChange={(e) => setModel(e.target.value.slice(0, 24))} className="field h-12 w-full px-3.5 text-[15px]" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={tt("Año")}>
                  <select value={vYear} onChange={(e) => setVYear(Number(e.target.value))} className="field h-12 w-full px-3.5 text-[15px]">
                    {Array.from({ length: 31 }, (_, i) => year + 1 - i).map((y) => (
                      <option key={y}>{y}</option>
                    ))}
                  </select>
                </Field>
                <Field label={tt("Valor de mercado (USD)")} hint={tt("Entre {0} y {1}", usd(usdUnits(limits.min), 0), usd(usdUnits(limits.max), 0))}>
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
              <div className="grid grid-cols-2 gap-3">
                <Field label={tt("Valor del inmueble (USD)")}>
                  <input inputMode="numeric" value={building.toLocaleString("en-US")} onChange={(e) => setBuilding(num(e.target.value))} className="field tabular h-12 w-full px-3.5 text-[15px]" />
                </Field>
                <Field label={tt("Contenidos (USD)")}>
                  <input inputMode="numeric" value={contents.toLocaleString("en-US")} onChange={(e) => setContents(num(e.target.value))} className="field tabular h-12 w-full px-3.5 text-[15px]" />
                </Field>
              </div>
            </>
          )}
          <div className="rounded-2xl bg-sky-soft p-4 text-[13.5px] leading-relaxed text-sky-ink">{tt("Con tu nivel {0} · {1} pagas", level, levelInfo(level).name)}{" "}<b>{Number(levelInfo(level).downPaymentBps) / 100}{tt("% de inicial y {0} cuotas", count)}</b>{" "}{tt("cada 14 días, sin intereses. Pagando a tiempo subes de nivel: menos inicial y más cuotas.")}</div>
        </form>

        <div>
          {offers.length > 0 && (
            <div className="mb-5">
              <p className="mb-2.5 text-[13.5px] font-semibold">{tt("Compara aseguradoras ·")}{" "}{chosen?.name}</p>
              <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label={tt("Aseguradora")}>
                {offers.map(({ insurer: i, option }) => {
                  const on = i.id === insurer.id;
                  const badges = (
                    <>
                      {option.premium === cheapest && <span className="whitespace-nowrap rounded-full bg-mint px-2 py-0.5 text-[10.5px] font-bold text-deal">{tt("Mejor precio")}</span>}
                      {i.claimDays === fastest && <span className="whitespace-nowrap rounded-full bg-lav-soft px-2 py-0.5 text-[10.5px] font-bold text-lav-ink">{tt("Más rápida")}</span>}
                    </>
                  );
                  return (
                    <button
                      key={i.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setInsurerId(i.id)}
                      className={`flex items-center gap-3 rounded-2xl border-[1.5px] p-3 text-left transition ${on ? "border-ink bg-white ring-1 ring-ink" : "border-mist bg-white hover:border-ink/40"}`}
                    >
                      <MerchantLogo id={i.id} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-bold leading-tight">
                          {i.name} {badges}
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-slate">{tt("★ {0} · siniestros en {1} días", i.rating.toFixed(1), i.claimDays)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="tabular font-display text-[17px] font-bold leading-none">{usd(option.premium)}</p>
                        <p className="mt-0.5 text-[11.5px] text-slate">{option.deductible === 0n ? tt("sin deducible") : tt("deducible {0}", usd(option.deductible, 0))}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[12px] text-slate">
                {insurer.network} · {insurer.perks.join(" · ")}
              </p>
            </div>
          )}
          <p className="mb-2.5 text-[13.5px] font-semibold">{tt("Elige tu cobertura")}</p>
          <div className="space-y-3" role="radiogroup" aria-label={tt("Coberturas")}>
            {priced.map((o) => {
              const q = quote(level, o.premium, insurer.feeBps);
              const selected = chosen?.tier === o.tier;
              return (
                <button
                  key={o.tier}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!o.available}
                  onClick={() => setTier(o.tier)}
                  className={`w-full rounded-2xl border-[1.5px] p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-55 ${selected ? "border-ink bg-white ring-1 ring-ink" : "border-mist bg-white hover:border-ink/40"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${selected ? "border-ink bg-ink" : "border-mist"}`}>
                        {selected && <span className="h-2 w-2 rounded-full bg-neon" />}
                      </span>
                      <div>
                        <p className="flex flex-wrap items-center gap-2 font-display text-[16px] font-bold">
                          {o.name}
                          {o.recommended && o.available && <span className="rounded-full bg-lav-soft px-2 py-0.5 text-[11px] font-bold text-lav-ink">{tt("Recomendado")}</span>}
                        </p>
                        <p className="text-[12.5px] text-slate">{tt("Suma {0} ·", usd(o.sumInsured, 0))}{" "}{o.deductible === 0n ? tt("sin deducible") : tt("deducible {0}", usd(o.deductible, 0))}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular font-display text-[18px] font-bold leading-none">{usd(o.premium)}</p>
                      <p className="text-[11.5px] text-slate">{tt("al año")}</p>
                    </div>
                  </div>
                  {o.available ? (
                    <>
                      <p className="tabular mt-2.5 rounded-xl bg-fog px-3 py-2 text-[13px]">
                        <b>{usd(q.downPayment)}</b>{" "}{tt("hoy + {0} cuotas de", q.installments)}{" "}<b>{usd(q.installment)}</b>
                      </p>
                      {q.principal > available && (
                        <p className="mt-1.5 text-[12.5px] font-semibold text-[#8a5a00]">
                          {o.premium - available <= o.premium - BigInt(count) * UNIT
                            ? tt("Para tu línea disponible ({0}) la inicial sería {1}.", usd(available, 0), usd(o.premium - available))
                            : tt("Supera tu línea disponible: paga cuotas para liberarla o sube de nivel.")}
                        </p>
                      )}
                      {selected && (
                        <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {o.coverages.map((c) => (
                            <li key={c} className="flex items-start gap-1.5 text-[13px]">
                              <Check size={14} weight="bold" className="mt-0.5 text-deal" /> {c}
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  ) : (
                    <p className="mt-2 text-[13px] font-semibold text-[#a4300f]">{o.reason}</p>
                  )}
                </button>
              );
            })}
          </div>
          <button disabled={!chosen} onClick={finance} className="btn-neon mt-4 flex h-[52px] w-full items-center justify-center gap-2 text-[15.5px] disabled:opacity-50">
            {chosen ? (
              <>{tt("Financiar {0} · {1}", chosen.name, usd(chosen.premium))}{" "}<ArrowRight size={18} weight="bold" />
              </>
            ) : (
              tt("No hay coberturas disponibles")
            )}
          </button>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[12.5px] text-slate">
            <IconShield size={15} />{" "}{tt("Emitida por {0} · vigencia de 12 meses", insurer.name)}</p>
        </div>
      </div>
    </Modal>
  );
}

