import { LEVELS, parseUnits } from "fundora-off-chain";
import { useEffect, useMemo, useState } from "react";

import type { Nav } from "../App";
import { Doodle } from "../components/Art";
import { Check, Copy, IconCalendar, IconCoins, QrCode, ShieldCheck, Sparkles, Wallet } from "../components/icons";
import { QrTile } from "../components/QrTile";
import { Panel } from "../components/ui";
import { tt } from "../i18n";
import { usd } from "../lib/format";
import {
  loanInstallmentOptions,
  loanLimitForLevel,
  loanQuote,
  loanVoucherLink,
  loadLoanRecords,
  MIN_LOAN_USD,
  readLoanVoucher,
  saveLoanRecord,
  validLoanAmount,
  type LoanRecord,
  type LoanVoucher,
} from "../lib/loans";
import { useFundora } from "../lib/store";

const LEVEL_NAMES = [
  tt("Semilla"),
  tt("Brote"),
  tt("Bronce"),
  tt("Plata"),
  tt("Oro"),
  tt("Diamante"),
];

export function LoansPage({ nav, query = "" }: { nav: Nav; query?: string }) {
  const { profile, client, wallet, demo, enterDemo, run, notify, balance, stableUnit } = useFundora();
  const levelIndex = profile ? Number(profile.profile.level) : demo ? 3 : 0;
  const maxUsd = loanLimitForLevel(levelIndex);
  const installmentChoices = loanInstallmentOptions(levelIndex);

  const [mode, setMode] = useState<"self" | "qr">("qr");
  const [amountInput, setAmountInput] = useState("50");
  const [installments, setInstallments] = useState<number>(installmentChoices[0] ?? 3);
  const [note, setNote] = useState("");
  const [senderName, setSenderName] = useState("FundOra");
  const [generated, setGenerated] = useState<{ url: string; voucher: LoanVoucher } | null>(null);
  const [incoming, setIncoming] = useState<LoanVoucher | null>(null);
  const [pasteInput, setPasteInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [records, setRecords] = useState<LoanRecord[]>(() => loadLoanRecords());
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!installmentChoices.includes(installments)) setInstallments(installmentChoices[0] ?? 3);
  }, [installmentChoices, installments]);

  useEffect(() => {
    if (!query) return;
    const parsed = readLoanVoucher(query);
    if (parsed) setIncoming(parsed);
  }, [query]);

  const validAmount = validLoanAmount(amountInput, maxUsd);
  const numericAmount = validAmount ? Number(validAmount) : 0;
  const quote = useMemo(() => loanQuote(numericAmount || MIN_LOAN_USD, installments), [numericAmount, installments]);
  const currentFusd = balance[stableUnit] ?? 0n;

  const presets = useMemo(() => {
    const base = [50, 100, 200, maxUsd].filter((v, idx, arr) => v >= MIN_LOAN_USD && v <= maxUsd && arr.indexOf(v) === idx);
    return base;
  }, [maxUsd]);

  const handleRequestSelf = async () => {
    if (!validAmount) {
      notify({ tone: "error", title: tt("Monto fuera de rango"), body: tt("El préstamo debe estar entre $50 y tu tope por nivel.") });
      return;
    }
    if (!wallet && !demo) {
      nav.openWallet();
      return;
    }
    setWorking(true);
    try {
      const units = parseUnits(validAmount);
      let txHash: string | undefined;
      if (client || demo) {
        const res = await run("loan-self", async (c) => c.faucet(units), {
          kind: "faucet",
          title: tt("Préstamo acreditado en saldo fUSD"),
          detail: tt("{0} cuotas quincenales · 0% interés", installments),
          amount: `${validAmount}`,
          success: tt("Préstamo acreditado en saldo fUSD"),
        });
        txHash = res ?? undefined;
      }
      const next = saveLoanRecord({
        id: crypto.randomUUID(),
        kind: "self",
        amount: validAmount,
        installments,
        note: note.trim(),
        reference: crypto.randomUUID().slice(0, 8).toUpperCase(),
        txHash,
        createdAt: Date.now(),
      });
      setRecords(next);
      notify({
        tone: "success",
        title: tt("Saldo acreditado en FundOra"),
        body: tt("Recibiste {0} fUSD en tu saldo para pagar en {1} cuotas.", `$${validAmount}`, installments),
      });
    } finally {
      setWorking(false);
    }
  };

  const handleGenerateQr = () => {
    if (!validAmount) {
      notify({ tone: "error", title: tt("Monto fuera de rango"), body: tt("El préstamo debe estar entre $50 y tu tope por nivel.") });
      return;
    }
    const created = loanVoucherLink({
      amount: validAmount,
      installments,
      sender: senderName.trim() || "FundOra",
      note: note.trim(),
      demo: demo || !wallet,
    });
    setGenerated(created);
    const next = saveLoanRecord({
      id: created.voucher.reference,
      kind: "qr_sent",
      amount: created.voucher.amount,
      installments: created.voucher.installments,
      note: created.voucher.note,
      sender: created.voucher.sender,
      reference: created.voucher.reference,
      createdAt: Date.now(),
    });
    setRecords(next);
    notify({
      tone: "success",
      title: tt("QR de préstamo listo"),
      body: tt("Comparte este código para que otra persona acredite el saldo en su app FundOra."),
    });
  };

  const handleCopyLink = async () => {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify({ tone: "info", title: tt("Copia el enlace manualmente"), body: generated.url });
    }
  };

  const handleParsePaste = () => {
    const parsed = readLoanVoucher(pasteInput);
    if (!parsed) {
      notify({ tone: "error", title: tt("Enlace de préstamo inválido"), body: tt("Verifica que el QR o enlace de FundOra siga vigente.") });
      return;
    }
    setIncoming(parsed);
    setPasteInput("");
  };

  const handleClaimVoucher = async (voucher: LoanVoucher) => {
    if (!wallet && !demo) {
      enterDemo();
    }
    setWorking(true);
    try {
      const units = parseUnits(voucher.amount);
      let txHash: string | undefined;
      if (client || demo) {
        const res = await run("loan-qr-claim", async (c) => c.faucet(units), {
          kind: "faucet",
          title: tt("Préstamo por QR acreditado"),
          detail: tt("De {0} · Ref. {1}", voucher.sender, voucher.reference),
          amount: `${voucher.amount}`,
          success: tt("Préstamo por QR acreditado"),
        });
        txHash = res ?? undefined;
      }
      const next = saveLoanRecord({
        id: `claim-${voucher.reference}`,
        kind: "qr_claimed",
        amount: voucher.amount,
        installments: voucher.installments,
        note: voucher.note,
        sender: voucher.sender,
        reference: voucher.reference,
        txHash,
        createdAt: Date.now(),
        claimed: true,
      });
      setRecords(next);
      setIncoming(null);
      notify({
        tone: "success",
        title: tt("¡Saldo acreditado en tu app!"),
        body: tt("Ya tienes {0} fUSD disponibles en tu saldo FundOra.", `$${voucher.amount}`),
      });
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="px-4 pb-10 pt-2 md:px-7">
      {/* Dark Hero Banner matching FundOra Earn */}
      <div className="card-dark on-dark relative overflow-hidden p-6 md:p-8">
        <Doodle name="unboxing" ink="#ffffff" className="pointer-events-none absolute -bottom-5 right-4 hidden h-56 w-64 opacity-90 lg:block" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-neon text-ink">
            <QrCode size={26} weight="bold" />
          </span>
          <div>
            <p className="text-[13px] font-bold uppercase tracking-wider text-neon">{tt("Préstamos Cardano · QR integrado")}</p>
            <h1 className="font-display text-[26px] font-bold leading-tight tracking-tight text-white md:text-[34px]">
              {tt("Préstamos en fUSD desde $50")}
            </h1>
          </div>
        </div>

        <div className="relative mt-6 grid max-w-2xl grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-[12px] text-white/60">{tt("Tu nivel actual")}</p>
            <p className="mt-1 font-display text-[22px] font-bold text-neon">
              {tt("Nivel {0}", levelIndex)} · {LEVEL_NAMES[levelIndex]}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-white/60">{tt("Tope de préstamo")}</p>
            <p className="mt-1 font-display text-[22px] font-bold text-white">${maxUsd}</p>
          </div>
          <div>
            <p className="text-[12px] text-white/60">{tt("Monto mínimo")}</p>
            <p className="mt-1 font-display text-[22px] font-bold text-white">${MIN_LOAN_USD}</p>
          </div>
          <div>
            <p className="text-[12px] text-white/60">{tt("Tu saldo fUSD")}</p>
            <p className="mt-1 font-display text-[22px] font-bold text-white">{usd(currentFusd, 2)}</p>
          </div>
        </div>

        <div className="relative mt-5 flex flex-wrap gap-2 text-[12px] text-white/85">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1">
            <QrCode size={14} /> {tt("Comparte saldo por QR")}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1">
            <IconCalendar size={14} /> {tt("Cuotas cada 15 días · 0% interés")}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1">
            <ShieldCheck size={14} /> {tt("Verificable en Cardano Preprod")}
          </span>
        </div>
      </div>

      {/* Guided 3-step onboarding strip */}
      {showGuide && (
        <div className="mt-5 rounded-[1.5rem] border border-mist bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-moss" />
              <h2 className="font-display text-[17px] font-bold text-ink">{tt("Cómo funcionan los préstamos con QR")}</h2>
            </div>
            <button onClick={() => setShowGuide(false)} className="text-[12.5px] font-semibold text-slate hover:text-ink">
              {tt("Ocultar guía")}
            </button>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl bg-fog p-4">
              <span className="inline-grid h-7 w-7 place-items-center rounded-full bg-ink text-[12px] font-bold text-neon">1</span>
              <p className="mt-2.5 text-[14px] font-bold text-ink">{tt("Elige desde $50 según tu nivel")}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-slate">
                {tt("Tu cupo sube automáticamente con tu nivel de FundOra Club, desde $100 en Semilla hasta $1,500 en Diamante.")}
              </p>
            </div>
            <div className="rounded-2xl bg-fog p-4">
              <span className="inline-grid h-7 w-7 place-items-center rounded-full bg-ink text-[12px] font-bold text-neon">2</span>
              <p className="mt-2.5 text-[14px] font-bold text-ink">{tt("Recibe saldo o compártelo por QR")}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-slate">
                {tt("Usa el préstamo en tu propia app o genera un código QR para que otra persona lo escanee y reciba el saldo en su FundOra.")}
              </p>
            </div>
            <div className="rounded-2xl bg-fog p-4">
              <span className="inline-grid h-7 w-7 place-items-center rounded-full bg-ink text-[12px] font-bold text-neon">3</span>
              <p className="mt-2.5 text-[14px] font-bold text-ink">{tt("Paga en cuotas sobre Cardano")}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-slate">
                {tt("Divides el monto en cuotas quincenales sin intereses y cada pago a tiempo te acerca al siguiente nivel.")}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Incoming QR claim banner */}
      {incoming && (
        <div className="mt-5 rounded-[1.5rem] border-2 border-neon bg-[#dcfbec] p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-wider text-moss">{tt("Préstamo recibido por QR")}</p>
              <h2 className="mt-1 font-display text-[24px] font-extrabold text-ink">
                ${incoming.amount} fUSD · {tt("De {0}", incoming.sender)}
              </h2>
              <p className="mt-1 text-[13.5px] text-ink/75">
                {incoming.note ? incoming.note : tt("Saldo listo para acreditarse en tu app FundOra.")} · {tt("Referencia {0}", incoming.reference)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleClaimVoucher(incoming)}
                disabled={working}
                className="btn-ink inline-flex h-11 items-center gap-2 px-5 text-[13.5px] disabled:opacity-50"
              >
                <Wallet size={16} />
                {tt("Acreditar saldo en mi app")}
              </button>
              <button onClick={() => setIncoming(null)} className="btn-ghost h-11 px-4 text-[13px]">
                {tt("Cerrar")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-column workspace */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Left: Configure loan */}
        <Panel className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[20px] font-bold text-ink">{tt("Configura tu préstamo")}</h2>
            <div className="inline-flex rounded-full bg-fog p-1 text-[13px] font-semibold">
              <button
                type="button"
                onClick={() => setMode("qr")}
                className={`rounded-full px-3.5 py-1.5 transition ${mode === "qr" ? "bg-ink text-neon" : "text-slate hover:text-ink"}`}
              >
                {tt("Prestar por QR")}
              </button>
              <button
                type="button"
                onClick={() => setMode("self")}
                className={`rounded-full px-3.5 py-1.5 transition ${mode === "self" ? "bg-ink text-neon" : "text-slate hover:text-ink"}`}
              >
                {tt("Para mi saldo")}
              </button>
            </div>
          </div>

          <p className="mt-2 text-[13.5px] text-slate">
            {mode === "qr"
              ? tt("Genera un QR integrado para que otra persona reciba este préstamo como saldo en su app FundOra.")
              : tt("Solicita saldo en fUSD directamente para tu propia cuenta según tu nivel actual.")}
          </p>

          {/* Amount input & presets */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-[13px]">
              <label htmlFor="loan-amount" className="font-semibold text-ink">{tt("Monto del préstamo (fUSD)")}</label>
              <span className="text-slate">{tt("Mín. $50 · Máx. ${0}", maxUsd)}</span>
            </div>
            <div className="mt-2 flex items-center gap-3 rounded-2xl border border-mist bg-fog px-4 py-3">
              <span className="font-display text-[22px] font-bold text-slate">$</span>
              <input
                id="loan-amount"
                type="number"
                min={MIN_LOAN_USD}
                max={maxUsd}
                step="5"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full bg-transparent font-display text-[26px] font-bold text-ink outline-none"
              />
              <span className="rounded-full bg-white px-3 py-1 text-[12px] font-bold text-ink ring-1 ring-mist">fUSD</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAmountInput(String(p))}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold transition ${Number(amountInput) === p ? "bg-ink text-neon" : "bg-fog text-ink hover:bg-mist"}`}
                >
                  ${p}
                </button>
              ))}
            </div>
          </div>

          {/* Installments selector */}
          <div className="mt-5">
            <p className="text-[13px] font-semibold text-ink">{tt("Plan de pago en cuotas quincenales")}</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[3, 4, 6].map((c) => {
                const allowed = installmentChoices.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={!allowed}
                    onClick={() => setInstallments(c)}
                    className={`rounded-2xl border px-3 py-2.5 text-center text-[13px] font-bold transition ${
                      installments === c
                        ? "border-ink bg-ink text-neon"
                        : allowed
                          ? "border-mist bg-white text-ink hover:border-ink/40"
                          : "cursor-not-allowed border-mist bg-fog text-slate/50"
                    }`}
                  >
                    {tt("{0} cuotas", c)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional sender & note for QR */}
          {mode === "qr" && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[12.5px] font-semibold text-ink">{tt("Tu nombre (visible al escanear)")}</label>
                <input
                  type="text"
                  maxLength={48}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-mist bg-fog px-3.5 py-2.5 text-[13.5px] text-ink outline-none focus:border-ink"
                />
              </div>
              <div>
                <label className="text-[12.5px] font-semibold text-ink">{tt("Nota opcional")}</label>
                <input
                  type="text"
                  maxLength={100}
                  placeholder={tt("Ej. Saldo para tus compras")}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-mist bg-fog px-3.5 py-2.5 text-[13.5px] text-ink outline-none focus:border-ink"
                />
              </div>
            </div>
          )}

          {/* Summary box */}
          <div className="mt-5 rounded-2xl bg-fog p-4 text-[13.5px]">
            <div className="flex justify-between py-1">
              <span className="text-slate">{tt("Cada cuota (cada 15 días)")}</span>
              <span className="font-bold text-ink">${quote.perInstallment.toFixed(2)} fUSD</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate">{tt("Intereses")}</span>
              <span className="font-bold text-moss">$0.00 (0%)</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate">{tt("Red")}</span>
              <span className="font-semibold text-ink">{demo ? tt("Modo Demo (reglas Cardano)") : "Cardano Preprod"}</span>
            </div>
          </div>

          <div className="mt-5">
            {mode === "qr" ? (
              <button
                type="button"
                onClick={handleGenerateQr}
                disabled={!validAmount}
                className="btn-neon flex h-12 w-full items-center justify-center gap-2 text-[14.5px] font-bold disabled:opacity-50"
              >
                <QrCode size={18} />
                {tt("Generar QR de préstamo")}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRequestSelf}
                disabled={!validAmount || working}
                className="btn-neon flex h-12 w-full items-center justify-center gap-2 text-[14.5px] font-bold disabled:opacity-50"
              >
                <IconCoins size={18} />
                {working ? tt("Procesando…") : tt("Solicitar préstamo en fUSD")}
              </button>
            )}
          </div>
        </Panel>

        {/* Right: QR preview & claim / Level progression */}
        <div className="flex flex-col gap-6">
          <Panel className="p-6">
            <h2 className="font-display text-[18px] font-bold text-ink">{tt("Código QR de préstamo")}</h2>
            {generated ? (
              <div className="mt-4 flex flex-col items-center text-center">
                <QrTile value={generated.url} label={tt("QR de préstamo FundOra")} />
                <p className="mt-3 font-display text-[20px] font-extrabold text-ink">${generated.voucher.amount} fUSD</p>
                <p className="mt-1 text-[12.5px] text-slate">
                  {tt("Referencia {0}", generated.voucher.reference)} · {tt("{0} cuotas", generated.voucher.installments)}
                </p>
                <div className="mt-4 flex w-full flex-wrap gap-2">
                  <button type="button" onClick={handleCopyLink} className="btn-ghost flex h-10 flex-1 items-center justify-center gap-1.5 text-[13px]">
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    {copied ? tt("Enlace copiado") : tt("Copiar enlace")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncoming(generated.voucher)}
                    className="btn-ink flex h-10 flex-1 items-center justify-center gap-1.5 text-[13px]"
                  >
                    {tt("Probar como receptor")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-mist bg-fog/60 p-6 text-center">
                <QrCode size={34} className="mx-auto text-slate" />
                <p className="mt-2 text-[13.5px] font-semibold text-ink">{tt("Aún no generas un QR")}</p>
                <p className="mt-1 text-[12.5px] text-slate">
                  {tt("Elige un monto desde $50 y pulsa Generar QR para compartir saldo con otra persona.")}
                </p>
              </div>
            )}

            {/* Paste a received link */}
            <div className="mt-5 border-t border-mist pt-4">
              <p className="text-[12.5px] font-semibold text-ink">{tt("¿Recibiste un enlace de préstamo?")}</p>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  placeholder={tt("Pega aquí el enlace del QR…")}
                  className="w-full rounded-xl border border-mist bg-fog px-3 py-2 text-[13px] text-ink outline-none focus:border-ink"
                />
                <button type="button" onClick={handleParsePaste} className="btn-ink shrink-0 px-4 text-[13px]">
                  {tt("Abrir")}
                </button>
              </div>
            </div>
          </Panel>

          {/* Loan limits by level */}
          <Panel className="p-6">
            <h2 className="font-display text-[17px] font-bold text-ink">{tt("Cupos de préstamo por nivel")}</h2>
            <p className="mt-1 text-[12.5px] text-slate">{tt("Todos los niveles empiezan desde $50 fUSD y suben al pagar a tiempo.")}</p>
            <div className="mt-3 space-y-1.5">
              {LEVELS.map((_, idx) => {
                const limit = loanLimitForLevel(idx);
                const isCurrent = idx === levelIndex;
                return (
                  <div
                    key={idx}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-[13px] ${
                      isCurrent ? "bg-ink font-bold text-neon" : "bg-fog text-ink"
                    }`}
                  >
                    <span>
                      {tt("Nivel {0}", idx)} · {LEVEL_NAMES[idx]}
                    </span>
                    <span>${MIN_LOAN_USD} – ${limit}</span>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      </div>

      {/* Recent loan activity */}
      {records.length > 0 && (
        <Panel className="mt-6 p-6">
          <h2 className="font-display text-[17px] font-bold text-ink">{tt("Préstamos recientes")}</h2>
          <div className="mt-3 divide-y divide-mist">
            {records.slice(0, 6).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px]">
                <div>
                  <p className="font-semibold text-ink">
                    {r.kind === "self"
                      ? tt("Préstamo a mi saldo")
                      : r.kind === "qr_sent"
                        ? tt("QR de préstamo compartido")
                        : tt("Préstamo acreditado por QR")}
                    {" · "}
                    <span className="font-bold">${r.amount} fUSD</span>
                  </p>
                  <p className="text-[12px] text-slate">
                    {tt("Referencia {0}", r.reference)} · {tt("{0} cuotas", r.installments)}
                    {r.note ? ` · ${r.note}` : ""}
                  </p>
                </div>
                {r.txHash && (
                  <a
                    href={`https://preprod.cardanoscan.io/transaction/${r.txHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[12px] font-bold text-moss underline"
                  >
                    Cardanoscan
                  </a>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
