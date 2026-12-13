import { useState } from "react";
import { CheckCircle2, Copy, ExternalLink, FlaskConical, Loader2, QrCode, RotateCcw, Sparkles } from "./icons";
import { QrTile } from "./QrTile";

import { FAUCET_URL, NETWORK } from "../lib/chain";
import { useFundora } from "../lib/store";
import { Modal } from "./ui";
import { tt } from "../i18n";

function WalletCardsIllustration() {
  return (
    <svg viewBox="0 0 96 68" className="h-14 w-20" aria-hidden>
      <g transform="rotate(-14 48 38)">
        <rect x="14" y="10" width="60" height="38" rx="7" fill="#111614" />
        <rect x="20" y="17" width="14" height="3" rx="1.5" fill="#ffffff" opacity="0.35" />
      </g>
      <g transform="rotate(-5 48 38)">
        <rect x="16" y="14" width="60" height="38" rx="7" fill="#e6ece8" stroke="#cfd8d2" strokeWidth="1" />
        <rect x="22" y="21" width="16" height="3" rx="1.5" fill="#0e1311" opacity="0.25" />
      </g>
      <g transform="rotate(4 48 40)">
        <defs>
          <linearGradient id="fundora-card-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1ee38a" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
        <rect x="18" y="20" width="62" height="40" rx="8" fill="url(#fundora-card-grad)" />
        <rect x="25" y="33" width="11" height="8" rx="2" fill="#d9f99d" opacity="0.9" />
        <text x="64" y="35" fill="#0b1f17" fontSize="13" fontWeight="800" fontFamily="system-ui, sans-serif">₳</text>
        <rect x="25" y="48" width="28" height="3" rx="1.5" fill="#0b1f17" opacity="0.35" />
      </g>
    </svg>
  );
}

function LaceLogo() {
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden>
      <defs>
        <linearGradient id="lace-g1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff5f6d" />
          <stop offset="50%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient id="lace-g2" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="14" fill="none" stroke="url(#lace-g1)" strokeWidth="3.5" strokeDasharray="62 18" strokeLinecap="round" />
      <circle cx="20" cy="20" r="9.5" fill="none" stroke="url(#lace-g2)" strokeWidth="3" strokeDasharray="40 16" strokeLinecap="round" />
      <circle cx="20" cy="20" r="4.5" fill="url(#lace-g1)" opacity="0.2" />
    </svg>
  );
}

function EternlLogo() {
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden>
      <defs>
        <linearGradient id="eternl-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="45%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="32" height="32" rx="9" fill="none" stroke="url(#eternl-g)" strokeWidth="3.5" />
      <path d="M14 14h12M14 20h10M14 26h12M14 14v12" fill="none" stroke="url(#eternl-g)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function VesprLogo() {
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden>
      <defs>
        <linearGradient id="vespr-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#091024" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="34" height="34" rx="10" fill="url(#vespr-bg)" />
      <path d="M12.5 15.5L20 25.5L27.5 15.5" fill="none" stroke="#ffffff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const RECOMMENDED_WALLETS = [
  { name: "Lace", href: "https://www.lace.io", Logo: LaceLogo },
  { name: "Eternl", href: "https://eternl.io", Logo: EternlLogo },
  { name: "VESPR", href: "https://vespr.xyz", Logo: VesprLogo },
] as const;

