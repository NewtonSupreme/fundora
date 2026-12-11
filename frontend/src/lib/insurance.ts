import { type Plan, planStatus, UNIT } from "fundora-off-chain";
import { tt } from "../i18n";

// Fundora Seguros: insurance policies whose annual premium is financed with a
// regular Fundora plan. The insurer is an approved merchant (main line): at the
// sale it receives the whole premium minus its discount rate, the pool carries
// the rest, and the buyer pays the usual 0%-interest installments. The policy
// is in force from day one; its status follows the plan's (paid on time: in
// force; inside the grace period: in force, with a reminder; late: suspended
// until the installment is paid; written off: cancelled).
//
// Rates below are a demo tariff for illustration, not an insurer's filed
// tariff. The structure (what drives a premium, what each tier covers, who is
// eligible) is what a real integration would take from the insurer's API.

export const INSURER_ID = "escudoseguros";
export const INSURER_NAME = "Escudo Seguros";

/**
 * The demo insurers, each a registered merchant. They are fictional: what
 * differs between them (price, deductible, claim speed, network) is what a
 * buyer compares between real insurers. Each quotes from the same tariff,
 * scaled by its own factors.
 */
export type Insurer = {
  id: string;
  name: string;
  /** Prefix of its policy numbers. */
  code: string;
  priceFactor: number;
  deductibleFactor: number;
  /** Days to pay an approved claim. */
  claimDays: number;
  /** Customer rating out of 5. */
  rating: number;
  network: string;
  perks: string[];
  /** Merchant discount rate it pays Fundora. */
  feeBps: number;
};

export const INSURERS: Insurer[] = [
  {
    id: "escudoseguros",
    name: "Escudo Seguros",
    code: "ESC",
    priceFactor: 1,
    deductibleFactor: 1,
    claimDays: 7,
    rating: 4.6,
    network: tt("180 talleres y 95 clínicas aliadas"),
    perks: [tt("Atención 24/7"), tt("Red nacional de aliados")],
    feeBps: 500,
  },
  {
    id: "ceibaseguros",
    name: "Ceiba Seguros",
    code: "CEI",
    priceFactor: 0.92,
    deductibleFactor: 1.3,
    claimDays: 12,
    rating: 4.3,
    network: tt("120 talleres y 60 clínicas aliadas"),
    perks: [tt("Prima más baja"), tt("Deducible más alto")],
    feeBps: 450,
  },
  {
    id: "brujulaseguros",
    name: "Brújula Seguros",
    code: "BRU",
    priceFactor: 1.09,
    deductibleFactor: 0.7,
    claimDays: 3,
    rating: 4.8,
    network: tt("260 talleres y 140 clínicas aliadas"),
    perks: [tt("Siniestros pagados en 72 h"), tt("Deducible más bajo")],
    feeBps: 550,
  },
];

export const insurerById = (id: string | undefined): Insurer => INSURERS.find((i) => i.id === id) ?? INSURERS[0]!;

/** An option as `insurer` prices it: premium to the cent, deductible to the dollar. */
export function insurerOption(o: PolicyOption, insurer: Insurer): PolicyOption {
  const premium = usdUnits(Math.round((Number(o.premium) / Number(UNIT)) * insurer.priceFactor * 100) / 100);
  const deductible = usdUnits(Math.round((Number(o.deductible) / Number(UNIT)) * insurer.deductibleFactor));
  return { ...o, premium, deductible };
}

export type InsuranceKind = "auto" | "moto" | "salud" | "vida" | "accidentes" | "funerario" | "hogar";
export type InsuranceGroup = "vehiculos" | "personas" | "hogar";

/** A whole-dollar figure to stablecoin base units, rounded to the cent. */
export const usdUnits = (usd: number): bigint => BigInt(Math.round(usd * 100)) * (UNIT / 100n);

export type PolicyOption = {
  /** Tier id, unique within a kind ("rcv", "amplia", ...). */
  tier: string;
  name: string;
  /** Annual premium. */
  premium: bigint;
  /** Main sum insured (what the policy pays at most for its main cover). */
  sumInsured: bigint;
  deductible: bigint;
  coverages: string[];
  available: boolean;
  /** Why the option is not offered, when it is not. */
  reason?: string;
  recommended?: boolean;
};

