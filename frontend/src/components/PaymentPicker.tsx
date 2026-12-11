import { type MethodId, METHODS, money, payQuote, type PayQuote } from "../lib/payments";
import { useRates } from "../lib/rates";
import { ArrowRight, Check, FileText } from "./icons";
import { PayMark } from "./PayMarks";
import { tt } from "../i18n";

const GROUPS = [
  { id: "cardano", label: tt("Cripto en Cardano") },
  { id: "local", label: tt("Bolívares, tarjeta y efectivo") },
] as const;

/** Whether a method can be used here: on preprod only fUSD moves; the demo simulates the rest. */
export const methodAvailable = (id: MethodId, demo: boolean, inStore: boolean) => {
  const m = METHODS.find((x) => x.id === id)!;
  if (m.inStore && !inStore) return false;
  return demo || m.live;
};

export function PaymentPicker({
  amountUsd,
  method,
  onChange,
  demo,
  inStore,
  title = tt("¿Con qué pagas la inicial?"),
}: {
  amountUsd: number;
  method: MethodId;
  onChange: (m: MethodId) => void;
  demo: boolean;
  inStore: boolean;
  title?: string;
}) {
  const { rates } = useRates();
  const q = payQuote(method, amountUsd, rates);
  return (
    <div className="rounded-[1.25rem] border border-mist p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[15px] font-bold">{title}</span>
        <RateBadge live={rates.source === "live"} />
      </div>

      {GROUPS.map((g) => (
        <div key={g.id} className="mt-3">
          <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-slate">{g.label}</p>
          <div role="radiogroup" aria-label={g.label} className="grid grid-cols-4 gap-2">
            {METHODS.filter((m) => m.group === g.id && (!m.inStore || inStore)).map((m) => {
              const ok = methodAvailable(m.id, demo, inStore);
              const on = method === m.id;
              return (
                <button
                  key={m.id}
                  role="radio"
                  aria-checked={on}
                  aria-label={`${m.name}: ${m.hint}`}
                  title={ok ? m.hint : tt("Disponible en mainnet")}
                  disabled={!ok}
                  onClick={() => onChange(m.id)}
                  className={`relative flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-2.5 text-center transition duration-150 ${
                    on ? "border-ink bg-white shadow-[0_0_0_1.5px_var(--color-ink)]" : "border-mist bg-white hover:border-[#c5d3ce]"
                  } ${ok ? "cursor-pointer" : "cursor-not-allowed opacity-45"}`}
                >
                  <PayMark id={m.id} size={32} />
                  <span className="text-[12.5px] font-bold leading-tight">{m.name}</span>
                  {!ok && <span className="absolute right-1.5 top-1.5 rounded-full bg-fog px-1.5 text-[10px] font-bold uppercase text-slate">Mainnet</span>}
                  {on && <span className="absolute right-2 top-2 grid h-4 w-4 place-items-center rounded-full bg-neon text-ink"><Check size={10} weight="bold" /></span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <QuoteBreakdown q={q} demo={demo} />
    </div>
  );
}

export function RateBadge({ live }: { live: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-fog px-2.5 py-1 text-[12px] font-semibold text-slate">
      <span className={`h-2 w-2 rounded-full ${live ? "animate-pulse bg-neon" : "bg-[#c5d3ce]"}`} />
      {live ? tt("Tasas en vivo") : tt("Tasas de referencia")}
    </span>
  );
}

function QuoteBreakdown({ q, demo }: { q: PayQuote; demo: boolean }) {
  const m = q.method;
  const rows: [string, string][] = [
    [tt("Pagas"), money(q.pay, q.currency)],
    ...(q.rateLabel ? [[tt("Tasa"), q.rateLabel] as [string, string]] : []),
    ...(q.feeUsd > 0 ? [[m.currency === "ADA" || m.group === "cardano" ? tt("Comisión del swap") : tt("Comisión del procesador"), money(q.feeUsd, "USD")] as [string, string]] : []),
    ...(q.payMax ? [[tt("Máximo con deslizamiento"), money(q.payMax, q.currency)] as [string, string]] : []),
    [tt("El contrato recibe"), money(q.toContract, "fUSD")],
    [tt("Red Cardano"), `₳ ${q.networkFeeAda.toFixed(2)}${m.inStore ? tt(" · la paga el comercio") : ""}`],
  ];
  return (
    <div className="mt-4 rounded-2xl bg-fog p-3.5">
      <div className="flex items-center gap-2 text-[12.5px] font-semibold text-slate">
        <PayMark id={m.id} size={22} />
        <ArrowRight size={13} />
        <PayMark id="fusd" size={22} />
        <ArrowRight size={13} />
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-ink">
          <FileText size={13} />{" "}{tt("Contrato Fundora")}</span>
        <span className="ml-auto">{m.eta}</span>
      </div>
      <p className="mt-2 text-[13px] font-bold leading-snug">
        {m.name} <span className="font-medium text-slate">· {m.hint}</span>
      </p>
      <p className="mt-0.5 text-[12.5px] leading-snug text-slate">{m.route}.</p>
      <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-slate">{k}</dt>
            <dd className={`tabular text-right ${k === tt("Pagas") ? "font-extrabold" : "font-semibold"}`}>{v}</dd>
          </div>
        ))}
      </dl>
      {demo && m.id !== "fusd" && <p className="mt-2 text-[12px] text-slate">{tt("Simulado en modo demo: el on-ramp acredita los fUSD y el contrato cobra igual que siempre.")}</p>}
      {!demo && <p className="mt-2 text-[12px] text-slate">{tt("En preprod el contrato cobra en fUSD. ADA, USDM, DJED y los métodos locales llegan con aliados de swap y on-ramp en mainnet.")}</p>}
    </div>
  );
}
