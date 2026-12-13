import { useState, type MouseEvent } from "react";

import { Doodle, type DoodleName } from "../components/Art";
import { ArrowRight, Check, CheckCircle2, ChevronLeft, ChevronRight, Droplets, ShieldCheck, Sparkles } from "../components/icons";
import { tt } from "../i18n";
import { NETWORK_LABEL } from "../lib/chain";
import "./walletOnboarding.css";

type Step = 0 | 1 | 2;

function MiniEmblem({ symbol, size = 28 }: { symbol: "fUSD" | "ADA" | "fLP"; size?: number }) {
  const style = { width: size, height: size };
  if (symbol === "ADA") {
    return (
      <span style={style} className="grid shrink-0 place-items-center rounded-full bg-[#0033AD] text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-[55%] w-[55%]" fill="currentColor" aria-hidden>
          <circle cx="12" cy="12" r="2.2" />
          <circle cx="12" cy="5.5" r="1.35" />
          <circle cx="12" cy="18.5" r="1.35" />
          <circle cx="6.4" cy="8.8" r="1.35" />
          <circle cx="17.6" cy="8.8" r="1.35" />
          <circle cx="6.4" cy="15.2" r="1.35" />
          <circle cx="17.6" cy="15.2" r="1.35" />
        </svg>
      </span>
    );
  }
  if (symbol === "fUSD") {
    return (
      <span style={style} className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#1ee38a] to-[#0b7a47] text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-[55%] w-[55%]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3v18" />
          <path d="M16.5 7.5c0-1.9-2-3-4.5-3s-4.5 1.1-4.5 3 1.6 2.8 4.5 3.4 4.5 1.5 4.5 3.6-2 3-4.5 3-4.5-1.1-4.5-3" />
        </svg>
      </span>
    );
  }
  return (
    <span style={style} className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#0e1311] to-[#136f45] text-neon shadow-sm">
      <svg viewBox="0 0 24 24" className="h-[55%] w-[55%]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3 4 7.5 12 12l8-4.5L12 3Z" />
        <path d="m4 12 8 4.5 8-4.5" />
        <path d="m4 16.5 8 4.5 8-4.5" opacity="0.7" />
      </svg>
    </span>
  );
}

function WalletMark({ name }: { name: "Lace" | "Eternl" | "VESPR" }) {
  const bg = name === "Lace" ? "#101828" : name === "Eternl" ? "#6d28d9" : "#0f766e";
  const letter = name === "VESPR" ? "V" : name[0];
  return (
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[11px] font-extrabold text-white" style={{ background: bg }} aria-hidden>
      {letter}
    </span>
  );
}

/** Emerald FundOra Vault card with a gentle pointer tilt. Preview only. */
function VaultPreview({ walletName }: { walletName: string }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 9, ry: x * 11 });
  };
  return (
    <div style={{ perspective: "1000px" }}>
      <div
        onMouseMove={onMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        style={{ transform: "rotateX(" + tilt.rx + "deg) rotateY(" + tilt.ry + "deg)" }}
        className="wo-vault wo-vault-sheen relative overflow-hidden rounded-[1.3rem] border border-[#0b7a47]/30 bg-gradient-to-br from-[#0f8a51] via-[#0b5c37] to-[#073320] p-4 text-white shadow-[0_26px_44px_-22px_rgba(11,122,71,0.7)]"
      >
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#1ee38a]/35 blur-2xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-[#7dffc4]/15 blur-2xl" aria-hidden />
        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/25 bg-white/15">
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-neon" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                <rect x="3" y="6" width="18" height="12" rx="2.5" />
                <path d="M8 6v12M16 6v12M3 12h18" opacity="0.7" />
              </svg>
            </span>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-neon">{tt("FundOra Vault")}</p>
              <p className="text-[11px] text-white/85">Cardano {NETWORK_LABEL} · {walletName}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[10.5px] font-bold text-white">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />
            CIP-30
          </span>
        </div>

        <div className="relative mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/75">{tt("Patrimonio en bóveda")}</p>
            <p className="mt-0.5 font-display text-[26px] font-extrabold tracking-tight text-white tabular-nums">$2,480.50</p>
          </div>
          <div className="flex -space-x-2">
            <MiniEmblem symbol="fUSD" size={26} />
            <MiniEmblem symbol="ADA" size={26} />
            <MiniEmblem symbol="fLP" size={26} />
          </div>
        </div>

        <div className="relative mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/25 px-2.5 py-1.5">
          <code className="truncate font-mono text-[11px] text-white/95">addr_test1qz9v2k8…vault7x4m</code>
          <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-bold text-neon">
            <ShieldCheck className="h-3.5 w-3.5" />
            {tt("No custodial")}
          </span>
        </div>
      </div>
    </div>
  );
}

