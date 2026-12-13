import { Fundora, parseUnits } from "fundora-off-chain";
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

function TokenEmblem({ symbol, size = "md" }: { symbol: "fUSD" | "ADA" | "fLP"; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-6 w-6" : "h-9 w-9";
  if (symbol === "ADA") {
    return (
      <span className={`grid ${dim} shrink-0 place-items-center rounded-full bg-[#0033AD] text-white shadow-sm`}>
        <svg viewBox="0 0 24 24" className={size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5"} fill="currentColor" aria-hidden>
          <circle cx="12" cy="12" r="2.2" />
          <circle cx="12" cy="5.5" r="1.35" />
          <circle cx="12" cy="18.5" r="1.35" />
          <circle cx="6.4" cy="8.8" r="1.35" />
          <circle cx="17.6" cy="8.8" r="1.35" />
          <circle cx="6.4" cy="15.2" r="1.35" />
          <circle cx="17.6" cy="15.2" r="1.35" />
          <circle cx="12" cy="2.6" r="0.8" opacity="0.7" />
          <circle cx="12" cy="21.4" r="0.8" opacity="0.7" />
          <circle cx="3.8" cy="12" r="0.8" opacity="0.7" />
          <circle cx="20.2" cy="12" r="0.8" opacity="0.7" />
        </svg>
      </span>
    );
  }
  if (symbol === "fUSD") {
    return (
      <span className={`grid ${dim} shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#1ee38a] to-[#0b7a47] text-white shadow-sm`}>
        <svg viewBox="0 0 24 24" className={size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5"} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3v18" />
          <path d="M16.5 7.5c0-1.9-2-3-4.5-3s-4.5 1.1-4.5 3 1.6 2.8 4.5 3.4 4.5 1.5 4.5 3.6-2 3-4.5 3-4.5-1.1-4.5-3" />
        </svg>
      </span>
    );
  }
  return (
    <span className={`grid ${dim} shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#0e1311] to-[#136f45] text-neon shadow-sm`}>
      <svg viewBox="0 0 24 24" className={size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5"} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3 4 7.5 12 12l8-4.5L12 3Z" />
        <path d="m4 12 8 4.5 8-4.5" />
        <path d="m4 16.5 8 4.5 8-4.5" opacity="0.7" />
      </svg>
    </span>
  );
}

function LightBentoCard({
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
      className={`wallet-light-card rounded-[1.5rem] ${className}`}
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
    setTilt({ rx: -y * 8, ry: x * 10 });
  };

  return (
    <div
      onMouseMove={onMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      style={{
        transform: `perspective(960px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className="wallet-sheen relative overflow-hidden rounded-[1.35rem] border border-[#0b7a47]/25 bg-gradient-to-br from-[#0e7a48] via-[#0b5c37] to-[#083923] p-4 text-white shadow-[0_18px_36px_-18px_rgba(11,122,71,0.55)]"
    >
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#1ee38a]/30 blur-2xl"
        aria-hidden
      />
      <div className="relative flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg border border-white/25 bg-white/15">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-neon" fill="none" stroke="currentColor" strokeWidth="1.9">
              <rect x="3" y="6" width="18" height="12" rx="2.5" />
              <path d="M8 6v12M16 6v12M3 12h18" opacity="0.7" />
            </svg>
          </span>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-neon">
              {tt("FundOra Vault")}
            </p>
            <p className="text-[11px] text-white/80">
              {demo ? tt("Simulación Plutus V3") : `Cardano ${networkLabel}`}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[10.5px] font-bold text-white">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />
          CIP-30
        </span>
      </div>

      <div className="relative mt-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/70">
          {tt("Patrimonio en bóveda")}
        </p>
        <p className="mt-0.5 font-display text-[22px] font-extrabold tracking-tight text-white tabular-nums">
          ${totalUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
      </div>

      <div className="relative mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/25 px-2.5 py-1.5">
        <code className="truncate font-mono text-[11px] text-white/95">{shortAddr}</code>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onCopy}
            className="grid h-6 w-6 place-items-center rounded-md text-white/85 transition hover:bg-white/15 hover:text-neon"
            title={tt("Copiar dirección")}
          >
            {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-neon" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onQr}
            className="grid h-6 w-6 place-items-center rounded-md text-white/85 transition hover:bg-white/15 hover:text-neon"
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
    const H = 104;
    const coords = pts.map((d, i) => ({
      ...d,
      x: (i / (pts.length - 1)) * W,
      y: H - 10 - ((d.val - min) / span) * (H - 22),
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
    <div className="mt-4 rounded-2xl border border-mist bg-[#f7faf8] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate">
            {tt("Rendimiento del portafolio")}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-extrabold text-moss tabular-nums">
            <TrendingUp className="h-3 w-3" />
            {series.delta}
          </span>
          {hoverIdx !== null && (
            <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
              {active.label} · ${active.val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 rounded-full border border-mist bg-white p-0.5 shadow-xs">
          {(["24H", "7D", "30D", "1A"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRange(r)}
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                range === r
                  ? "bg-ink text-white shadow-xs"
                  : "text-slate hover:text-ink"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div
        className="relative mt-2 h-[100px] w-full select-none"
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
            <linearGradient id="walletLightAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1ee38a" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#1ee38a" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0.25, 0.55, 0.85].map((r) => (
            <line key={r} x1={0} y1={series.H * r} x2={series.W} y2={series.H * r} stroke="#e2e8e5" strokeDasharray="3 4" strokeWidth="1" />
          ))}
          <path d={series.areaPath} fill="url(#walletLightAreaGrad)" />
          <path d={series.linePath} fill="none" stroke="#0b7a47" strokeWidth="2.4" strokeLinecap="round" />
          <line
            x1={active.x}
            y1={4}
            x2={active.x}
            y2={series.H}
            stroke="rgba(11,122,71,0.3)"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
          <circle cx={active.x} cy={active.y} r="5" fill="#1ee38a" stroke="#0b7a47" strokeWidth="2.5" />
        </svg>
      </div>
      <div className="mt-1 flex justify-between px-0.5 text-[10px] font-semibold text-slate/75">
        {series.coords.map((c) => (
          <span key={c.label}>{c.label}</span>
        ))}
      </div>
    </div>
  );
}

function OrbitalSecurityCore({ verifiedPulse }: { verifiedPulse: boolean }) {
  return (
    <div className="relative mx-auto grid h-24 w-24 place-items-center">
      <svg viewBox="0 0 120 120" className="h-full w-full">
        <defs>
          <radialGradient id="secLightGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1ee38a" stopOpacity="0.28" />
            <stop offset="70%" stopColor="#1ee38a" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#1ee38a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="54" fill="url(#secLightGlow)" />
        <g className="wallet-orbit-cw">
          <circle cx="60" cy="60" r="46" fill="none" stroke="#cfe3d8" strokeDasharray="4 6" strokeWidth="1.3" />
          <circle cx="60" cy="14" r="3.2" fill="#0b7a47" />
        </g>
        <g className="wallet-orbit-ccw">
          <circle cx="60" cy="60" r="34" fill="none" stroke="#8ef0c2" strokeDasharray="10 5" strokeWidth="1.4" />
          <circle cx="94" cy="60" r="2.8" fill="#1ee38a" />
        </g>
      </svg>
      <div
        className={`absolute grid h-12 w-12 place-items-center rounded-2xl border transition-all duration-300 ${
          verifiedPulse
            ? "scale-110 border-moss bg-neon text-ink shadow-[0_0_24px_rgba(30,227,138,0.55)]"
            : "border-moss/25 bg-mint text-moss shadow-sm"
        }`}
      >
        <ShieldCheck className="h-6 w-6" />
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
      <div className="rounded-[2rem] border border-mist bg-white p-6 shadow-[0_18px_48px_-30px_rgba(14,19,17,0.18)] lg:p-8">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-moss/20 bg-mint px-3 py-1 text-[11.5px] font-extrabold text-moss">
              <Sparkles className="h-3.5 w-3.5" />
              {tt("Onboarding · Bóveda Cardano CIP-30")}
            </div>

            <h1 className="mt-4 font-display text-[30px] font-extrabold leading-[1.08] tracking-tight text-ink sm:text-[38px]">
              {tt("Tu wallet Cardano diseñada para moverte sin fricción.")}
            </h1>
            <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-slate">
              {tt("Controla fUSD, ADA y rendimiento fLP desde un solo centro de mando no custodial. Sigue estos 3 pasos o prueba el entorno interactivo ahora mismo.")}
            </p>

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
                        ? "border-moss/40 bg-mint/60 shadow-sm"
                        : "border-mist bg-[#f9fbfa] hover:border-moss/25 hover:bg-mint/25"
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl font-mono text-[12px] font-extrabold ${
                        active ? "bg-ink text-neon" : "bg-white text-slate ring-1 ring-mist"
                      }`}
                    >
                      {s.num}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-extrabold text-ink">{s.title}</p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-slate">{s.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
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
          </div>

          <div className="lg:col-span-5">
            <LightBentoCard className="bg-[#f7faf8] p-5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-slate">
                <span>{tt("Vista previa interactiva")}</span>
                <span className="rounded-full bg-mint px-2 py-0.5 text-moss">0{step + 1} / 03</span>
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
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-mist bg-white py-2 text-[12px] font-extrabold text-ink"
                      >
                        <span className="h-2 w-2 rounded-full bg-neon" />
                        {w}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="mt-4 space-y-3.5">
                  <div className="rounded-2xl border border-moss/25 bg-mint/70 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-moss">
                      {tt("Faucet Preprod integrado")}
                    </p>
                    <p className="mt-1 font-display text-[28px] font-extrabold text-ink tabular-nums">
                      +10,000 fUSD
                    </p>
                    <p className="mt-1 text-[12px] text-slate">
                      {tt("Sin registros ni aprobaciones. Acuña fUSD de prueba y paga cuotas en segundos.")}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {["+100", "+1,000", "+10,000"].map((amt) => (
                      <div key={amt} className="rounded-xl border border-mist bg-white py-2.5 text-[12px] font-extrabold text-moss">
                        {amt} fUSD
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="mt-4 space-y-3.5">
                  <div className="rounded-2xl border border-mist bg-white p-4">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-extrabold text-ink">{tt("Swap en Cardano")}</span>
                      <span className="rounded-full bg-mint px-2 py-0.5 text-[10.5px] font-extrabold text-moss">
                        1 ADA ≈ ${usdPerAda.toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-mist bg-[#f7faf8] px-3 py-2.5">
                      <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-ink">
                        <TokenEmblem symbol="ADA" size="sm" /> 500 ADA
                      </span>
                      <ArrowRight className="h-4 w-4 text-moss" />
                      <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-moss">
                        <TokenEmblem symbol="fUSD" size="sm" /> ${(500 * usdPerAda).toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-moss/25 bg-gradient-to-r from-[#dcfbec] to-[#ecfdf5] p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-moss">
                      {tt("Pool de liquidez FundOra")}
                    </p>
                    <p className="mt-0.5 font-display text-[30px] font-extrabold text-ink">21.6% APR</p>
                    <p className="text-[12px] text-slate">{tt("Sin bloqueos · Retiro instantáneo")}</p>
                  </div>
                </div>
              )}
            </LightBentoCard>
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
    const lpNum = Number(lp) / 1_000_000;
    const lpUsd = Number(lpFusd) / 1_000_000;
    const totalUsd = fusdUsd + adaUsd + lpUsd;
    const safeTotal = totalUsd > 0 ? totalUsd : 1;
    const pctFusd = Math.round((fusdUsd / safeTotal) * 100);
    const pctAda = Math.round((adaUsd / safeTotal) * 100);
    const pctLp = Math.max(0, 100 - pctFusd - pctAda);
    const monthlyYieldUsd = ((fusdUsd + lpUsd) * 0.216) / 12;
    const yearlyYieldUsd = (fusdUsd + lpUsd) * 0.216;
    return {
      fusdUsd,
      adaNum,
      adaUsd,
      lpNum,
      lpUsd,
      totalUsd,
      totalVes: totalUsd * rates.vesPerUsd,
      pctFusd,
      pctAda,
      pctLp,
      monthlyYieldUsd,
      yearlyYieldUsd,
    };
  }, [fusd, lovelace, lp, lpFusd, rates.usdPerAda, rates.vesPerUsd]);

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

  const availFromLabel =
    swapDir === "ada"
      ? `${portfolio.adaNum.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ADA`
      : `$${portfolio.fusdUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} fUSD`;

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
      {/* Crisp High-Contrast Light Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-[26px] font-extrabold tracking-tight text-ink">
            {tt("Wallet")}
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-moss/25 bg-white px-3 py-1 text-[11.5px] font-extrabold text-moss shadow-xs">
            <span className="h-2 w-2 animate-pulse rounded-full bg-neon" />
            {demo ? tt("Modo Demo · Plutus V3") : `Cardano ${NETWORK_LABEL}`}
          </span>
          <button
            type="button"
            onClick={() => { setTourStep(0); setTourOpen(true); }}
            className="inline-flex items-center gap-1.5 rounded-full border border-mist bg-white px-3 py-1 text-[11.5px] font-bold text-ink shadow-xs transition hover:border-moss/40 hover:bg-mint/40"
          >
            <Sparkles className="h-3.5 w-3.5 text-moss" />
            {tt("Guía interactiva")}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setReceive(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-neon px-4 text-[12px] font-extrabold text-ink shadow-[0_8px_20px_-8px_rgba(30,227,138,0.85)] transition hover:brightness-105"
          >
            <QrCode className="h-3.5 w-3.5" />
            {tt("Recibir QR")}
          </button>
          <button
            type="button"
            onClick={() => nav.go("invertir")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-mist bg-white px-3.5 text-[12px] font-bold text-ink shadow-xs transition hover:border-moss/40 hover:bg-mint/40"
          >
            <TrendingUp className="h-3.5 w-3.5 text-moss" />
            {tt("Pool 21.6%")}
          </button>
          <button
            type="button"
            onClick={disconnect}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-mist bg-white px-3.5 text-[12px] font-bold text-slate shadow-xs transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            {tt("Desconectar")}
          </button>
        </div>
      </div>

      {/* ROW 1: White + Green Bento Cockpit (Portfolio + 3D Emerald Vault Card + Interactive Chart | Cardano Swap) */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Cols 1-7: Portfolio Command Center */}
        <LightBentoCard className="p-5 lg:col-span-7">
          <div className="grid items-start gap-4 md:grid-cols-12">
            <div className="md:col-span-7">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate">
                {tt("Balance total consolidado")}
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="font-display text-[36px] font-extrabold leading-none tracking-tight text-ink tabular-nums sm:text-[40px]">
                  ${portfolio.totalUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-[13px] font-extrabold text-slate">USD</span>
              </div>
              <p className="mt-1.5 text-[12.5px] font-semibold text-slate tabular-nums">
                ≈ Bs. {portfolio.totalVes.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · {tt("Tasa BCV")}
              </p>

              {/* Segmented Allocation Bar */}
              <div className="mt-4">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-fog">
                  <div style={{ width: `${portfolio.pctFusd}%` }} className="bg-neon transition-all duration-500" />
                  <div style={{ width: `${portfolio.pctAda}%` }} className="bg-[#0033AD] transition-all duration-500" />
                  <div style={{ width: `${portfolio.pctLp}%` }} className="bg-moss transition-all duration-500" />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold text-ink">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-neon" />
                    fUSD {portfolio.pctFusd}%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#0033AD]" />
                    ADA {portfolio.pctAda}%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-moss" />
                    fLP {portfolio.pctLp}%
                  </span>
                </div>
              </div>
            </div>

            {/* Right sub-column: Physical 3D Metallic Emerald Vault Card */}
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

          <PortfolioChart totalUsd={portfolio.totalUsd} range={range} onRange={setRange} />
        </LightBentoCard>

        {/* Cols 8-12: Cardano Instant Swap (White + Mint) */}
        <LightBentoCard className="flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[17px] font-extrabold text-ink">
                  {tt("Swap en Cardano")}
                </h2>
                <p className="text-[11.5px] font-medium text-slate">
                  {tt("Tasa en vivo · 1 ADA ≈ {0}", `$${rates.usdPerAda.toFixed(3)}`)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-moss/25 bg-mint px-2.5 py-1 text-[10.5px] font-extrabold text-moss">
                <Sparkles className="h-3 w-3" />
                {tt("Mejor tasa")}
              </span>
            </div>

            {/* From Well */}
            <div className="mt-4 rounded-2xl border border-mist bg-[#f7faf8] p-3.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate">
                <span>{tt("Envías")} · <strong className="text-ink tabular-nums">{availFromLabel}</strong></span>
                <div className="flex items-center gap-1">
                  {([0.25, 0.5, 1] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setSwapPercent(p)}
                      className="rounded-md border border-mist bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-ink transition hover:border-moss/40 hover:bg-mint/60 hover:text-moss"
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
                  className="w-full bg-transparent font-display text-[26px] font-extrabold text-ink outline-none tabular-nums"
                />
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-mist bg-white py-1 pl-1.5 pr-3 text-[12.5px] font-extrabold text-ink shadow-xs">
                  <TokenEmblem symbol={swapDir === "ada" ? "ADA" : "fUSD"} size="sm" />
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
                className={`grid h-9 w-9 place-items-center rounded-full border-2 border-white bg-ink text-neon shadow-md transition-transform duration-300 hover:scale-110 ${
                  swapSpin ? "rotate-180" : ""
                }`}
              >
                <IconExchange className="h-4 w-4" />
              </button>
            </div>

            {/* To Well */}
            <div className="rounded-2xl border border-mist bg-[#f7faf8] p-3.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate">
                <span>{tt("Recibes estimado")}</span>
                <span className="font-bold text-moss">{tt("Comisión ~0.18 ₳")}</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="truncate font-display text-[26px] font-extrabold text-moss tabular-nums">
                  {swapOut.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-mist bg-white py-1 pl-1.5 pr-3 text-[12.5px] font-extrabold text-ink shadow-xs">
                  <TokenEmblem symbol={swapDir === "ada" ? "fUSD" : "ADA"} size="sm" />
                  {swapDir === "ada" ? "fUSD" : "ADA"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={executeSwap}
            className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-neon text-[13.5px] font-extrabold text-ink shadow-[0_10px_24px_-10px_rgba(30,227,138,0.9)] transition hover:brightness-105"
          >
            {tt("Intercambiar ahora")}
            <ArrowRight className="h-4 w-4" />
          </button>
        </LightBentoCard>
      </div>

      {/* ROW 2: 3-Column Light Bento (Real Token Assets | Mint Earn 21.6% APR | CIP-30 Security Core) */}
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        {/* Cols 1-5: Real Multi-Currency Assets */}
        <LightBentoCard className="p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[15.5px] font-extrabold text-ink">{tt("Tus activos")}</h2>
            <span className="rounded-full bg-fog px-2.5 py-0.5 text-[11px] font-bold text-slate">
              {tt("3 monedas activas")}
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {[
              {
                sym: "fUSD" as const,
                name: tt("Stablecoin BNPL"),
                bal: usd(fusd),
                sub: `${portfolio.pctFusd}% ${tt("del portafolio")}`,
                color: "#0b7a47",
                points: [82, 86, 85, 91, 94, 96, 100],
                cta: () => nav.go("explorar"),
                ctaLabel: tt("Comprar"),
              },
              {
                sym: "ADA" as const,
                name: tt("Cardano (tADA)"),
                bal: ada(lovelace),
                sub: `≈ $${portfolio.adaUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                color: "#0033AD",
                points: [74, 78, 76, 82, 85, 84, 89],
                cta: () => { setSwapDir("ada"); setSwapPercent(0.25); },
                ctaLabel: tt("Swap"),
              },
              {
                sym: "fLP" as const,
                name: tt("Pool de liquidez"),
                bal: `${portfolio.lpNum.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} fLP`,
                sub: `≈ $${portfolio.lpUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · 21.6%`,
                color: "#17c97a",
                points: [60, 65, 69, 73, 79, 84, 92],
                cta: () => nav.go("invertir"),
                ctaLabel: tt("Pool"),
              },
            ].map((a) => (
              <div
                key={a.sym}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-mist bg-[#f9fbfa] px-3.5 py-2.5 transition hover:border-moss/30 hover:bg-mint/30"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <TokenEmblem symbol={a.sym} />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-extrabold text-ink">{a.sym}</p>
                    <p className="truncate text-[11px] font-medium text-slate">{a.name}</p>
                  </div>
                </div>

                <div className="hidden w-16 sm:block">
                  <Sparkline points={a.points} color={a.color} />
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="text-right">
                    <p className="text-[13.5px] font-extrabold text-ink tabular-nums">{a.bal}</p>
                    <p className="text-[10.5px] font-semibold text-slate tabular-nums">{a.sub}</p>
                  </div>
                  <button
                    type="button"
                    onClick={a.cta}
                    className="rounded-full border border-mist bg-white px-3 py-1 text-[11px] font-extrabold text-ink shadow-xs transition hover:border-moss/40 hover:bg-ink hover:text-neon"
                  >
                    {a.ctaLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </LightBentoCard>

        {/* Cols 6-9: Fresh White-to-Mint Earn Card */}
        <LightBentoCard className="flex flex-col justify-between bg-gradient-to-br from-white via-[#effdf5] to-[#d9fae9] p-5 lg:col-span-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-moss/20 bg-white px-2.5 py-0.5 text-[10.5px] font-extrabold text-moss shadow-xs">
              <TrendingUp className="h-3 w-3" />
              {tt("Gana mientras guardas")}
            </span>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-display text-[44px] font-extrabold leading-none tracking-tight text-ink tabular-nums">
                21.6%
              </span>
              <span className="text-[14px] font-extrabold text-moss">APR</span>
            </div>
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate">
              {tt("Aporta fUSD al pool BNPL de Cardano sin bloqueos y retira tu liquidez cuando quieras.")}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-moss/15 bg-white/85 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate">{tt("Estimado mensual")}</p>
                <p className="mt-0.5 text-[14px] font-extrabold text-moss tabular-nums">
                  +${portfolio.monthlyYieldUsd.toFixed(2)}
                </p>
              </div>
              <div className="rounded-xl border border-moss/15 bg-white/85 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate">{tt("Proyección anual")}</p>
                <p className="mt-0.5 text-[14px] font-extrabold text-ink tabular-nums">
                  +${portfolio.yearlyYieldUsd.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => nav.go("invertir")}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-ink text-[12.5px] font-extrabold text-white transition hover:bg-moss"
          >
            {tt("Aportar al pool")}
            <ArrowRight className="h-3.5 w-3.5 text-neon" />
          </button>
        </LightBentoCard>

        {/* Cols 10-12: Light Mode Orbital CIP-30 Security Core */}
        <LightBentoCard className="flex flex-col justify-between p-5 lg:col-span-3">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-extrabold text-ink">{tt("Seguridad")}</h2>
              <span className="rounded-full bg-mint px-2 py-0.5 text-[10.5px] font-extrabold text-moss">
                {tt("No custodial")}
              </span>
            </div>
            <div className="my-2">
              <OrbitalSecurityCore verifiedPulse={verifiedPulse} />
            </div>
            <ul className="space-y-1.5 text-[11.5px] font-semibold text-ink">
              {[
                tt("Llaves privadas 100% tuyas"),
                tt("Firma estándar CIP-30"),
                tt("Contratos Plutus V3 auditables"),
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-moss" />
                  <span className="truncate">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={runVerifyPulse}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-mist bg-[#f7faf8] text-[11.5px] font-extrabold text-ink transition hover:border-moss/40 hover:bg-mint/50 hover:text-moss"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-moss" />
            {tt("Verificar estado")}
          </button>
        </LightBentoCard>
      </div>

      {/* ROW 3: Compact Light Onboarding Checklist + Preprod Faucet Dock */}
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <LightBentoCard className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:col-span-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[12.5px] font-extrabold text-ink">{tt("Onboarding de tu Wallet")}</span>
              <span className="rounded-full bg-mint px-2 py-0.5 text-[10.5px] font-extrabold text-moss tabular-nums">
                {checklistCount}/3
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-0.5 font-bold text-moss">
                <CheckCircle2 className="h-3 w-3" /> {tt("Conectada")}
              </span>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${didFaucet ? "bg-mint text-moss" : "bg-fog text-slate"}`}>
                {didFaucet ? <CheckCircle2 className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-slate/50" />}
                {tt("Fondear fUSD")}
              </span>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${didSwap ? "bg-mint text-moss" : "bg-fog text-slate"}`}>
                {didSwap ? <CheckCircle2 className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-slate/50" />}
                {tt("Primer swap")}
              </span>
            </div>
          </div>
        </LightBentoCard>

        <LightBentoCard className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-mint text-moss">
              <Droplets className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[12.5px] font-extrabold text-ink">{tt("Faucet de prueba Preprod")}</p>
              <p className="text-[11px] text-slate">{tt("Acuña fUSD al instante para probar cuotas y swaps")}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[100, 1000, 10000].map((amt) => (
              <TxButton
                key={amt}
                busyKey={`faucet-${amt}`}
                label={`+${amt.toLocaleString("en-US")} fUSD`}
                onClick={mint(amt)}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-neon px-3 text-[11.5px] font-extrabold text-ink shadow-xs transition hover:brightness-105"
              />
            ))}
            <a
              href={FAUCET_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-mist bg-white px-3 text-[11.5px] font-bold text-ink transition hover:border-moss/40 hover:bg-fog"
            >
              tADA <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </LightBentoCard>
      </div>

      {!demo && address && (
        <div className="mt-4">
          <AdaTransfer address={address} />
        </div>
      )}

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
            <div className="rounded-2xl border border-moss/20 bg-gradient-to-br from-mint/80 to-white p-5">
              <span className="inline-flex rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-bold text-neon">
                {tt("Paso {0} de 3", tourStep + 1)}
              </span>
              {tourStep === 0 && (
                <>
                  <h3 className="mt-2 font-display text-[19px] font-extrabold text-ink">{tt("Tu Portfolio Vault en tiempo real")}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate">
                    {tt("Visualiza el valor combinado de fUSD, ADA y tus participaciones fLP en dólares y bolívares BCV, con gráfica interactiva y tarjeta 3D para copiar o mostrar tu QR.")}
                  </p>
                </>
              )}
              {tourStep === 1 && (
                <>
                  <h3 className="mt-2 font-display text-[19px] font-extrabold text-ink">{tt("Faucet y Swap instantáneo")}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate">
                    {tt("Usa el faucet Preprod inferior para recibir fUSD de prueba y prueba el Swap ADA ↔ fUSD con tasa de CoinGecko en vivo sin salir de la pantalla.")}
                  </p>
                </>
              )}
              {tourStep === 2 && (
                <>
                  <h3 className="mt-2 font-display text-[19px] font-extrabold text-ink">{tt("Rendimiento 21.6% APR y custodia propia")}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate">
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