export function WalletModal({ onClose, handoff }: { onClose: () => void; handoff?: string }) {
  const { wallets, refreshWallets, connect, connecting, wallet, enterDemo, exitDemo, demo } = useFundora();
  const [selectedNet, setSelectedNet] = useState<"preprod" | "mainnet">(NETWORK === "mainnet" ? "mainnet" : "preprod");
  const [showHandoff, setShowHandoff] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = handoff ?? new URL(window.location.pathname + "#/wallet", window.location.origin).href;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal title={tt("Conecta una wallet")} onClose={onClose}>
      <div className="space-y-5">
        {/* Stacked cards visual + clear subtitle */}
        <div className="flex items-center gap-3.5">
          <WalletCardsIllustration />
          <p className="text-[13.5px] leading-snug text-slate">
            {tt("Elige una red y luego conecta tu wallet Cardano configurada en esa misma red.")}
          </p>
        </div>

        {/* Network selector: Preprod vs Mainnet Beta */}
        <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={tt("Seleccionar red de Cardano")}>
          {[
            {
              id: "preprod" as const,
              name: "Preprod",
              sub: tt("Solo tADA de prueba"),
              dot: "bg-blue-500 ring-blue-500/20",
            },
            {
              id: "mainnet" as const,
              name: "Mainnet",
              sub: tt("ADA real · Beta"),
              dot: "bg-emerald-500 ring-emerald-500/20",
            },
          ].map((net) => {
            const active = selectedNet === net.id;
            return (
              <button
                key={net.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedNet(net.id)}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left transition-all ${
                  active
                    ? "border-ink bg-mint/35 shadow-[0_6px_16px_-12px_rgba(14,19,17,0.45)] ring-1 ring-ink/15"
                    : "border-mist bg-white hover:border-ink/35"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ring-4 ${net.dot}`} />
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold leading-tight text-ink">{net.name}</p>
                    <p className="truncate text-[11.5px] text-slate">{net.sub}</p>
                  </div>
                </div>
                {active && <CheckCircle2 size={17} className="shrink-0 text-moss" />}
              </button>
            );
          })}
        </div>

        {selectedNet === "mainnet" && NETWORK !== "mainnet" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-[12px] leading-snug text-amber-900">
            {tt("Los contratos de esta demo del hackathon están activos en Preprod. Cambia a Preprod o usa la wallet de jurados para probar transacciones al instante.")}
          </div>
        )}

        {/* Detected CIP-30 browser wallets */}
        {wallets.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-bold uppercase tracking-wide text-slate">{tt("Wallets detectadas en tu navegador")}</p>
              <button
                type="button"
                onClick={refreshWallets}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-moss hover:underline"
              >
                <RotateCcw size={12} aria-hidden />
                {tt("Actualizar")}
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {wallets.map((w) => (
                <button
                  key={w.key}
                  disabled={connecting}
                  onClick={async () => {
                    if (await connect(w.key)) {
                      if (demo) exitDemo();
                      onClose();
                    }
                  }}
                  className="flex items-center gap-3 rounded-2xl border border-mist bg-white px-4 py-3 text-left font-semibold transition hover:border-ink hover:bg-mint/40"
                >
                  <img src={w.icon} alt="" className="h-9 w-9 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-bold text-ink">{w.name}</span>
                    <span className="block text-[11.5px] font-normal text-slate">CIP-30 · {selectedNet === "preprod" ? "Preprod" : "Mainnet"}</span>
                  </div>
                  {wallet?.key === w.key && (
                    <span className="rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-bold text-moss">{tt("Conectada")}</span>
                  )}
                  {connecting && <Loader2 size={16} className="animate-spin text-slate" />}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] leading-snug text-slate">
                {tt("No hay wallet Cardano en este navegador. Instala una en {0} y vuelve a conectar.", selectedNet === "preprod" ? "Preprod" : "Mainnet")}
              </p>
              <button
                type="button"
                onClick={refreshWallets}
                title={tt("Detectar wallets")}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-mist px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-ink"
              >
                <RotateCcw size={12} aria-hidden />
                {tt("Detectar")}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {RECOMMENDED_WALLETS.map(({ name, href, Logo }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-mist bg-white px-3 py-4 text-center transition-all hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-[0_10px_24px_-16px_rgba(14,19,17,0.45)]"
                >
                  <Logo />
                  <span className="inline-flex items-center gap-1 text-[13px] font-bold text-ink">
                    {name}
                    <ExternalLink size={12} className="text-slate transition group-hover:text-ink" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Mobile onboarding row: Copy link + optional QR handoff */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-mist/80 bg-paper px-3.5 py-3">
          <p className="min-w-0 flex-1 text-[12px] leading-snug text-slate">
            {tt("En un teléfono, abre esta página desde el navegador de tu app de wallet.")}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-mist bg-white px-3 text-[12px] font-semibold text-ink transition hover:border-ink"
            >
              {copied ? <CheckCircle2 size={14} className="text-moss" /> : <Copy size={14} />}
              {copied ? tt("Copiado") : tt("Copiar enlace")}
            </button>
            <button
              type="button"
              aria-expanded={showHandoff}
              onClick={() => setShowHandoff(!showHandoff)}
              title={tt("Abrir en otro dispositivo")}
              className="grid h-9 w-9 place-items-center rounded-xl border border-mist bg-white text-ink transition hover:border-ink"
            >
              <QrCode size={15} aria-hidden />
            </button>
          </div>
        </div>

        {showHandoff && (
          <div className="rounded-2xl bg-mint/55 p-4 text-center">
            <p className="mb-3 text-xs text-ink/75">
              {tt("Escanea el QR. Luego abre el enlace en el navegador de tu wallet compatible con CIP-30 y elige la red indicada.")}
            </p>
            <QrTile value={url} label={tt("QR para abrir FundOra en otro dispositivo")} />
          </div>
        )}

        {/* 1-click Preprod Judge Wallet CTA */}
        <div className="space-y-2 border-t border-mist pt-4">
          {demo ? (
            <div className="flex items-center gap-3 rounded-2xl border border-neon/50 bg-ink px-4 py-3 text-white">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-neon text-ink">
                <Sparkles size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-bold">{tt("Wallet Preprod de jurados activa")}</p>
                <p className="text-[11.5px] text-white/70">{tt("Ya estás probando con saldo precargado en Preprod (tADA + fUSD).")}</p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                enterDemo();
                onClose();
              }}
              className="group flex w-full items-center gap-3.5 rounded-2xl bg-ink px-4 py-3.5 text-left text-white transition hover:bg-ink/92"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neon text-ink transition group-hover:scale-105">
                <FlaskConical size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-bold leading-tight">
                  {tt("Usar wallet Preprod de jurados")}
                </span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-white/70">
                  {tt("¿Sin wallet propia? Entra al instante con 2,750 tADA y $1,250 fUSD listos para probar.")}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-neon/20 px-2.5 py-1 text-[11px] font-bold text-neon">
                {tt("1 clic")}
              </span>
            </button>
          )}
          <div className="flex items-center justify-between pt-0.5 text-[12px]">
            <a
              href={FAUCET_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-moss hover:underline"
            >
              {tt("¿Sin tADA? Pide fondos de prueba en el faucet")} <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </div>
    </Modal>
  );
}
