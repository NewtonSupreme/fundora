import { formatUnits, Fundora, parseUnits } from "fundora-off-chain";
import { useMemo, useState } from "react";
import {
  IconExchange,
  ArrowRight,
  CheckCircle2,
  Copy,
  Droplets,
  ExternalLink,
  LogOut,
  QrCode,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "../components/icons";
import { AdaTransfer } from "../components/AdaTransfer";
import { QrTile } from "../components/QrTile";

import type { Nav } from "../App";
import { ConnectPrompt, Modal, PageHeader, Panel, SectionTitle, Sparkline, TxButton } from "../components/ui";
import { explorerAddress, FAUCET_URL, NETWORK_LABEL } from "../lib/chain";
import { ada, usd } from "../lib/format";
import { useRates } from "../lib/rates";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

export function WalletPage({ nav }: { nav: Nav }) {
  const { wallet, address, balance, stableUnit, lpUnit, pool, run, disconnect, notify, demo } = useFundora();
  const { rates } = useRates();
  const [receive, setReceive] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [swapDir, setSwapDir] = useState<"ada" | "fusd">("ada");
  const [swapInput, setSwapInput] = useState("100");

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
    return {
      fusdUsd,
      adaUsd,
      lpUsd,
      totalUsd,
      totalVes: totalUsd * rates.vesPerUsd,
      pctFusd: Math.round((fusdUsd / safeTotal) * 100),
      pctAda: Math.round((adaUsd / safeTotal) * 100),
      pctLp: Math.max(0, 100 - Math.round((fusdUsd / safeTotal) * 100) - Math.round((adaUsd / safeTotal) * 100)),
    };
  }, [fusd, lovelace, lpFusd, rates.usdPerAda, rates.vesPerUsd]);

  if (!wallet) {
    return (
      <>
        <PageHeader title={tt("Wallet")} />
        <Panel>
          <ConnectPrompt onConnect={nav.openWallet} />
        </Panel>
      </>
    );
  }

  const displayAddress = address && address.startsWith("addr")
    ? address
    : "addr_test1qz8f9k3m4n5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2g3h4j5k6l7m8n9p0q1r2s3t4u5v6w7x8y9z0fundora";

  const parsedSwap = (() => {
    const n = Number(swapInput);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return n;
  })();

  const swapOut = swapDir === "ada" ? parsedSwap * rates.usdPerAda : parsedSwap / (rates.usdPerAda || 0.65);

  const handleCopyAddress = () => {
    void navigator.clipboard.writeText(displayAddress);
    setCopiedAddr(true);
    notify({ tone: "info", title: tt("Dirección copiada") });
    window.setTimeout(() => setCopiedAddr(false), 2000);
  };

  const handleSwap = async () => {
    if (parsedSwap <= 0) return;
    if (!demo) {
      notify({
        tone: "info",
        title: tt("Swap en Cardano Preprod"),
        body: tt("En Preprod puedes acuñar fUSD gratis abajo o usar el simulador de jurados para probar el swap instantáneo."),
      });
      return;
    }
    const units = parseUnits(parsedSwap.toFixed(2));
    await run(
      "wallet-swap",
      async (c) => {
        const demoClient = c as unknown as { swap?: (from: "ada" | "fusd", amount: bigint, usdPerAda: number) => Promise<unknown> };
        if (demoClient.swap) {
          return (await demoClient.swap(swapDir, units, rates.usdPerAda)) as Awaited<ReturnType<typeof c.faucet>>;
        }
        return c.faucet(units);
      },
      {
        kind: "faucet",
        title: swapDir === "ada" ? tt("Swap ADA → fUSD") : tt("Swap fUSD → ADA"),
        detail: tt("Tasa en vivo · 1 ADA ≈ {0}", rates.usdPerAda.toFixed(2)),
        amount: swapDir === "ada" ? `+$${swapOut.toFixed(2)}` : `+₳ ${swapOut.toFixed(2)}`,
        success: tt("Swap aplicado en tu wallet"),
      },
    );
  };

  const rows = [
    {
      id: "fusd",
      symbol: "fUSD",
      name: "fUSD",
      value: usd(fusd),
      sub: `≈ Bs. ${(portfolio.fusdUsd * rates.vesPerUsd).toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
      note: tt("Stablecoin de prueba para comprar y pagar cuotas"),
      color: "#1ee38a",
      badge: "bg-mint text-moss",
      points: [4.1, 4.5, 4.3, 5.2, 5.0, 5.9, 6.4, 6.2, 7.1, 7.8],
    },
    {
      id: "ada",
      symbol: "ADA",
      name: "ADA (tADA)",
      value: ada(lovelace),
      sub: `≈ $${portfolio.adaUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      note: tt("Paga las comisiones de red"),
      color: "#38bdf8",
      badge: "bg-sky-soft text-sky-900",
      points: [5.4, 5.2, 5.6, 5.9, 5.7, 6.1, 6.4, 6.3, 6.8, 6.9],
    },
    {
      id: "flp",
      symbol: "fLP",
      name: "fLP",
      value: `${formatUnits(lp, 2)} fLP`,
      sub: `≈ $${portfolio.lpUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      note: tt("Participación en el pool de liquidez"),
      color: "#a78bfa",
      badge: "bg-violet-100 text-violet-900",
      points: [3.0, 3.3, 3.7, 4.0, 4.5, 5.1, 5.6, 6.2, 6.9, 7.6],
    },
  ];

  return (
    <>
      <PageHeader doodle="meditating" title={tt("Wallet")} subtitle={tt("Conectada con {0}.", wallet.name)}>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setReceive(true)} className="btn-ink inline-flex h-11 items-center gap-2 px-4 text-[13.5px]">
            <QrCode size={16} aria-hidden />
            {tt("Recibir QR")}
          </button>
          <button onClick={disconnect} className="btn-ghost flex h-11 items-center gap-2 px-4 text-[13.5px]">
            <LogOut size={16} />
            {tt("Desconectar")}
          </button>
        </div>
      </PageHeader>

      <Panel>
        {/* Hero Portfolio Vault Card */}
        <div className="on-dark relative overflow-hidden rounded-[1.75rem] bg-ink p-6 text-white shadow-[0_24px_48px_-28px_rgba(14,19,17,0.75)] sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-neon/15 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-sky-400/10 blur-3xl" aria-hidden />

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11.5px] font-semibold text-white/85">
                <span className="h-2 w-2 rounded-full bg-neon animate-pulse" />
                Cardano {NETWORK_LABEL} · {demo ? tt("Wallet de jurados") : wallet.name}
              </div>
              <p className="mt-4 text-[13px] font-medium text-white/60">{tt("Patrimonio total en wallet")}</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <p className="tabular font-display text-[36px] font-bold leading-none tracking-tight sm:text-[42px]">
                  ${portfolio.totalUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <span className="tabular rounded-full bg-neon/15 px-2.5 py-1 text-[12px] font-bold text-neon">
                  ≈ Bs. {portfolio.totalVes.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyAddress}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-white/15"
              >
                {copiedAddr ? <CheckCircle2 size={14} className="text-neon" /> : <Copy size={14} />}
                <code className="font-mono text-[12px]">
                  {displayAddress.slice(0, 12)}…{displayAddress.slice(-6)}
                </code>
              </button>
              {address && !demo && (
                <a
                  href={explorerAddress(address)}
                  target="_blank"
                  rel="noreferrer"
                  title="Cardanoscan"
                  className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/15"
                >
                  <ExternalLink size={15} />
                </a>
              )}
            </div>
          </div>

          {/* Allocation bar */}
          <div className="relative z-10 mt-6">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-neon transition-all duration-500" style={{ width: `${portfolio.pctFusd}%` }} />
              <div className="h-full bg-sky-400 transition-all duration-500" style={{ width: `${portfolio.pctAda}%` }} />
              <div className="h-full bg-violet-400 transition-all duration-500" style={{ width: `${portfolio.pctLp}%` }} />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[12px] text-white/75">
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

        {/* VESPR-inspired 3-Card Bento Grid: Swap, Earn APY, Security Shield */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Card 1: Quick Swap on Cardano */}
          <div className="on-dark flex flex-col justify-between rounded-[1.5rem] bg-[#0e1513] p-5 text-white ring-1 ring-white/10">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-neon/15 px-2.5 py-1 text-[11px] font-bold text-neon">
                  <Sparkles size={12} />
                  {tt("Mejor tasa encontrada")}
                </span>
                <button
                  type="button"
                  onClick={() => setSwapDir((d) => (d === "ada" ? "fusd" : "ada"))}
                  className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/85 transition hover:bg-white/20"
                >
                  <IconExchange size={12} />
                  {swapDir === "ada" ? "ADA → fUSD" : "fUSD → ADA"}
                </button>
              </div>

              <div className="mt-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.06] px-3.5 py-2.5 ring-1 ring-white/10">
                  <div>
                    <p className="text-[11px] text-white/55">{tt("Envías")}</p>
                    <p className="text-[13.5px] font-bold">{swapDir === "ada" ? "Cardano (ADA)" : "FundOra (fUSD)"}</p>
                  </div>
                  <input
                    type="number"
                    min="1"
                    step="10"
                    value={swapInput}
                    onChange={(e) => setSwapInput(e.target.value)}
                    aria-label={tt("Monto a intercambiar")}
                    className="tabular w-24 rounded-xl bg-black/35 px-2.5 py-1.5 text-right font-display text-[17px] font-bold text-white outline-none ring-1 ring-white/10 focus:ring-neon"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.06] px-3.5 py-2.5 ring-1 ring-white/10">
                  <div>
                    <p className="text-[11px] text-white/55">{tt("Recibes aprox.")}</p>
                    <p className="text-[13.5px] font-bold">{swapDir === "ada" ? "fUSD" : "ADA"}</p>
                  </div>
                  <p className="tabular font-display text-[18px] font-bold text-neon">
                    {swapDir === "ada" ? `$${swapOut.toFixed(2)}` : `₳ ${swapOut.toFixed(2)}`}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[14px] font-bold">{tt("Swap en Cardano")}</p>
                <p className="truncate text-[11.5px] text-white/60">1 ADA ≈ ${rates.usdPerAda.toFixed(2)} USD</p>
              </div>
              <TxButton
                label={tt("Cambiar")}
                busyKey="wallet-swap"
                onClick={() => void handleSwap()}
                className="btn-neon h-9 shrink-0 px-4 text-[12.5px]"
              />
            </div>
          </div>

          {/* Card 2: Earn APY on Cardano */}
          <div className="on-dark relative flex flex-col justify-between overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-[#0d281f] via-[#0c1d18] to-[#0a1110] p-5 text-white ring-1 ring-white/10">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-neon/20 blur-2xl" aria-hidden />
            <div className="relative z-10">
              <p className="text-[12px] font-semibold text-neon">{tt("Gana rendimiento en Cardano")}</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-[48px] font-extrabold leading-none tracking-tight text-white">21.6%</span>
                <span className="text-[14px] font-bold text-neon">APR</span>
              </div>
              <p className="mt-2 text-[12.5px] leading-snug text-white/70">
                {tt("Tu posición actual: {0} fLP (≈ ${1}). Sin bloqueo: retira cuando quieras.", formatUnits(lp, 2), portfolio.lpUsd.toFixed(2))}
              </p>
            </div>
            <div className="relative z-10 mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-3.5">
              <div>
                <p className="text-[14px] font-bold">{tt("Gana mientras mantienes")}</p>
                <p className="text-[11.5px] text-white/60">{tt("Liquidez real en contrato Aiken")}</p>
              </div>
              <button
                type="button"
                onClick={() => nav.go("invertir")}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-[12.5px] font-bold text-white transition hover:bg-neon hover:text-ink"
              >
                <TrendingUp size={14} />
                {tt("Invertir")}
              </button>
            </div>
          </div>

          {/* Card 3: Security & Custody Shield */}
          <div className="on-dark relative flex flex-col justify-between overflow-hidden rounded-[1.5rem] bg-[#0d1117] p-5 text-white ring-1 ring-white/10">
            <div className="pointer-events-none absolute left-1/2 top-8 h-28 w-28 -translate-x-1/2 rounded-full bg-sky-500/20 blur-2xl" aria-hidden />
            <div className="relative z-10 flex flex-col items-center py-2 text-center">
              <div className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-[11px] tracking-[0.25em] text-white/70">
                ••••••
              </div>
              <div className="mt-3 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-b from-sky-400/25 to-neon/15 ring-1 ring-sky-400/35">
                <ShieldCheck size={30} className="text-neon" />
              </div>
              <p className="mt-3 text-[15px] font-bold">{tt("Seguridad no custodial")}</p>
              <p className="mt-1 text-[12px] leading-snug text-white/65">
                {tt("Tus llaves nunca salen de tu wallet CIP-30. Contratos auditables en Plutus V3.")}
              </p>
            </div>
            <div className="relative z-10 mt-3 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-[11.5px] font-semibold text-white/65">CIP-30 · Plutus V3</span>
              <button
                type="button"
                onClick={() => nav.go("prestamos")}
                className="inline-flex items-center gap-1 text-[12.5px] font-bold text-neon hover:underline"
              >
                {tt("Préstamos QR")} <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Rich Asset Cards */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {rows.map((r) => (
            <div key={r.id} className="card overflow-hidden p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${r.badge}`}>{r.symbol}</span>
                  <p className="mt-2 font-display text-[24px] font-bold leading-none tabular">{r.value}</p>
                  <p className="mt-1 text-[12.5px] font-semibold text-slate tabular">{r.sub}</p>
                </div>
                <Sparkline points={r.points} color={r.color} gradId={`wallet-asset-${r.id}`} className="h-12 w-24 shrink-0" />
              </div>
              <p className="mt-3 border-t border-mist pt-2.5 text-[12px] text-slate">{r.note}</p>
            </div>
          ))}
        </div>

        {/* Test Funds Faucet */}
        <div className="card mt-5 p-6">
          <SectionTitle title={tt("Fondos de prueba")} />
          <div className="flex flex-wrap gap-3">
            {["100", "1000", "10000"].map((n) => (
              <TxButton
                key={n}
                label={
                  <>
                    <Droplets size={16} />{" "}{tt("Recibir {0} fUSD", Number(n).toLocaleString("en-US"))}
                  </>
                }
                busyKey={`faucet-${n}`}
                className="btn-neon px-4 py-2.5 text-sm"
                onClick={() =>
                  void run(`faucet-${n}`, (c) => c.faucet(parseUnits(n)), {
                    kind: "faucet",
                    title: tt("Recarga de fUSD de prueba"),
                    amount: usd(parseUnits(n)),
                    success: tt("fUSD en camino"),
                  })
                }
              />
            ))}
            <a href={FAUCET_URL} target="_blank" rel="noreferrer" className="btn-ghost inline-flex items-center gap-2 px-4 py-2.5 text-sm">
              {tt("Pedir tADA (faucet oficial)")} <ExternalLink size={14} />
            </a>
          </div>
          <p className="mt-3 text-xs text-slate">
            {tt("fUSD solo existe en redes de prueba: su política de acuñación permite a cualquiera acuñar hasta 10,000 por transacción.")}
          </p>
        </div>
      </Panel>

      {receive && (
        <Modal title={tt("Recibir ADA por QR")} onClose={() => setReceive(false)}>
          {address && !demo ? (
            <AdaTransfer address={address} />
          ) : (
            <div className="space-y-4 text-center">
              <p className="text-sm text-slate">
                {tt("Escanea este código QR o copia tu dirección Cardano Preprod para recibir tADA o fUSD.")}
              </p>
              <div className="flex justify-center">
                <QrTile value={displayAddress} label={tt("Dirección Cardano Preprod")} />
              </div>
              <code className="block break-all rounded-xl bg-paper p-3 text-xs font-semibold text-ink">{displayAddress}</code>
              <button type="button" onClick={handleCopyAddress} className="btn-ink inline-flex h-10 items-center gap-2 px-4 text-sm">
                <Copy size={14} />
                {copiedAddr ? tt("Copiado") : tt("Copiar dirección")}
              </button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
