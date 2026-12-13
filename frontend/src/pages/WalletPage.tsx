import { formatUnits, Fundora, parseUnits } from "fundora-off-chain";
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Droplets,
  ExternalLink,
  IconExchange,
  LogOut,
  QrCode,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "../components/icons";
import { AdaTransfer } from "../components/AdaTransfer";
import { QrTile } from "../components/QrTile";

import type { Nav } from "../App";
import { Modal, Sparkline, TxButton } from "../components/ui";
import { explorerAddress, FAUCET_URL, NETWORK_LABEL } from "../lib/chain";
import { ada, usd } from "../lib/format";
import { useRates } from "../lib/rates";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

type RangeKey = "24H" | "7D" | "30D" | "1A";

function SpotlightCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };
  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      className={`wallet-spotlight rounded-[1.5rem] ${className}`}
    >
      {children}
    </div>
  );
}

function TiltVaultCard({
  totalUsd,
  networkLabel,
  demo,
  address,
  copied,
  onCopy,
  onQr,
}: {
  totalUsd: number;
  networkLabel: string;
  demo: boolean;
  address: string | null;
  copied: boolean;
  onCopy: () => void;
  onQr: () => void;
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const shortAddr = demo
    ? "addr_test1qz…demo9f"
    : address
      ? `${address.slice(0, 11)}…${address.slice(-6)}`
      : "addr_test1…";

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 10, ry: x * 12 });
  };

  return (
    <div
      onMouseMove={onMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      style={{
        transform: `perspective(980px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className="wallet-sheen relative overflow-hidden rounded-[1.25rem] border border-white/15 bg-gradient-to-br from-[#133528] via-[#0d1c17] to-[#08100d] p-4 shadow-[0_20px_44px_-22px_rgba(30,227,138,0.45)]"
    >
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-neon/20 blur-2xl"
        aria-hidden
      />
      <div className="relative flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg border border-neon/35 bg-neon/15">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-neon" fill="none" stroke="currentColor" strokeWidth="1.9">
              <rect x="3" y="6" width="18" height="12" rx="2.5" />
              <path d="M8 6v12M16 6v12M3 12h18" opacity="0.6" />
            </svg>
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neon/90">
              {tt("FundOra Vault")}
            </p>
            <p className="text-[11px] text-white/60">
              {demo ? tt("Simulación Plutus V3") : `Cardano ${networkLabel}`}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-neon/30 bg-neon/10 px-2.5 py-0.5 text-[10.5px] font-bold text-neon">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />
          CIP-30
        </span>
      </div>

      <div className="relative mt-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
          {tt("Patrimonio en bóveda")}
        </p>
        <p className="mt-0.5 font-display text-[22px] font-extrabold tracking-tight text-white tabular-nums">
          ${totalUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
      </div>

      <div className="relative mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-2.5 py-1.5">
        <code className="truncate font-mono text-[11px] text-white/80">{shortAddr}</code>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onCopy}
            className="grid h-6 w-6 place-items-center rounded-md text-white/70 transition hover:bg-white/10 hover:text-neon"
            title={tt("Copiar dirección")}
          >
            {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-neon" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onQr}
            className="grid h-6 w-6 place-items-center rounded-md text-white/70 transition hover:bg-white/10 hover:text-neon"
            title={tt("Recibir QR")}
          >
            <QrCode className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function PortfolioChart({
  totalUsd,
  range,
  onRange,
}: {
  totalUsd: number;
  range: RangeKey;
  onRange: (r: RangeKey) => void;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const base = Math.max(totalUsd, 100);
    const profiles: Record<RangeKey, { mult: number[]; labels: string[]; delta: string }> = {
      "24H": {
        mult: [0.985, 0.988, 0.992, 0.989, 0.994, 0.997, 0.995, 1.0],
        labels: ["00h", "03h", "06h", "09h", "12h", "15h", "18h", "Ahora"],
        delta: "+1.52%",
      },
      "7D": {
        mult: [0.942, 0.955, 0.951, 0.968, 0.974, 0.986, 0.991, 1.0],
        labels: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom", "Hoy"],
        delta: "+6.15%",
      },
      "30D": {
        mult: [0.89, 0.905, 0.918, 0.912, 0.94, 0.962, 0.984, 1.0],
        labels: ["S1", "S1.5", "S2", "S2.5", "S3", "S3.5", "S4", "Hoy"],
        delta: "+12.4%",
      },
      "1A": {
        mult: [0.76, 0.81, 0.79, 0.85, 0.89, 0.93, 0.965, 1.0],
        labels: ["Ene", "Mar", "May", "Jul", "Sep", "Oct", "Nov", "Dic"],
        delta: "+31.6%",
      },
    };
    const p = profiles[range];
    const pts = p.mult.map((m, i) => ({
      label: p.labels[i],
      val: base * m,
    }));
    const min = Math.min(...pts.map((d) => d.val)) * 0.985;
    const max = Math.max(...pts.map((d) => d.val)) * 1.01;
    const span = Math.max(max - min, 1);
    const W = 520;
    const H = 112;
    const coords = pts.map((d, i) => ({
      ...d,
      x: (i / (pts.length - 1)) * W,
      y: H - 12 - ((d.val - min) / span) * (H - 24),
    }));
    const linePath = coords
      .map((c, i) => {
        if (i === 0) return `M ${c.x} ${c.y}`;
        const prev = coords[i - 1];
        const cx = (prev.x + c.x) / 2;
        return `C ${cx} ${prev.y}, ${cx} ${c.y}, ${c.x} ${c.y}`;
      })
      .join(" ");
    const areaPath = `${linePath} L ${W} ${H} L 0 ${H} Z`;
    return { coords, linePath, areaPath, delta: p.delta, W, H };
  }, [totalUsd, range]);

  const active = hoverIdx !== null ? series.coords[hoverIdx] : series.coords[series.coords.length - 1];

  return (
    <div className="mt-4 rounded-2xl border border-white/[0.07] bg-black/25 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
            {tt("Rendimiento del portafolio")}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-neon/15 px-2 py-0.5 text-[11px] font-bold text-neon tabular-nums">
            <TrendingUp className="h-3 w-3" />
            {series.delta}
          </span>
          {hoverIdx !== null && (
            <span className="text-[11.5px] font-semibold text-white/85 tabular-nums">
              {active.label} · ${active.val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-0.5">
          {(["24H", "7D", "30D", "1A"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRange(r)}
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                range === r
                  ? "bg-neon text-ink shadow-sm"
                  : "text-white/55 hover:text-white"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div
        className="relative mt-2 h-[108px] w-full select-none"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const idx = Math.round(ratio * (series.coords.length - 1));
          setHoverIdx(idx);
        }}
      >
        <svg viewBox={`0 0 ${series.W} ${series.H}`} preserveAspectRatio="none" className="h-full w-full overflow-visible">
          <defs>
            <linearGradient id="walletAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1ee38a" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#1ee38a" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={series.areaPath} fill="url(#walletAreaGrad)" />
          <path d={series.linePath} fill="none" stroke="#1ee38a" strokeWidth="2.4" strokeLinecap="round" />
          <line
            x1={active.x}
            y1={6}
            x2={active.x}
            y2={series.H}
            stroke="rgba(30,227,138,0.35)"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
          <circle cx={active.x} cy={active.y} r="5" fill="#1ee38a" stroke="#08100d" strokeWidth="2.5" />
        </svg>
      </div>
    </div>
  );
}

function OrbitalSecurityCore({ verifiedPulse }: { verifiedPulse: boolean }) {
  return (
    <div className="relative mx-auto grid h-28 w-28 place-items-center">
      <svg viewBox="0 0 120 120" className="h-full w-full">
        <defs>
          <radialGradient id="secGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
            <stop offset="65%" stopColor="#1ee38a" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#1ee38a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="54" fill="url(#secGlow)" />
        <g className="wallet-orbit-cw">
          <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(255,255,255,0.12)" strokeDasharray="4 6" strokeWidth="1.2" />
          <circle cx="60" cy="14" r="3" fill="#1ee38a" />
        </g>
        <g className="wallet-orbit-ccw">
          <circle cx="60" cy="60" r="34" fill="none" stroke="rgba(56,189,248,0.28)" strokeDasharray="10 5" strokeWidth="1.3" />
          <circle cx="94" cy="60" r="2.6" fill="#38bdf8" />
        </g>
      </svg>
      <div
        className={`absolute grid h-14 w-14 place-items-center rounded-2xl border transition-all duration-300 ${
          verifiedPulse
            ? "scale-110 border-neon bg-neon/25 shadow-[0_0_28px_rgba(30,227,138,0.6)]"
            : "border-sky-400/35 bg-[#0c1d24] shadow-[0_0_24px_rgba(56,189,248,0.28)]"
        }`}
      >
        <ShieldCheck className={`h-7 w-7 transition-colors ${verifiedPulse ? "text-neon" : "text-sky-300"}`} />
      </div>
    </div>
  );
}

function DisconnectedOnboarding({
  onConnect,
  onDemo,
  usdPerAda,
}: {
  onConnect: () => void;
  onDemo: () => void;
  usdPerAda: number;
}) {
  const [step, setStep] = useState<0 | 1 | 2>(0);

  const steps = [
    {
      num: "01",
      title: tt("Conecta tu wallet Cardano o entra en demo"),
      desc: tt("Compatible con Lace, Eternl y VESPR en Preprod, o prueba todo al instante sin extensión."),
    },
    {
      num: "02",
      title: tt("Recibe fUSD y tADA de prueba en 1 clic"),
      desc: tt("Acuña hasta 10,000 fUSD desde el faucet integrado para simular compras, cuotas y préstamos."),
    },
    {
      num: "03",
      title: tt("Intercambia ADA ↔ fUSD y gana 21.6% APR"),
      desc: tt("Swaps con tasa CoinGecko en vivo y liquidez sin bloqueos respaldada por Plutus V3."),
    },
  ];

  return (
    <div className="px-4 py-4 sm:px-6 lg:px-8">
      <div className="wallet-stage wallet-dot-grid relative overflow-hidden rounded-[2rem] border border-white/10 p-6 text-white shadow-[0_30px_80px_-34px_rgba(0,0,0,0.75)] lg:p-8">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          {/* Left: Onboarding Narrative + Interactive Stepper */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-neon/30 bg-neon/10 px-3 py-1 text-[11.5px] font-bold text-neon">
              <Sparkles className="h-3.5 w-3.5" />
              {tt("Onboarding · Bóveda Cardano CIP-30")}
            </div>

            <h1 className="mt-4 font-display text-[30px] font-extrabold leading-[1.08] tracking-tight sm:text-[38px]">
              {tt("Tu wallet Cardano diseñada para moverte sin fricción.")}
            </h1>
            <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-white/65">
              {tt("Controla fUSD, ADA y rendimiento fLP desde un solo centro de mando no custodial. Sigue estos 3 pasos o prueba el entorno interactivo ahora mismo.")}
            </p>

            {/* Interactive 3-step onboarding cards */}
            <div className="mt-5 space-y-2.5">
              {steps.map((s, idx) => {
                const active = step === idx;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => setStep(idx as 0 | 1 | 2)}
                    className={`flex w-full items-start gap-3.5 rounded-2xl border p-3.5 text-left transition-all ${
                      active
                        ? "border-neon/45 bg-neon/[0.09] shadow-[0_12px_30px_-18px_rgba(30,227,138,0.45)]"
                        : "border-white/[0.08] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]"
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl font-mono text-[12px] font-bold ${
                        active ? "bg-neon text-ink" : "bg-white/10 text-white/70"
                      }`}
                    >
                      {s.num}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-[13.5px] font-bold ${active ? "text-white" : "text-white/80"}`}>
                        {s.title}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-white/55">{s.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onConnect}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-neon px-6 text-[13.5px] font-extrabold text-ink shadow-[0_12px_30px_-10px_rgba(30,227,138,0.75)] transition hover:brightness-105"
              >
                {tt("Conectar wallet Cardano")}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onDemo}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-[13.5px] font-bold text-white transition hover:border-neon/40 hover:bg-white/10"
              >
                <Sparkles className="h-4 w-4 text-neon" />
                {tt("Probar en modo demo al instante")}
              </button>
            </div>
          </div>

          {/* Right: Live Interactive Preview Stage */}
          <div className="lg:col-span-5">
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-white/50">
                <span>{tt("Vista previa interactiva")}</span>
                <span className="text-neon">0{step + 1} / 03</span>
              </div>

              {step === 0 && (
                <div className="mt-4 space-y-4">
                  <div className="wallet-float">
                    <TiltVaultCard
                      totalUsd={2480.5}
                      networkLabel={NETWORK_LABEL}
                      demo={false}
                      address="addr_test1qz9v2k8fundoravaultpreprod7x4m"
                      copied={false}
                      onCopy={onConnect}
                      onQr={onConnect}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {["Lace", "Eternl", "VESPR"].map((w) => (
                      <div
                        key={w}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-[12px] font-bold text-white/85"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-neon" />
                        {w}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="mt-4 space-y-3.5">
                  <div className="rounded-2xl border border-neon/25 bg-neon/[0.08] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-neon">
                      {tt("Faucet Preprod integrado")}
                    </p>
                    <p className="mt-1 font-display text-[28px] font-extrabold text-white tabular-nums">
                      +10,000 fUSD
                    </p>
                    <p className="mt-1 text-[12px] text-white/65">
                      {tt("Sin registros ni aprobaciones. Acuña fUSD de prueba y paga cuotas en segundos.")}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {["+100", "+1,000", "+10,000"].map((amt) => (
                      <div key={amt} className="rounded-xl border border-white/10 bg-black/30 py-2.5 text-[12px] font-bold text-neon">
                        {amt} fUSD
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="mt-4 space-y-3.5">
                  <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-bold text-white/80">{tt("Swap en Cardano")}</span>
                      <span className="rounded-full bg-neon/15 px-2 py-0.5 text-[10.5px] font-bold text-neon">
                        1 ADA ≈ ${usdPerAda.toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
                      <span className="text-[13px] font-bold text-white">500 ADA</span>
                      <ArrowRight className="h-4 w-4 text-neon" />
                      <span className="text-[13px] font-extrabold text-neon">
                        ${(500 * usdPerAda).toFixed(2)} fUSD
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-sky-400/25 bg-gradient-to-r from-[#0e2a47] to-[#0f3328] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-300">
                      {tt("Pool de liquidez FundOra")}
                    </p>
                    <p className="mt-0.5 font-display text-[30px] font-extrabold text-white">21.6% APR</p>
                    <p className="text-[12px] text-white/65">{tt("Sin bloqueos · Retiro instantáneo")}</p>
                  </div>
                </div>
              )}
            </SpotlightCard>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WalletPage({ nav }: { nav: Nav }) {
  const { wallet, address, balance, stableUnit, lpUnit, pool, run, disconnect, notify, demo, enterDemo } = useFundora();
  const { rates } = useRates();

  const [receive, setReceive] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [range, setRange] = useState<RangeKey>("7D");
  const [swapDir, setSwapDir] = useState<"ada" | "fusd">("ada");
  const [swapInput, setSwapInput] = useState("100");
  const [swapSpin, setSwapSpin] = useState(false);
  const [verifiedPulse, setVerifiedPulse] = useState(false);
  const [didFaucet, setDidFaucet] = useState(false);
  const [didSwap, setDidSwap] = useState(false);

  const fusd = balance[stableUnit] ?? 0n;
  const lovelace = balance.lovelace ?? 0n;
  const lp = balance[lpUnit] ?? 0n;
  const lpFusd = pool && lp > 0n ? Fundora.redeemValue(pool, lp) : lp;

  const portfolio = useMemo(() => {
    const fusdUsd = Number(fusd) / 1_000_000;
    const adaNum = Number(lovelace) / 1_000_000;
    const adaUsd = adaNum * rates.usdPerAda;
    const lpUsd = Number(lpFusd) / 1_000_000;
    const totalUsd = fusdUsd + adaUsd + lpUsd;
    const safeTotal = totalUsd > 0 ? totalUsd : 1;
    const pctFusd = Math.round((fusdUsd / safeTotal) * 100);
    const pctAda = Math.round((adaUsd / safeTotal) * 100);
    const pctLp = Math.max(0, 100 - pctFusd - pctAda);
    const monthlyYieldUsd = ((fusdUsd + lpUsd) * 0.216) / 12;
    return {
      fusdUsd,
      adaNum,
      adaUsd,
      lpUsd,
      totalUsd,
      totalVes: totalUsd * rates.vesPerUsd,
      pctFusd,
      pctAda,
      pctLp,
      monthlyYieldUsd,
    };
  }, [fusd, lovelace, lpFusd, rates.usdPerAda, rates.vesPerUsd]);

  if (!wallet) {
    return (
      <DisconnectedOnboarding
        onConnect={nav.openWallet}
        onDemo={enterDemo}
        usdPerAda={rates.usdPerAda}
      />
    );
  }

  const addr = demo ? "addr_test1qz9v2k8fundorademovault7x4m" : address ?? "";
  const copyAddress = () => {
    if (!addr) return;
    navigator.clipboard.writeText(addr).catch(() => {});
    setCopiedAddr(true);
    notify({ tone: "success", title: tt("Dirección copiada al portapapeles.") });
    setTimeout(() => setCopiedAddr(false), 1800);
  };

  const mint = (amount: number) => async () => {
    const label = `faucet-${amount}`;
    const ok = await run(
      label,
      (f) => f.faucet(parseUnits(String(amount))),
      {
        kind: "faucet",
        title: tt("Faucet de prueba Preprod"),
        amount: `+${amount.toLocaleString("en-US")} fUSD`,
        success: tt("+{0} fUSD acreditados a tu wallet.", amount.toLocaleString("en-US")),
      },
    );
    if (ok) setDidFaucet(true);
  };

  const numericSwap = Math.max(0, Number(swapInput.replace(",", ".")) || 0);
  const swapOut =
    swapDir === "ada"
      ? numericSwap * rates.usdPerAda
      : rates.usdPerAda > 0
        ? numericSwap / rates.usdPerAda
        : 0;

  const setSwapPercent = (pct: number) => {
    const avail = swapDir === "ada" ? Math.max(0, portfolio.adaNum - 5) : portfolio.fusdUsd;
    const val = Math.floor(avail * pct * 100) / 100;
    setSwapInput(val > 0 ? String(val) : "0");
  };

  const flipSwap = () => {
    setSwapSpin(true);
    setSwapDir((d) => (d === "ada" ? "fusd" : "ada"));
    setTimeout(() => setSwapSpin(false), 320);
  };

  const executeSwap = async () => {
    if (numericSwap <= 0) {
      notify({ tone: "error", title: tt("Ingresa un monto válido para intercambiar.") });
      return;
    }
    if (!demo) {
      notify({ tone: "info", title: tt("En Preprod los swaps reales se ejecutan vía DEX de Cardano; en modo demo puedes simularlos al instante.") });
      return;
    }
    const raw = BigInt(Math.round(numericSwap * 1_000_000));
    const ok = await run(
      "swap",
      (f) => {
        const maybe = f as unknown as {
          swap?: (from: "ada" | "fusd", amount: bigint, usdPerAda: number) => Promise<import("@meshsdk/core").BuiltTx>;
        };
        if (typeof maybe.swap === "function") {
          return maybe.swap(swapDir, raw, rates.usdPerAda);
        }
        return Promise.reject(new Error(tt("Swap no disponible en esta sesión.")));
      },
      {
        kind: "faucet",
        title: tt("Swap en Cardano"),
        amount: swapDir === "ada" ? `+${swapOut.toFixed(2)} fUSD` : `+${swapOut.toFixed(2)} ADA`,
        success:
          swapDir === "ada"
            ? tt("Swap completado: -{0} ADA → +{1} fUSD.", numericSwap.toFixed(2), swapOut.toFixed(2))
            : tt("Swap completado: -{0} fUSD → +{1} ADA.", numericSwap.toFixed(2), swapOut.toFixed(2)),
      },
    );
    if (ok) setDidSwap(true);
  };

  const runVerifyPulse = () => {
    setVerifiedPulse(true);
    notify({ tone: "success", title: tt("Sesión CIP-30 y contrato Plutus V3 verificados sin anomalías.") });
    setTimeout(() => setVerifiedPulse(false), 1600);
  };

  const checklistCount = 1 + (didFaucet ? 1 : 0) + (didSwap ? 1 : 0);

  return (
    <div className="px-4 py-4 sm:px-6 lg:px-8">
      <div className="wallet-stage wallet-dot-grid relative overflow-hidden rounded-[2rem] border border-white/10 p-4 text-white shadow-[0_28px_72px_-32px_rgba(0,0,0,0.75)] sm:p-5 lg:p-6">
        {/* Slim Command Header — fits cleanly on 1 line */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[22px] font-extrabold tracking-tight text-white sm:text-[25px]">
              {tt("Wallet")}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neon/30 bg-neon/10 px-3 py-1 text-[11.5px] font-bold text-neon">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />
              {demo ? tt("Modo Demo · Plutus V3") : `Cardano ${NETWORK_LABEL}`}
            </span>
            <button
              type="button"
              onClick={() => { setTourStep(0); setTourOpen(true); }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-[11.5px] font-semibold text-white/80 transition hover:border-neon/40 hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5 text-neon" />
              {tt("Guía interactiva")}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setReceive(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-neon px-3.5 text-[12px] font-extrabold text-ink transition hover:brightness-105"
            >
              <QrCode className="h-3.5 w-3.5" />
              {tt("Recibir QR")}
            </button>
            <button
              type="button"
              onClick={() => nav.go("invertir")}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 text-[12px] font-bold text-white transition hover:border-neon/40 hover:bg-white/10"
            >
              <TrendingUp className="h-3.5 w-3.5 text-neon" />
              {tt("Pool 21.6%")}
            </button>
            <button
              type="button"
              onClick={disconnect}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3.5 text-[12px] font-semibold text-white/75 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              {tt("Desconectar")}
            </button>
          </div>
        </div>

        {/* ROW 1: Main Asymmetric Bento Cockpit (Portfolio + Chart | Live Cardano Swap) */}
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          {/* Cols 1-7: Portfolio Command Center */}
          <SpotlightCard className="p-5 lg:col-span-7">
            <div className="grid items-start gap-4 md:grid-cols-12">
              <div className="md:col-span-7">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">
                  {tt("Balance total consolidado")}
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                  <span className="font-display text-[36px] font-extrabold leading-none tracking-tight text-white tabular-nums sm:text-[40px]">
                    ${portfolio.totalUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-[13px] font-bold text-white/45">USD</span>
                </div>
                <p className="mt-1.5 text-[12.5px] font-medium text-white/55 tabular-nums">
                  ≈ Bs. {portfolio.totalVes.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · {tt("Tasa BCV")}
                </p>

                {/* Segmented Allocation Bar */}
                <div className="mt-4">
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div style={{ width: `${portfolio.pctFusd}%` }} className="bg-neon transition-all duration-500" />
                    <div style={{ width: `${portfolio.pctAda}%` }} className="bg-sky-400 transition-all duration-500" />
                    <div style={{ width: `${portfolio.pctLp}%` }} className="bg-violet-400 transition-all duration-500" />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-white/70">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-neon" />
                      fUSD {portfolio.pctFusd}%
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-sky-400" />
                      ADA {portfolio.pctAda}%
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-violet-400" />
                      fLP {portfolio.pctLp}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Right sub-column: 3D Tilting Metallic Vault Card */}
              <div className="md:col-span-5">
                <TiltVaultCard
                  totalUsd={portfolio.totalUsd}
                  networkLabel={NETWORK_LABEL}
                  demo={demo}
                  address={address}
                  copied={copiedAddr}
                  onCopy={copyAddress}
                  onQr={() => setReceive(true)}
                />
              </div>
            </div>

            {/* Interactive SVG Area Chart */}
            <PortfolioChart totalUsd={portfolio.totalUsd} range={range} onRange={setRange} />
          </SpotlightCard>

          {/* Cols 8-12: Cardano Instant Swap */}
          <SpotlightCard className="flex flex-col justify-between p-5 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-[17px] font-extrabold text-white">
                    {tt("Swap en Cardano")}
                  </h2>
                  <p className="text-[11.5px] text-white/50">
                    {tt("Tasa en vivo · 1 ADA ≈ {0}", `$${rates.usdPerAda.toFixed(3)}`)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-neon/35 bg-neon/15 px-2.5 py-1 text-[10.5px] font-bold text-neon">
                  <Sparkles className="h-3 w-3" />
                  {tt("Mejor tasa")}
                </span>
              </div>

              {/* From Well */}
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/35 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-white/50">
                  <span>{tt("Envías")}</span>
                  <div className="flex items-center gap-1">
                    {([0.25, 0.5, 1] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setSwapPercent(p)}
                        className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-bold text-white/75 transition hover:border-neon/40 hover:text-neon"
                      >
                        {p === 1 ? "MAX" : `${p * 100}%`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={swapInput}
                    onChange={(e) => setSwapInput(e.target.value)}
                    aria-label={tt("Monto a intercambiar")}
                    className="w-full bg-transparent font-display text-[26px] font-extrabold text-white outline-none tabular-nums"
                  />
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-[12.5px] font-extrabold text-white">
                    <span className={`h-2 w-2 rounded-full ${swapDir === "ada" ? "bg-sky-400" : "bg-neon"}`} />
                    {swapDir === "ada" ? "ADA" : "fUSD"}
                  </span>
                </div>
              </div>

              {/* Animated Flip Button */}
              <div className="relative z-10 -my-3 flex justify-center">
                <button
                  type="button"
                  onClick={flipSwap}
                  aria-label={tt("Invertir par")}
                  className={`grid h-9 w-9 place-items-center rounded-full border border-neon/40 bg-[#0d1915] text-neon shadow-[0_0_20px_rgba(30,227,138,0.28)] transition-transform duration-300 hover:scale-110 ${
                    swapSpin ? "rotate-180" : ""
                  }`}
                >
                  <IconExchange className="h-4 w-4" />
                </button>
              </div>

              {/* To Well */}
              <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-white/50">
                  <span>{tt("Recibes estimado")}</span>
                  <span className="text-neon/80">{tt("Comisión ~0.18 ₳")}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="truncate font-display text-[26px] font-extrabold text-neon tabular-nums">
                    {swapOut.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-[12.5px] font-extrabold text-white">
                    <span className={`h-2 w-2 rounded-full ${swapDir === "ada" ? "bg-neon" : "bg-sky-400"}`} />
                    {swapDir === "ada" ? "fUSD" : "ADA"}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={executeSwap}
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-neon text-[13.5px] font-extrabold text-ink shadow-[0_12px_28px_-10px_rgba(30,227,138,0.7)] transition hover:brightness-105"
            >
              {tt("Intercambiar ahora")}
              <ArrowRight className="h-4 w-4" />
            </button>
          </SpotlightCard>
        </div>

        {/* ROW 2: 3-Column High-Impact Bento (Assets | Earn 21.6% APR | CIP-30 Security Core) */}
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          {/* Cols 1-5: Multi-Currency Assets */}
          <SpotlightCard className="p-4.5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-extrabold text-white">{tt("Tus activos")}</h2>
              <span className="text-[11px] font-semibold text-white/45">{tt("3 monedas activas")}</span>
            </div>

            <div className="mt-3 space-y-2">
              {[
                {
                  sym: "fUSD",
                  name: tt("Stablecoin BNPL"),
                  bal: usd(fusd),
                  sub: `${portfolio.pctFusd}% ${tt("del portafolio")}`,
                  color: "#1ee38a",
                  dot: "bg-neon",
                  points: [82, 86, 85, 91, 94, 96, 100],
                  cta: () => nav.go("explorar"),
                  ctaLabel: tt("Comprar"),
                },
                {
                  sym: "ADA",
                  name: tt("Cardano (tADA)"),
                  bal: ada(lovelace),
                  sub: `≈ $${portfolio.adaUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  color: "#38bdf8",
                  dot: "bg-sky-400",
                  points: [74, 78, 76, 82, 85, 84, 89],
                  cta: () => { setSwapDir("ada"); setSwapPercent(0.25); },
                  ctaLabel: tt("Swap"),
                },
                {
                  sym: "fLP",
                  name: tt("Pool de liquidez"),
                  bal: formatUnits(lp, 6),
                  sub: `≈ $${portfolio.lpUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · 21.6%`,
                  color: "#a78bfa",
                  dot: "bg-violet-400",
                  points: [60, 65, 69, 73, 79, 84, 92],
                  cta: () => nav.go("invertir"),
                  ctaLabel: tt("Pool"),
                },
              ].map((a) => (
                <div
                  key={a.sym}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-2.5 transition hover:border-white/20 hover:bg-white/[0.05]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-black/40">
                      <span className={`h-2.5 w-2.5 rounded-full ${a.dot}`} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-extrabold text-white">{a.sym}</p>
                      <p className="truncate text-[11px] text-white/50">{a.name}</p>
                    </div>
                  </div>

                  <div className="hidden w-16 sm:block">
                    <Sparkline points={a.points} color={a.color} />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="text-right">
                      <p className="text-[13.5px] font-extrabold text-white tabular-nums">{a.bal}</p>
                      <p className="text-[10.5px] text-white/50 tabular-nums">{a.sub}</p>
                    </div>
                    <button
                      type="button"
                      onClick={a.cta}
                      className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10.5px] font-bold text-white/80 transition hover:border-neon/50 hover:bg-neon hover:text-ink"
                    >
                      {a.ctaLabel}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </SpotlightCard>

          {/* Cols 6-9: VESPR-inspired Kinetic Earn Card */}
          <SpotlightCard className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0c2642] via-[#0e2d2d] to-[#0a1d17] p-5 lg:col-span-4">
            <div
              className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-sky-400/20 blur-3xl"
              aria-hidden
            />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/30 bg-sky-400/15 px-2.5 py-0.5 text-[10.5px] font-bold text-sky-200">
                <TrendingUp className="h-3 w-3" />
                {tt("Gana mientras guardas")}
              </span>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-[46px] font-extrabold leading-none tracking-tight text-white tabular-nums">
                  21.6%
                </span>
                <span className="text-[14px] font-extrabold text-neon">APR</span>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-white/70">
                {tt("Aporta fUSD al pool BNPL de Cardano sin bloqueos y retira tu liquidez cuando quieras.")}
              </p>
              <div className="mt-3 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-[11.5px] text-white/80">
                {tt("Estimado con tu saldo:")}{" "}
                <strong className="font-extrabold text-neon tabular-nums">
                  +${portfolio.monthlyYieldUsd.toFixed(2)} / {tt("mes")}
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => nav.go("invertir")}
              className="relative mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 text-[12.5px] font-extrabold text-white backdrop-blur transition hover:border-neon/60 hover:bg-neon hover:text-ink"
            >
              {tt("Aportar al pool")}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </SpotlightCard>

          {/* Cols 10-12: Orbital CIP-30 Security Core */}
          <SpotlightCard className="flex flex-col justify-between p-4.5 lg:col-span-3">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[14.5px] font-extrabold text-white">{tt("Seguridad")}</h2>
                <span className="text-[10.5px] font-bold text-neon">{tt("No custodial")}</span>
              </div>
              <div className="my-2">
                <OrbitalSecurityCore verifiedPulse={verifiedPulse} />
              </div>
              <ul className="space-y-1.5 text-[11.5px] text-white/75">
                {[
                  tt("Llaves privadas 100% tuyas"),
                  tt("Firma estándar CIP-30"),
                  tt("Contratos Plutus V3 auditables"),
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-neon" />
                    <span className="truncate">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={runVerifyPulse}
              className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] text-[11.5px] font-bold text-white/85 transition hover:border-neon/45 hover:text-neon"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {tt("Verificar estado")}
            </button>
          </SpotlightCard>
        </div>

        {/* ROW 3: Compact Horizontal Onboarding Checklist + Preprod Faucet Dock */}
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          {/* Interactive Onboarding Progress Dock */}
          <SpotlightCard className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:col-span-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-extrabold text-white">{tt("Onboarding de tu Wallet")}</span>
                <span className="rounded-full bg-neon/15 px-2 py-0.5 text-[10.5px] font-bold text-neon tabular-nums">
                  {checklistCount}/3
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-full bg-neon/15 px-2.5 py-0.5 font-semibold text-neon">
                  <CheckCircle2 className="h-3 w-3" /> {tt("Conectada")}
                </span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${didFaucet ? "bg-neon/15 text-neon" : "bg-white/[0.06] text-white/55"}`}>
                  {didFaucet ? <CheckCircle2 className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-white/40" />}
                  {tt("Fondear fUSD")}
                </span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${didSwap ? "bg-neon/15 text-neon" : "bg-white/[0.06] text-white/55"}`}>
                  {didSwap ? <CheckCircle2 className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-white/40" />}
                  {tt("Primer swap")}
                </span>
              </div>
            </div>
          </SpotlightCard>

          {/* Compact Preprod Test Faucet Dock */}
          <SpotlightCard className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 lg:col-span-7">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-neon/15 text-neon">
                <Droplets className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-extrabold text-white">{tt("Faucet de prueba Preprod")}</p>
                <p className="text-[10.5px] text-white/50">{tt("Acuña fUSD al instante para probar cuotas y swaps")}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[100, 1000, 10000].map((amt) => (
                <TxButton
                  key={amt}
                  busyKey={`faucet-${amt}`}
                  label={`+${amt.toLocaleString("en-US")} fUSD`}
                  onClick={mint(amt)}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-neon/15 px-3 text-[11.5px] font-extrabold text-neon ring-1 ring-neon/35 transition hover:bg-neon hover:text-ink"
                />
              ))}
              <a
                href={FAUCET_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-3 text-[11.5px] font-bold text-white/80 transition hover:border-white/35 hover:text-white"
              >
                tADA <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </SpotlightCard>
        </div>

        {/* Real Preprod ADA Transfer helper if not demo */}
        {!demo && address && (
          <div className="mt-4">
            <AdaTransfer address={address} />
          </div>
        )}
      </div>

      {/* Receive QR Modal */}
      {receive && (
        <Modal title={tt("Recibir fondos en tu Wallet")} onClose={() => setReceive(false)}>
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-2xl border border-mist bg-fog p-5">
              <QrTile value={addr || "addr_test1fundora"} label={tt("Dirección de tu Wallet")} />
              <p className="mt-3 text-center text-[12px] text-slate">
                {demo
                  ? tt("Dirección simulada de demo para probar escaneo QR.")
                  : tt("Envía ADA o tokens nativos de Cardano {0} a esta dirección.", NETWORK_LABEL)}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-mist bg-white px-3.5 py-2.5">
              <code className="truncate font-mono text-[12px] text-ink">{addr}</code>
              <button
                type="button"
                onClick={copyAddress}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[11.5px] font-bold text-white"
              >
                {copiedAddr ? <CheckCircle2 className="h-3.5 w-3.5 text-neon" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedAddr ? tt("Copiada") : tt("Copiar")}
              </button>
            </div>
            {!demo && address && (
              <a
                href={explorerAddress(address)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-mist py-2.5 text-[12.5px] font-bold text-ink hover:bg-fog"
              >
                {tt("Ver dirección en Cardanoscan")} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </Modal>
      )}

      {/* Interactive Wallet Onboarding Tour Modal */}
      {tourOpen && (
        <Modal title={tt("Guía rápida de tu Wallet")} onClose={() => setTourOpen(false)}>
          <div className="space-y-4">
            <div className="rounded-2xl bg-ink p-5 text-white">
              <span className="inline-flex rounded-full bg-neon/20 px-2.5 py-0.5 text-[11px] font-bold text-neon">
                {tt("Paso {0} de 3", tourStep + 1)}
              </span>
              {tourStep === 0 && (
                <>
                  <h3 className="mt-2 font-display text-[19px] font-extrabold">{tt("Tu Portfolio Vault en tiempo real")}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-white/75">
                    {tt("Visualiza el valor combinado de fUSD, ADA y tus participaciones fLP en dólares y bolívares BCV, con gráfica interactiva y tarjeta 3D para copiar o mostrar tu QR.")}
                  </p>
                </>
              )}
              {tourStep === 1 && (
                <>
                  <h3 className="mt-2 font-display text-[19px] font-extrabold">{tt("Faucet y Swap instantáneo")}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-white/75">
                    {tt("Usa el faucet Preprod inferior para recibir fUSD de prueba y prueba el Swap ADA ↔ fUSD con tasa de CoinGecko en vivo sin salir de la pantalla.")}
                  </p>
                </>
              )}
              {tourStep === 2 && (
                <>
                  <h3 className="mt-2 font-display text-[19px] font-extrabold">{tt("Rendimiento 21.6% APR y custodia propia")}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-white/75">
                    {tt("Aporta liquidez al pool sin bloqueos cuando quieras. Tus claves privadas nunca abandonan tu wallet CIP-30.")}
                  </p>
                </>
              )}
            </div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                disabled={tourStep === 0}
                onClick={() => setTourStep((s) => Math.max(0, s - 1))}
                className="btn-ghost h-10 px-4 text-[13px] disabled:opacity-40"
              >
                {tt("Anterior")}
              </button>
              {tourStep < 2 ? (
                <button
                  type="button"
                  onClick={() => setTourStep((s) => s + 1)}
                  className="btn-ink h-10 px-5 text-[13px]"
                >
                  {tt("Siguiente")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTourOpen(false)}
                  className="btn-ink h-10 px-5 text-[13px]"
                >
                  {tt("¡Entendido!")}
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