function FaucetPreview() {
  const amounts = [100, 1000, 10000];
  const [amount, setAmount] = useState(10000);
  const [minted, setMinted] = useState<number | null>(null);
  const fmt = (n: number) => n.toLocaleString("en-US");
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-moss/20 bg-gradient-to-br from-[#e6fbee] via-white to-[#f4fdf8] p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-moss">
            <Droplets className="h-3.5 w-3.5" />
            {tt("Faucet Preprod integrado")}
          </p>
          <span className="rounded-full border border-moss/20 bg-white px-2 py-0.5 text-[10.5px] font-bold text-moss">tADA + fUSD</span>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="relative">
            <MiniEmblem symbol="fUSD" size={44} />
            <span className="wo-coin-drop absolute -top-2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-neon" aria-hidden />
          </div>
          <div className="min-w-0">
            <p key={amount} className="wo-mint-pop font-display text-[30px] font-extrabold leading-none text-ink tabular-nums">
              +{fmt(amount)} fUSD
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] font-semibold text-slate">
              <MiniEmblem symbol="ADA" size={16} /> +1,000 tADA
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={tt("Elige un monto")}>
          {amounts.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={amount === a}
              onClick={() => {
                setAmount(a);
                setMinted(null);
              }}
              className="wo-amount rounded-xl border border-mist bg-white py-2 text-[12px] font-extrabold text-moss"
            >
              +{fmt(a)}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setMinted(amount)}
          className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[12.5px] font-extrabold text-neon transition hover:bg-ink-2"
        >
          <Sparkles className="h-4 w-4" />
          {tt("Simular recarga en 1 clic")}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2" aria-live="polite">
        {[
          { sym: "fUSD" as const, label: minted !== null ? "+" + fmt(minted) + " fUSD" : "fUSD", note: tt("Compras y cuotas BNPL") },
          { sym: "ADA" as const, label: minted !== null ? "+1,000 tADA" : "tADA", note: tt("Préstamos QR y comisiones") },
        ].map((t) => (
          <div
            key={t.sym}
            className={"flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition " + (
              minted !== null ? "wo-mint-pop border-moss/30 bg-mint/60" : "border-mist bg-white"
            )}
          >
            <MiniEmblem symbol={t.sym} size={30} />
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-extrabold text-ink tabular-nums">{t.label}</p>
              <p className="truncate text-[10.5px] font-semibold text-slate">{minted !== null ? t.note : tt("Listo para acuñar")}</p>
            </div>
            {minted !== null && <CheckCircle2 className="ml-auto h-4 w-4 shrink-0 text-moss" />}
          </div>
        ))}
      </div>
    </div>
  );
}

const YIELD_POINTS = [100, 101.4, 102.2, 104.1, 105.3, 107.6, 109.2, 111.8, 113.5, 116.1, 118.4, 121.6];

