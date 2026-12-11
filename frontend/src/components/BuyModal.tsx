import { stringToHex } from "@meshsdk/core";
import { BPS, installments, levelInfo, lineLimit, minDownPayment, quote, UNIT } from "fundora-off-chain";
import { AlertTriangle, CalendarDays, Check, ShieldCheck, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

import type { Nav } from "../App";
import { rememberPlanProduct } from "../lib/activity";
import { MERCHANT_NAMES, type Product } from "../lib/catalog";
import { date, usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { Modal, TxButton } from "./ui";

const DAY = 86_400_000;

export function BuyModal({ product, onClose, nav }: { product: Product; onClose: () => void; nav: Nav }) {
  const { merchants, profile, pool, config, balance, stableUnit, wallet, run } = useFundora();
  const merchant = merchants.find((m) => m.merchant.merchantId === stringToHex(product.merchantId))?.merchant;
  const level = profile?.profile.level ?? 1;
  const minDown = minDownPayment(level, product.price);
  const maxDown = product.price - BigInt(installments(level)) * UNIT;
  const [down, setDown] = useState(minDown);

  const q = useMemo(() => quote(level, product.price, Number(merchant?.feeBps ?? 0n), down), [level, product.price, merchant, down]);
  const interval = config?.intervalMs ?? 14 * DAY;
  const schedule = Array.from({ length: q.installments }, (_, i) => ({
    at: Date.now() + (i + 1) * interval,
    amount: i + 1 === q.installments ? q.lastInstallment : q.installment,
  }));

  const line = merchant?.line ?? "main";
  const used = profile ? (line === "daily" ? profile.profile.usedDaily : profile.profile.usedMain) : 0n;
  const limit = lineLimit(line, level);
  const fusd = balance[stableUnit] ?? 0n;
  const problems = [
    !merchant && "Este comercio aún no está registrado en la red.",
    config?.paused && "Fundora está en pausa: las nuevas compras están detenidas.",
    profile?.profile.frozen && "Tu perfil está congelado por una deuda en mora.",
    used + q.principal > limit && `Supera tu línea ${line === "daily" ? "cotidiana" : "principal"} disponible (${usd(limit - used)}). Aumenta la inicial o sube de nivel.`,
    pool && q.poolPayout > pool.liquidity && "El pool de liquidez no puede financiar este monto ahora.",
    wallet && fusd < q.downPayment && `Necesitas ${usd(q.downPayment)} fUSD para la inicial (tienes ${usd(fusd)}). Usa “Recargar”.`,
  ].filter(Boolean) as string[];

  const buy = () =>
    run(
      "buy",
      async (c) => {
        const { built, plan } = await c.purchase({ merchantId: product.merchantId, price: product.price, downPayment: down });
        rememberPlanProduct(plan.planId, product.id);
        return built;
      },
      { kind: "purchase", title: "Nuevo acuerdo creado", detail: product.name, amount: usd(product.price), success: "¡Compra financiada!" },
    ).then((hash) => {
      if (hash) {
        onClose();
        nav.go("financiacion");
      }
    });

  const openProfile = () =>
    run("profile", (c) => c.openProfile(), { kind: "profile", title: "Perfil Fundora abierto", detail: "Nivel 1 · Semilla", success: "Perfil creado" });

  return (
    <Modal title="Financia tu compra" onClose={onClose} wide>
      <div className="grid gap-6 md:grid-cols-[230px_1fr]">
        <div>
          <img src={product.image} alt="" className="aspect-square w-full rounded-2xl bg-paper object-cover" />
          <p className="mt-3 text-lg font-extrabold leading-tight">{product.name}</p>
          <p className="text-sm text-slate">{merchant?.name ?? MERCHANT_NAMES[product.merchantId] ?? product.merchantId}</p>
          <p className="mt-2 text-sm text-slate">{product.blurb}</p>
          <p className="mt-3 text-2xl font-extrabold">{usd(product.price)}</p>
          <span className="mt-2 inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-xs font-bold text-moss">
            <Sparkles size={12} /> 0% de interés
          </span>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-2xl bg-paper p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">Tu inicial</span>
              <span className="text-slate">
                Nivel {level} · {levelInfo(level).name} · mínimo {Number(levelInfo(level).downPaymentBps * 100n / BPS)}%
              </span>
            </div>
            <p className="mt-1 text-3xl font-extrabold">{usd(down)}</p>
            <input
              type="range"
              aria-label="Inicial"
              min={Number(minDown / UNIT)}
              max={Math.max(Number(minDown / UNIT), Number(maxDown / UNIT))}
              step={1}
              value={Number(down / UNIT)}
              onChange={(e) => setDown(BigInt(e.target.value) * UNIT < minDown ? minDown : BigInt(e.target.value) * UNIT)}
              className="mt-3 w-full accent-[#14c477]"
            />
            <p className="mt-1 text-xs text-slate">Una inicial mayor reduce tus cuotas y suma más puntos (1 punto por cada $1).</p>
          </div>

          <div className="rounded-2xl border border-mist p-4">
            <p className="flex items-center gap-2 font-bold">
              <CalendarDays size={17} className="text-moss" /> {q.installments} cuotas de {usd(q.installment)}
            </p>
            <ul className="mt-3 flex flex-col gap-1.5 text-sm">
              {schedule.map((s, i) => (
                <li key={i} className="flex justify-between">
                  <span className="text-slate">
                    Cuota {i + 1} · {date(s.at)}
                  </span>
                  <span className="font-semibold">{usd(s.amount)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t border-mist pt-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate">Total a pagar</span>
                <span className="font-extrabold">{usd(product.price)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate">Comisión del comercio (la paga el comercio)</span>
                <span>{usd(q.merchantFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate">Puntos Fundora Club</span>
                <span className="font-semibold text-moss">+{q.points.toString()} pts</span>
              </div>
            </div>
          </div>

          {problems.length > 0 && (
            <div className="flex flex-col gap-1.5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {problems.map((p) => (
                <p key={p} className="flex gap-2">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {p}
                </p>
              ))}
            </div>
          )}

          <p className="flex items-start gap-2 text-xs text-slate">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-moss" />
            El contrato inteligente verifica la inicial de tu nivel, tu línea disponible y que el comercio reciba su pago al instante.
            Paga a tiempo para subir de nivel; pagar tarde suma un recargo de {((config?.lateFeeBps ?? 500) / 100).toString()}% y baja un nivel.
          </p>

          {!wallet ? (
            <button onClick={nav.openWallet} className="btn-neon px-5 py-3">
              Conectar wallet
            </button>
          ) : !profile ? (
            <TxButton label="Abrir mi perfil Fundora (1 vez)" busyKey="profile" onClick={openProfile} className="btn-neon px-5 py-3" />
          ) : (
            <TxButton
              label={
                <>
                  <Check size={17} /> Pagar inicial de {usd(down)} y financiar
                </>
              }
              busyKey="buy"
              onClick={buy}
              disabled={problems.length > 0}
              className="btn-neon px-5 py-3"
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