/** What a policy needs before it is issued: the chosen option and who/what it covers. */
export type PolicyDraft = {
  kind: InsuranceKind;
  tier: string;
  name: string;
  insured: string;
  premium: bigint;
  sumInsured: bigint;
  deductible: bigint;
  coverages: string[];
  /** Issuing insurer (a merchant id); Escudo Seguros when absent. */
  insurerId?: string;
};

export type Policy = PolicyDraft & { number: string; planId: string; issuedAt: number; endsAt: number };

export const INSURANCE_LINES: {
  kind: InsuranceKind;
  group: InsuranceGroup;
  name: string;
  headline: string;
  /** Cheapest annual premium, for "desde". */
  from: number;
}[] = [
  { kind: "auto", group: "vehiculos", name: tt("Carros y camionetas"), headline: tt("RCV, pérdida total o cobertura amplia"), from: 48 },
  { kind: "moto", group: "vehiculos", name: tt("Motos"), headline: tt("RCV y pérdida total para tu moto"), from: 28 },
  { kind: "salud", group: "personas", name: tt("Salud"), headline: tt("Emergencias, hospitalización y consultas"), from: 108 },
  { kind: "vida", group: "personas", name: tt("Vida"), headline: tt("Protege a tu familia si faltas"), from: 11 },
  { kind: "accidentes", group: "personas", name: tt("Accidentes personales"), headline: tt("Muerte, invalidez y gastos médicos por accidente"), from: 30 },
  { kind: "funerario", group: "personas", name: tt("Funerario"), headline: tt("Servicio completo para todo tu grupo familiar"), from: 42 },
  { kind: "hogar", group: "hogar", name: tt("Hogar"), headline: tt("Incendio, robo, agua y responsabilidad civil"), from: 45 },
];

export const lineOf = (kind: InsuranceKind) => INSURANCE_LINES.find((l) => l.kind === kind)!;

// ------------------------------------------------------------------ vehicles

export type VehicleType = "auto" | "pickup" | "moto";
export type VehicleInput = {
  type: VehicleType;
  brand: string;
  model: string;
  year: number;
  /** Market value in dollars. */
  value: number;
  use: "particular" | "trabajo";
};

export const VEHICLE_LIMITS: Record<VehicleType, { min: number; max: number }> = {
  auto: { min: 2_000, max: 80_000 },
  pickup: { min: 3_000, max: 90_000 },
  moto: { min: 500, max: 15_000 },
};

const RCV_BASE: Record<VehicleType, number> = { auto: 48, pickup: 62, moto: 28 };
const AMPLIA_RATE: Record<VehicleType, number> = { auto: 0.036, pickup: 0.039, moto: 0.052 };
const AMPLIA_MAX_AGE: Record<VehicleType, number> = { auto: 12, pickup: 12, moto: 8 };
const TOTAL_MAX_AGE = 20;

export function vehicleAgeFactor(age: number): number {
  if (age <= 3) return 1;
  if (age <= 7) return 1.1;
  if (age <= 12) return 1.22;
  return 1.35;
}

