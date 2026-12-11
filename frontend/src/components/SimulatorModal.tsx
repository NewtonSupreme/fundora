import { type Line, LEVELS, lineLimit, parseUnits, quote, UNIT } from "fundora-off-chain";
import { Calculator, Check, Lock } from "lucide-react";
import { type CSSProperties, useState } from "react";

import type { Nav } from "../App";
import { usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { Emblem } from "./Art";
import { Modal } from "./ui";

const LEVEL_ICON = ["seedling", "sports_medal", "glowing_star", "trophy", "crown", "gem_stone"];
export const levelIcon = (level: number) => LEVEL_ICON[Math.min(Math.max(level, 1), 6) - 1]!;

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
    <Modal title="Simula tu compra" onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-4">
          <div className="flex rounded-xl bg-paper p-1 text-sm font-bold">
            {(["main", "daily"] as const).map((l) => (
              <button key={l} onClick={() => setLine(l)} className={`flex-1 rounded-lg py-2 transition ${line === l ? "bg-white shadow-sm" : "text-slate"}`}>
                {l === "main" ? "Línea principal" : "Línea cotidiana"}
              </button>
            ))}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate">¿Cuánto cuesta lo que quieres?</p>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-3xl font-extrabold text-slate">$</span>
              <input
                type="number"
                min={10}
                max={5000}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Math.min(5000, Math.round(Number(e.target.value) || 0))))}
                className="tabular w-full bg-transparent text-[44px] font-extrabold leading-none tracking-tight outline-none"
                aria-label="Precio"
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
              aria-label="Precio (deslizador)"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {[50, 150, 300, 700, 1500].map((v) => (
                <button key={v} onClick={() => setAmount(v)} className={`rounded-full border px-3 py-1 text-[12.5px] font-semibold ${amount === v ? "border-moss bg-moss text-white" : "border-mist hover:border-moss"}`}>
                  ${v}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-ink p-5 text-white">
            <div className="flex items-center gap-3">
              <Emblem icon={levelIcon(level)} size={40} />
              <p className="text-sm text-white/70">
                Con tu nivel {level} · <b className="text-white">{LEVELS[level - 1]!.name}</b>
              </p>
            </div>
            <p className="mt-3 text-sm text-white/70">Hoy pagas</p>
            <p className="tabular text-[34px] font-extrabold leading-none">{usd(mine.downPayment)}</p>
            <p className="mt-2 text-[15px]">
              y luego <b className="text-neon">{mine.installments} cuotas de {usd(mine.installment)}</b> cada 14 días
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-white/60">
              {fits ? (
                <>
                  <Check size={14} className="text-neon" /> Cabe en tu línea de {usd(lineLimit(line, level), 0)} · 0% de interés
                </>
              ) : (
                <>
                  <Lock size={13} /> Supera tu línea de {usd(lineLimit(line, level), 0)}: sube la inicial o tu nivel
                </>
              )}
            </p>
          </div>
        </div>

        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-bold">
            <Calculator size={16} className="text-moss" /> Así mejora a medida que subes de nivel
          </p>
          <div className="overflow-hidden rounded-2xl border border-mist">
            {LEVELS.map((l) => {
              const q = quote(l.level, price, fee);
              const ok = q.principal <= lineLimit(line, l.level);
              const current = l.level === level;
              return (
                <div key={l.level} className={`flex items-center gap-3 border-b border-mist px-3 py-2.5 last:border-0 ${current ? "bg-emerald-50" : ""}`}>
                  <Emblem icon={levelIcon(l.level)} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-bold">
                      {l.name} {current && <span className="ml-1 rounded bg-neon px-1.5 py-0.5 text-[10px] font-extrabold text-ink">TÚ</span>}
                    </p>
                    <p className="text-[12px] text-slate">
                      Inicial {Number(l.downPaymentBps) / 100}% · {l.installments} cuotas
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`tabular text-[13.5px] font-extrabold ${ok ? "" : "text-slate line-through"}`}>{usd(q.downPayment)} hoy</p>
                    <p className="tabular text-[12px] text-slate">+ {q.installments} × {usd((q.installment / UNIT) * UNIT, 0)}</p>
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
            className="btn-neon mt-4 w-full px-5 py-3"
          >
            Ver productos
          </button>
        </div>
      </div>
    </Modal>
  );
}