function SwapEarnPreview({ usdPerAda }: { usdPerAda: number }) {
  const [dir, setDir] = useState<"ada" | "fusd">("ada");
  const fromAda = dir === "ada";
  const fusdText = (500 * usdPerAda).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " fUSD";
  const from = fromAda ? { sym: "ADA" as const, text: "500 ADA" } : { sym: "fUSD" as const, text: fusdText };
  const to = fromAda ? { sym: "fUSD" as const, text: fusdText } : { sym: "ADA" as const, text: "500 ADA" };

  const w = 260;
  const h = 70;
  const min = Math.min(...YIELD_POINTS);
  const max = Math.max(...YIELD_POINTS);
  const xy = YIELD_POINTS.map((p, i) => [(i / (YIELD_POINTS.length - 1)) * w, h - 8 - ((p - min) / (max - min)) * (h - 18)] as const);
  const line = xy.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  const last = xy[xy.length - 1]!;

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-mist bg-white p-4">
        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="font-extrabold text-ink">{tt("Swap en Cardano")}</span>
          <span className="rounded-full bg-mint px-2 py-0.5 text-[10.5px] font-extrabold text-moss">1 ADA ≈ ${usdPerAda.toFixed(2)}</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-mist bg-[#f7faf8] px-3 py-2.5">
            <MiniEmblem symbol={from.sym} size={26} />
            <span className="truncate text-[13px] font-extrabold text-ink tabular-nums">{from.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setDir(fromAda ? "fusd" : "ada")}
            aria-label={tt("Invertir dirección del swap")}
            title={tt("Invertir dirección del swap")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-moss/25 bg-mint text-moss transition duration-300 hover:rotate-180 hover:bg-neon/40"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-moss/20 bg-mint/50 px-3 py-2.5">
            <MiniEmblem symbol={to.sym} size={26} />
            <span className="truncate text-[13px] font-extrabold text-moss tabular-nums">{to.text}</span>
          </div>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-moss/25 bg-gradient-to-br from-[#dcfbec] via-[#ecfdf5] to-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-moss">
              <MiniEmblem symbol="fLP" size={18} />
              {tt("Pool de liquidez FundOra")}
            </p>
            <p className="mt-1 font-display text-[30px] font-extrabold leading-none text-ink">21.6% APR</p>
            <p className="mt-1 text-[12px] font-semibold text-slate">{tt("Sin bloqueos · Retiro instantáneo")}</p>
          </div>
          <span className="rounded-full bg-ink px-2 py-0.5 text-[10.5px] font-extrabold text-neon">fLP +21.6%</span>
        </div>
        <svg viewBox={"0 0 " + w + " " + h} className="mt-2 h-[64px] w-full" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="woYieldFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1ee38a" stopOpacity="0.45" />
              <stop offset="1" stopColor="#1ee38a" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={line + " L" + w + "," + h + " L0," + h + " Z"} fill="url(#woYieldFill)" />
          <path className="wo-draw" d={line} fill="none" stroke="#0b7a47" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <circle cx={last[0] - 6} cy={last[1]} r="4" fill="#1ee38a" stroke="#0b7a47" strokeWidth="1.6" />
        </svg>
      </div>
    </div>
  );
}

/**
 * The disconnected #/wallet screen: a guided, 3-step onboarding led by the
 * FundOra mascot. Shown only while no wallet (and no demo) is active.
 */
export function WalletDisconnectedOnboarding({
  onConnect,
  onDemo,
  usdPerAda,
}: {
  onConnect: () => void;
  onDemo: () => void;
  usdPerAda: number;
}) {
  const [step, setStep] = useState<Step>(0);
  const [walletPick, setWalletPick] = useState<"Lace" | "Eternl" | "VESPR">("Lace");

  const steps: { num: string; title: string; desc: string; say: string; mascot: DoodleName }[] = [
    {
      num: "01",
      title: tt("Conecta tu wallet Cardano o entra en demo"),
      desc: tt("Compatible con Lace, Eternl y VESPR en Preprod, o prueba todo al instante sin extensión."),
      say: tt("¡Hola! Soy tu guía FundOra. Conecta tu wallet Cardano o entra en modo demo y te enseño tu bóveda."),
      mascot: "loving",
    },
    {
      num: "02",
      title: tt("Recibe fUSD y tADA de prueba en 1 clic"),
      desc: tt("Acuña hasta 10,000 fUSD desde el faucet integrado para simular compras, cuotas y préstamos."),
      say: tt("¿Sin fondos de prueba? Elige un monto y recibe hasta 10,000 fUSD y tADA en un clic, listos para compras y préstamos QR."),
      mascot: "unboxing",
    },
    {
      num: "03",
      title: tt("Intercambia ADA ↔ fUSD y gana 21.6% APR"),
      desc: tt("Swaps con tasa CoinGecko en vivo y liquidez sin bloqueos respaldada por Plutus V3."),
      say: tt("¡Y lo mejor! Cambia ADA ↔ fUSD al instante y pon tu fUSD a crecer en el pool fLP al 21.6% APR."),
      mascot: "dancing",
    },
  ];
  const current = steps[step]!;

  const go = (next: number) => setStep(Math.min(2, Math.max(0, next)) as Step);

  return (
    <div className="wo-root px-4 py-4 sm:px-6 lg:px-8">
      <div className="wo-shell p-5 sm:p-6 lg:p-8">
        <div className="relative">
          {/* Header */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-moss/20 bg-mint px-3 py-1 text-[11.5px] font-extrabold text-moss">
                <Sparkles className="h-3.5 w-3.5" />
                {tt("Onboarding · Bóveda Cardano CIP-30")}
              </div>
              <h1 className="mt-3.5 font-display text-[28px] font-extrabold leading-[1.08] tracking-tight text-ink sm:text-[36px]">
                {tt("Tu wallet Cardano diseñada para moverte sin fricción.")}
              </h1>
              <p className="mt-2.5 text-[14px] leading-relaxed text-slate">
                {tt("Controla fUSD, ADA y rendimiento fLP desde un solo centro de mando no custodial. Sigue estos 3 pasos o prueba el entorno interactivo ahora mismo.")}
              </p>
            </div>
            <ol className="hidden items-center gap-1.5 lg:flex" aria-hidden>
              {steps.map((s, i) => (
                <li
                  key={s.num}
                  className={"grid h-8 w-8 place-items-center rounded-full text-[11.5px] font-extrabold transition " + (
                    i < step ? "bg-moss text-white" : i === step ? "bg-ink text-neon" : "bg-white text-slate ring-1 ring-mist"
                  )}
                >
                  {i < step ? <Check className="h-4 w-4" /> : s.num}
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-12 lg:gap-7">
            {/* Mascot stage */}
            <div className="lg:col-span-5">
              <div className="wo-stage h-full">
                <span className="wo-stage-ring" aria-hidden />
                <span className="wo-stage-ring wo-stage-ring-2" aria-hidden />
                <div className="wo-satellites" aria-hidden>
                  <span className="wo-sat wo-sat-1"><MiniEmblem symbol="ADA" size={28} /></span>
                  <span className="wo-sat wo-sat-2"><MiniEmblem symbol="fUSD" size={28} /></span>
                  <span className="wo-sat wo-sat-3"><MiniEmblem symbol="fLP" size={26} /></span>
                </div>

                <div key={"say-" + step} className="wo-bubble" aria-live="polite">
                  <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-moss">
                    <span className="h-1.5 w-1.5 rounded-full bg-neon ring-2 ring-mint" />
                    {tt("Tu guía FundOra")} · {tt("Paso {0} de 3", step + 1)}
                  </p>
                  <p className="mt-1 text-[13.5px] font-semibold leading-snug text-ink">{current.say}</p>
                </div>

                <div className="wo-mascot">
                  <div key={"mascot-" + step} className="h-full w-full">
                    <Doodle name={current.mascot} className="h-full w-full" />
                  </div>
                </div>
                <span className="wo-ground" aria-hidden />
                <div className="h-5" />
              </div>
            </div>

            {/* Steps + preview */}
            <div className="lg:col-span-7">
              <div className="flex items-center justify-between gap-3 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-slate">
                <span>{tt("Paso {0} de 3", step + 1)}</span>
                <span className="tabular-nums text-moss">0{step + 1} / 03</span>
              </div>
              <div
                className="wo-progress mt-2"
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={3}
                aria-valuenow={step + 1}
                aria-label={tt("Paso {0} de 3", step + 1)}
              >
                <span style={{ width: ((step + 1) / 3) * 100 + "%" }} />
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-3" role="tablist" aria-label={tt("Guía interactiva")}>
                {steps.map((s, idx) => {
                  const active = step === idx;
                  const done = idx < step;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => go(idx)}
                      className={"wo-step flex items-start gap-2.5 rounded-2xl border p-3 text-left sm:flex-col sm:gap-2 " + (
                        active ? "border-moss/45 bg-mint/60" : "border-mist bg-[#f9fbfa] hover:border-moss/25 hover:bg-mint/25"
                      )}
                    >
                      <span
                        className={"grid h-7 w-7 shrink-0 place-items-center rounded-lg font-mono text-[11.5px] font-extrabold " + (
                          active ? "bg-ink text-neon" : done ? "bg-moss text-white" : "bg-white text-slate ring-1 ring-mist"
                        )}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : s.num}
                      </span>
                      <span className="min-w-0 text-[12.5px] font-extrabold leading-snug text-ink">{s.title}</span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-3 text-[13px] leading-relaxed text-slate">{current.desc}</p>

              <div className="mt-3 rounded-[1.4rem] border border-mist bg-[#f7faf8] p-4">
                <div key={"panel-" + step} className="wo-panel">
                  {step === 0 && (
                    <div className="space-y-3">
                      <VaultPreview walletName={walletPick} />
                      <div className="grid grid-cols-3 gap-2" role="group" aria-label={tt("Wallets compatibles")}>
                        {(["Lace", "Eternl", "VESPR"] as const).map((w) => (
                          <button
                            key={w}
                            type="button"
                            aria-pressed={walletPick === w}
                            onClick={() => setWalletPick(w)}
                            className="wo-chip flex items-center justify-center gap-1.5 rounded-xl border border-mist bg-white py-2 text-[12px] font-extrabold text-ink"
                          >
                            <WalletMark name={w} />
                            {w}
                          </button>
                        ))}
                      </div>
                      <p className="flex items-center justify-center gap-1.5 text-center text-[11.5px] font-bold text-moss">
                        <ShieldCheck className="h-4 w-4" />
                        {tt("Tus llaves nunca salen de tu wallet CIP-30. Contratos auditables en Plutus V3.")}
                      </p>
                    </div>
                  )}
                  {step === 1 && <FaucetPreview />}
                  {step === 2 && <SwapEarnPreview usdPerAda={usdPerAda} />}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => go(step - 1)}
                  disabled={step === 0}
                  className="wo-nav inline-flex h-9 items-center gap-1 rounded-full border border-mist bg-white px-3.5 text-[12.5px] font-bold text-ink hover:border-moss/40 hover:bg-mint/40 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  {tt("Anterior")}
                </button>
                <div className="flex items-center gap-1.5" aria-hidden>
                  {steps.map((s, i) => (
                    <span key={s.num} className={"h-2 rounded-full transition-all " + (i === step ? "w-6 bg-moss" : "w-2 bg-mist")} />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => go(step + 1)}
                  disabled={step === 2}
                  className="wo-nav inline-flex h-9 items-center gap-1 rounded-full border border-ink bg-ink px-3.5 text-[12.5px] font-bold text-neon hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {tt("Siguiente")}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* CTAs + trust */}
          <div className="mt-6 flex flex-col gap-4 border-t border-mist pt-5 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onConnect}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-neon px-6 text-[13.5px] font-extrabold text-ink shadow-[0_12px_26px_-10px_rgba(30,227,138,0.85)] transition hover:brightness-105"
              >
                {tt("Conectar wallet Cardano")}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onDemo}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-mist bg-white px-5 text-[13.5px] font-bold text-ink transition hover:border-moss/40 hover:bg-mint/40"
              >
                <Sparkles className="h-4 w-4 text-moss" />
                {tt("Probar en modo demo al instante")}
              </button>
            </div>
            <ul className="flex flex-wrap items-center gap-2">
              {[
                { icon: <ShieldCheck className="h-3.5 w-3.5" />, label: "CIP-30 " + tt("No custodial") },
                { icon: <Check className="h-3.5 w-3.5" />, label: "Plutus V3" },
                { icon: <span className="h-1.5 w-1.5 rounded-full bg-neon" />, label: "Cardano Preprod" },
              ].map((p) => (
                <li key={p.label} className="inline-flex items-center gap-1.5 rounded-full border border-mist bg-white px-2.5 py-1 text-[11.5px] font-bold text-ink">
                  <span className="text-moss">{p.icon}</span>
                  {p.label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