export function quoteVehicle(v: VehicleInput, year = new Date().getFullYear()): PolicyOption[] {
  const age = Math.max(0, year - v.year);
  const use = v.use === "trabajo" ? 1.35 : 1;
  const value = Math.min(Math.max(v.value, VEHICLE_LIMITS[v.type].min), VEHICLE_LIMITS[v.type].max);
  const moto = v.type === "moto";
  const rcv = RCV_BASE[v.type] * use;
  const things = moto ? 1_500 : 3_000;
  const people = moto ? 3_000 : 6_000;
  const rcvCover = [tt("Daños a terceros (cosas) hasta ${0}", things.toLocaleString("en-US")), tt("Daños a terceros (personas) hasta ${0}", people.toLocaleString("en-US")), tt("Asistencia legal y defensa penal"), tt("Grúa 24 h dentro de la ciudad")];

  const totalAvailable = age <= TOTAL_MAX_AGE;
  const ampliaAvailable = age <= AMPLIA_MAX_AGE[v.type];
  const total = rcv + value * 0.014 * vehicleAgeFactor(age) * use;
  const amplia = rcv + value * AMPLIA_RATE[v.type] * vehicleAgeFactor(age) * use;

  return [
    {
      tier: "rcv",
      name: "RCV",
      premium: usdUnits(rcv),
      sumInsured: usdUnits(people),
      deductible: 0n,
      coverages: rcvCover,
      available: true,
    },
    {
      tier: "perdida-total",
      name: tt("Pérdida total + RCV"),
      premium: usdUnits(total),
      sumInsured: usdUnits(value),
      deductible: usdUnits(Math.max(moto ? 100 : 200, value * 0.1)),
      coverages: [tt("Todo lo del RCV"), tt("Robo o hurto total del vehículo"), tt("Daños mayores al 75% de su valor"), tt("Indemnización por el valor asegurado")],
      available: totalAvailable,
      reason: totalAvailable ? undefined : tt("Solo para vehículos de hasta {0} años.", TOTAL_MAX_AGE),
      recommended: totalAvailable && !ampliaAvailable,
    },
    {
      tier: "amplia",
      name: tt("Cobertura amplia"),
      premium: usdUnits(amplia),
      sumInsured: usdUnits(value),
      deductible: usdUnits(Math.max(moto ? 100 : 150, value * 0.02)),
      coverages: [tt("Todo lo de pérdida total"), tt("Choques y daños parciales"), tt("Robo de partes y accesorios"), tt("Fenómenos naturales y motín"), tt("Vehículo sustituto 7 días")],
      available: ampliaAvailable,
      reason: ampliaAvailable ? undefined : tt("Solo para vehículos de hasta {0} años.", AMPLIA_MAX_AGE[v.type]),
      recommended: ampliaAvailable,
    },
  ];
}

// ------------------------------------------------------------------- people

export type HealthInput = { age: number; dependents: number };
export const HEALTH_MAX_AGE = 75;

/** Monthly premium per person for the base tier, by age band. */
export function healthMonthly(age: number): number {
  if (age < 18) return 9;
  if (age <= 35) return 14;
  if (age <= 50) return 22;
  if (age <= 65) return 38;
  return 64;
}

const HEALTH_TIERS = [
  { tier: "esencial", name: tt("Esencial"), factor: 1, sum: 5_000, deductible: 100, coverages: [tt("Emergencias 24 h"), tt("Hospitalización y cirugía"), tt("Consultas con especialistas"), tt("Laboratorio e imagenología básica")] },
  { tier: "plus", name: "Plus", factor: 1.65, sum: 15_000, deductible: 50, coverages: [tt("Todo lo de Esencial"), tt("Maternidad"), tt("Odontología preventiva"), tt("Telemedicina ilimitada")] },
  { tier: "premium", name: "Premium", factor: 2.6, sum: 40_000, deductible: 0, coverages: [tt("Todo lo de Plus"), tt("Enfermedades graves"), tt("Medicamentos ambulatorios al 50%"), tt("Emergencias en el exterior")] },
];

export function quoteHealth({ age, dependents }: HealthInput): PolicyOption[] {
  const ok = age >= 18 && age <= HEALTH_MAX_AGE;
  const deps = Math.max(0, Math.min(6, Math.floor(dependents)));
  // Dependents are priced at the 18–35 band with a 15% family discount.
  const monthly = healthMonthly(age) + deps * healthMonthly(30) * 0.85;
  return HEALTH_TIERS.map((t, i) => ({
    tier: t.tier,
    name: t.name,
    premium: usdUnits(monthly * t.factor * 12),
    sumInsured: usdUnits(t.sum),
    deductible: usdUnits(t.deductible),
    coverages: t.coverages,
    available: ok,
    reason: ok ? undefined : tt("El titular debe tener entre 18 y {0} años.", HEALTH_MAX_AGE),
    recommended: ok && i === 1,
  }));
}

