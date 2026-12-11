import { type Line, LEVELS, lineLimit, parseUnits, quote, UNIT } from "fundora-off-chain";
import { type CSSProperties, useState } from "react";

import type { Nav } from "../App";
import { usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { LevelBadge } from "./Art";
import { Calculator, Check, Lock } from "./icons";
import { Modal } from "./ui";
import { tt } from "../i18n";

/** "Simula tu compra": how a price splits into down payment and installments, at every level. */
export function SimulatorModal({ onClose, nav }: { onClose: () => void; nav: Nav }) {
  const { profile } = useFundora();
  const level = profile?.profile.level ?? 1;
  const [amount, setAmount] = useState(250);
  const [line, setLine] = useState<Line>("main");
  const price = parseUnits(String(amount));
  const fee = line === "daily" ? 300 : 400;
  const mine = quote(level, price, fee);
  const fits = mine.principal <= lineLimit(line, level);

  return (
    <Modal title={tt("Simula tu compra")} onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-4">
          <div className="flex rounded-full bg-fog p-1 text-[14px] font-bold" role="tablist">
            {(["main", "daily"] as const).map((l) => (
              <button key={l} role="tab" aria-selected={line === l} onClick={() => setLine(l)} className={`h-10 flex-1 rounded-full transition ${line === l ? "bg-ink text-white" : "text-slate hover:text-ink"}`}>
                {l === "main" ? tt("Línea principal") : tt("Línea cotidiana")}
              </button>
            ))}
          </div>
          <div>
            <p className="text-[14px] font-semibold text-slate">{tt("¿Cuánto cuesta lo que quieres?")}</p>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-display text-3xl font-bold text-slate">$</span>
              <input
                type="number"
                min={10}
                max={5000}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Math.min(5000, Math.round(Number(e.target.value) || 0))))}
                className="tabular w-full bg-transparent font-display text-[46px] font-bold leading-none tracking-tight outline-none"
                aria-label={tt("Precio")}
              />
            </div>
            <input
              type="range"
              min={10}
              max={2000}
              step={5}
              value={Math.min(amount, 2000)}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="range mt-3 w-full"
              style={{ "--fill": `${((Math.min(amount, 2000) - 10) / 1990) * 100}%` } as CSSProperties}
              aria-label={tt("Precio (deslizador)")}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {[50, 150, 300, 700, 1500].map((v) => (
                <button key={v} onClick={() => setAmount(v)} aria-pressed={amount === v} className="chip h-9 px-4 text-[13px]">
                  ${v}
                </button>
              ))}
            </div>
          </div>

          <div className="ticket on-dark rounded-[1.4rem] bg-ink p-5 pl-7 text-white">
            <div className="flex items-center gap-3">
              <LevelBadge level={level} size={40} />
              <p className="text-[14px] text-white/75">{tt("Con tu nivel {0} ·", level)}{" "}<b className="text-white">{LEVELS[level - 1]!.name}</b>
              </p>
            </div>
            <p className="mt-3 text-[14px] text-white/70">{tt("Hoy pagas")}</p>
            <p className="tabular font-display text-[38px] font-bold leading-none">{usd(mine.downPayment)}</p>
            <p className="mt-2 text-[15px]">{tt("y luego")}{" "}<b className="text-neon">{tt("{0} cuotas de {1}", mine.installments, usd(mine.installment))}</b>{" "}{tt("cada 14 días")}</p>
            <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-white/60">
              {fits ? (
                <>
                  <Check size={14} className="text-neon" />{" "}{tt("Cabe en tu línea de {0} · 0% de interés", usd(lineLimit(line, level), 0))}</>
              ) : (
                <>
                  <Lock size={13} />{" "}{tt("Supera tu línea de {0}: sube la inicial o tu nivel", usd(lineLimit(line, level), 0))}</>
              )}
            </p>
          </div>
        </div>

        <div>
          <p className="mb-2.5 flex items-center gap-2 text-[14.5px] font-bold">
            <Calculator size={18} />{" "}{tt("Así mejora a medida que subes de nivel")}</p>
          <div className="overflow-hidden rounded-[1.25rem] border border-mist">
            {LEVELS.map((l) => {
              const q = quote(l.level, price, fee);
              const ok = q.principal <= lineLimit(line, l.level);
              const current = l.level === level;
              return (
                <div key={l.level} className={`flex items-center gap-3 border-b border-mist px-3.5 py-2.5 last:border-0 ${current ? "bg-mint" : ""}`}>
                  <LevelBadge level={l.level} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold">
                      {l.name} {current && <span className="ml-1 rounded-full bg-ink px-2 py-0.5 text-[10px] font-extrabold text-white">{tt("TÚ")}</span>}
                    </p>
                    <p className="text-[12px] text-slate">{tt("Inicial")}{" "}{Number(l.downPaymentBps) / 100}{tt("% · {0} cuotas", l.installments)}</p>
                  </div>
                  <div className="text-right">
                    <p className={`tabular text-[14px] font-bold ${ok ? "" : "text-slate line-through"}`}>{tt("{0} hoy", usd(q.downPayment))}</p>
                    <p className="tabular text-[12px] text-slate">{tt("+ {0} × {1}", q.installments, usd((q.installment / UNIT) * UNIT, 0))}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <button
            onClick={() => {
              onClose();
              nav.go("explorar");
            }}
            className="btn-ink mt-4 h-12 w-full px-5"
          >{tt("Ver productos")}</button>
        </div>
      </div>
    </Modal>
  );
}