export const LIFE_MAX_AGE = 70;
/** Annual rate per $1,000 insured, by age band. */
export function lifeRate(age: number): number {
  if (age < 30) return 1.1;
  if (age < 45) return 1.6;
  if (age < 60) return 3.2;
  return 6.5;
}

export function quoteLife(age: number): PolicyOption[] {
  const ok = age >= 18 && age <= LIFE_MAX_AGE;
  return [10_000, 25_000, 50_000].map((sum, i) => ({
    tier: `vida-${sum / 1000}k`,
    name: tt("Vida ${0}k", (sum / 1000).toFixed(0)),
    premium: usdUnits((sum / 1000) * lifeRate(age)),
    sumInsured: usdUnits(sum),
    deductible: 0n,
    coverages: [tt("Fallecimiento por cualquier causa"), tt("Invalidez total y permanente"), tt("Anticipo del 30% por enfermedad terminal"), ...(sum >= 25_000 ? [tt("Doble indemnización por accidente")] : [])],
    available: ok,
    reason: ok ? undefined : tt("El asegurado debe tener entre 18 y {0} años.", LIFE_MAX_AGE),
    recommended: ok && i === 1,
  }));
}

export function quoteAccidents(age: number, risk: "oficina" | "campo"): PolicyOption[] {
  const ok = age >= 18 && age <= 70;
  const k = risk === "campo" ? 1.4 : 1;
  return [
    [5_000, 30],
    [10_000, 48],
    [20_000, 84],
  ].map(([sum, premium], i) => ({
    tier: `ap-${sum! / 1000}k`,
    name: tt("Accidentes ${0}k", sum! / 1000),
    premium: usdUnits(premium! * k),
    sumInsured: usdUnits(sum!),
    deductible: 0n,
    coverages: [tt("Muerte accidental"), tt("Invalidez parcial o total por accidente"), tt("Gastos médicos por accidente hasta ${0}k", ((sum! * 0.2) / 1000).toFixed(0)), tt("Cobertura 24 h, en el trabajo y fuera de él")],
    available: ok,
    reason: ok ? undefined : tt("El asegurado debe tener entre 18 y 70 años."),
    recommended: ok && i === 1,
  }));
}

export function quoteFuneral(members: number): PolicyOption[] {
  const n = Math.max(1, Math.min(8, Math.floor(members)));
  return [
    { tier: "funerario-basico", name: tt("Básico"), monthly: 3.5, coverages: [tt("Servicio funerario completo"), tt("Capilla velatoria 24 h"), tt("Traslado dentro del estado")] },
    { tier: "funerario-plus", name: "Plus", monthly: 5, coverages: [tt("Todo lo de Básico"), tt("Traslado nacional"), tt("Parcela o cremación"), tt("Asistencia psicológica")] },
  ].map((t, i) => ({
    tier: t.tier,
    name: tt("Funerario {0}", t.name),
    premium: usdUnits(t.monthly * n * 12),
    sumInsured: usdUnits(t.monthly === 5 ? 3_000 : 1_800),
    deductible: 0n,
    coverages: t.coverages,
    available: true,
    recommended: i === 1,
  }));
}

// --------------------------------------------------------------------- home

export type HomeInput = { type: "casa" | "apartamento"; building: number; contents: number };

export function quoteHome({ type, building, contents }: HomeInput): PolicyOption[] {
  const b = Math.max(0, building), c = Math.max(0, contents);
  const ok = b + c >= 5_000 && b <= 500_000;
  const base = b * (type === "casa" ? 0.0022 : 0.0016);
  return [
    { tier: "hogar-basico", name: tt("Hogar Básico"), premium: Math.max(45, base + c * 0.0035), coverages: [tt("Incendio y explosión"), tt("Daños por agua"), tt("Responsabilidad civil familiar $5k")] },
    { tier: "hogar-total", name: tt("Hogar Total"), premium: Math.max(65, base * 1.35 + c * 0.0055), coverages: [tt("Todo lo de Básico"), tt("Robo de contenidos"), tt("Terremoto e inundación"), tt("Cerrajería, plomería y electricidad 24 h")] },
  ].map((t, i) => ({
    tier: t.tier,
    name: t.name,
    premium: usdUnits(t.premium),
    sumInsured: usdUnits(b + c),
    deductible: usdUnits(Math.max(100, b * 0.01)),
    coverages: t.coverages,
    available: ok,
    reason: ok ? undefined : tt("La suma asegurada debe estar entre $5.000 y $500.000."),
    recommended: ok && i === 1,
  }));
}

// ----------------------------------------------------------------- policies

/** A policy number: insurer prefix, line, issue month and a serial. */
export function policyNumber(kind: InsuranceKind, at: number, serial = Math.floor(Math.random() * 90_000) + 10_000, code = "ESC"): string {
  const d = new Date(at);
  const ym = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `${code}-${kind.slice(0, 3).toUpperCase()}-${ym}-${serial}`;
}

export const POLICY_MONTHS = 12;
const addMonths = (at: number, months: number) => {
  const d = new Date(at);
  d.setMonth(d.getMonth() + months);
  return d.getTime();
};

export function issuePolicy(draft: PolicyDraft, planId: string, at = Date.now()): Policy {
  return { ...draft, number: policyNumber(draft.kind, at, undefined, insurerById(draft.insurerId).code), planId, issuedAt: at, endsAt: addMonths(at, POLICY_MONTHS) };
}

export type PolicyState = "vigente" | "pagada" | "gracia" | "suspendida" | "anulada" | "vencida";

export const POLICY_STATE: Record<PolicyState, { label: string; tone: "ok" | "warn" | "bad" | "muted"; detail: string }> = {
  vigente: { label: tt("Vigente"), tone: "ok", detail: tt("Cuotas al día: estás protegido.") },
  pagada: { label: tt("Vigente · pagada"), tone: "ok", detail: tt("Prima pagada por completo.") },
  gracia: { label: tt("Vigente · paga pronto"), tone: "warn", detail: tt("Tu cuota venció: estás en los días de gracia.") },
  suspendida: { label: tt("Suspendida"), tone: "bad", detail: tt("Cuota en mora: la cobertura se reactiva al pagarla.") },
  anulada: { label: tt("Anulada"), tone: "bad", detail: tt("El plan pasó a pérdida por mora.") },
  vencida: { label: tt("Vencida"), tone: "muted", detail: tt("Terminó su año de vigencia. Renuévala.") },
};

/**
 * Where a policy stands. `plan` is its open plan, or undefined once the plan
 * is closed (fully paid). `writtenOff` marks a plan that was written off.
 */
export function policyState(policy: Policy, plan: Plan | undefined, now: number, writtenOff = false): PolicyState {
  if (now > policy.endsAt) return "vencida";
  if (writtenOff) return "anulada";
  if (!plan) return "pagada";
  switch (planStatus(plan, now)) {
    case "current":
    case "closed":
      return "vigente";
    case "grace":
      return "gracia";
    case "late":
      return "suspendida";
    case "default":
      return "anulada";
  }
}

// ------------------------------------------------------------- persistence

const json = {
  stringify: (v: unknown) => JSON.stringify(v, (_, x) => (typeof x === "bigint" ? { $big: x.toString() } : x)),
  parse: <T>(s: string): T => JSON.parse(s, (_, x) => (x && typeof x === "object" && "$big" in x ? BigInt(x.$big as string) : x)) as T,
};
const KEY = (owner: string) => `fundora.policies.${owner}`;

export function loadPolicies(owner: string | null): Policy[] {
  if (!owner) return [];
  try {
    return json.parse<Policy[]>(localStorage.getItem(KEY(owner)) ?? "[]");
  } catch {
    return [];
  }
}

export function savePolicy(owner: string, policy: Policy) {
  const list = [policy, ...loadPolicies(owner).filter((p) => p.number !== policy.number)];
  localStorage.setItem(KEY(owner), json.stringify(list));
  if (typeof window !== "undefined") window.dispatchEvent(new Event("fundora:policies"));
}

export function clearPolicies(owner: string) {
  localStorage.removeItem(KEY(owner));
}

/** The policy a plan pays for, if any. */
export const policyForPlan = (owner: string | null, planId: string) => loadPolicies(owner).find((p) => p.planId === planId);
