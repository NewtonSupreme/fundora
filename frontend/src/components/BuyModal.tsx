import { stringToHex } from "@meshsdk/core";
import { BPS, installments, LEVEL_NAMES, levelForPoints, levelInfo, lineLimit, minDownPayment, quote, UNIT } from "fundora-off-chain";
import { type CSSProperties, useMemo, useState } from "react";

import type { Nav } from "../App";
import { rememberPlanLabel, rememberPlanProduct } from "../lib/activity";
import { issuePolicy, type Policy, savePolicy } from "../lib/insurance";
import { MERCHANT_NAMES, type Product, PRODUCTS } from "../lib/catalog";
import { explorerTx, NETWORK_LABEL } from "../lib/chain";
import { date, shortHash, usd } from "../lib/format";
import { type MethodId, methodById, money, NETWORK_FEE_ADA, payQuote } from "../lib/payments";
import { useRates } from "../lib/rates";
import { useFundora } from "../lib/store";
import { Doodle, LevelBadge, ProductPhoto } from "./Art";
import { AlertTriangle, ArrowRight, BadgeCheck, Check, ExternalLink, ShieldCheck, Sparkles, Store } from "./icons";
import { methodAvailable, PaymentPicker } from "./PaymentPicker";
import { Modal, TxButton } from "./ui";
import { tt } from "../i18n";
import { CARDANO_BONUS_BPS, projectPurchase } from "../lib/rewards";
import { useRewards } from "../lib/useRewards";
import { IconGift } from "./icons";

const DAY = 86_400_000;
const pctOf = (part: bigint, whole: bigint) => (whole === 0n ? 0 : Number((part * 10_000n) / whole) / 100);
const clamp = (v: bigint, lo: bigint, hi: bigint) => (v < lo ? lo : v > hi ? hi : v);
const roundUp = (v: bigint) => ((v + UNIT - 1n) / UNIT) * UNIT;

export function BuyModal({ product, onClose, nav }: { product: Product; onClose: () => void; nav: Nav }) {
  const { merchants, profile, pool, config, balance, stableUnit, wallet, run, demo, keyHash } = useFundora();
  const merchant = merchants.find((m) => m.merchant.merchantId === stringToHex(product.merchantId))?.merchant;
  const level = profile?.profile.level ?? 1;
  const info = levelInfo(level);
  const minDown = minDownPayment(level, product.price);
  const maxDown = product.price - BigInt(installments(level)) * UNIT;
  const [down, setDown] = useState(minDown);
  const [done, setDone] = useState<{ down: bigint; first: number; count: number; each: bigint; hash: string; method: string; cashback: number } | null>(null);
  const [issued, setIssued] = useState<Policy | undefined>();
  const inStore = product.id.startsWith("custom-");
  const [method, setMethod] = useState<MethodId>(inStore && demo ? "cash" : "fusd");
  const { rates } = useRates();
  const payMethod = methodAvailable(method, demo, inStore) ? method : "fusd";
  const pq = payQuote(payMethod, Number(down) / Number(UNIT), rates);
  const methodLabel = `${methodById(payMethod).name} · ${money(pq.pay, pq.currency)}`;
  const rewards = useRewards();

  const q = useMemo(() => quote(level, product.price, Number(merchant?.feeBps ?? 0n), down), [level, product.price, merchant, down]);
  const interval = config?.intervalMs ?? 14 * DAY;
  const schedule = Array.from({ length: q.installments }, (_, i) => ({
    at: Date.now() + (i + 1) * interval,
    amount: i + 1 === q.installments ? q.lastInstallment : q.installment,
  }));

  const line = merchant?.line ?? "main";
  const lineName = line === "daily" ? tt("Línea cotidiana") : tt("Línea principal");
  const used = profile ? (line === "daily" ? profile.profile.usedDaily : profile.profile.usedMain) : 0n;
  const limit = lineLimit(line, level);
  const available = limit > used ? limit - used : 0n;
  const fusd = balance[stableUnit] ?? 0n;
  const fits = q.principal <= available;
  // The smallest down payment that keeps the financed part inside the line.
  const fitDown = clamp(roundUp(product.price - available), minDown, maxDown);
  const canFit = product.price - fitDown <= available && fitDown !== down;

  const cashback = projectPurchase({
    price: Number(product.price) / Number(UNIT),
    downPct: (Number(down) * 100) / Number(product.price),
    count: q.installments,
    level,
    merchantId: product.merchantId,
    streak: rewards.streak,
    cardanoDown: payMethod === "ada" || payMethod === "usdm" || payMethod === "djed",
  });

  const points = (profile?.profile.points ?? 0n) + q.points;
  const nextLevel = levelForPoints(points);

  const problems = [
    !merchant && tt("Este comercio aún no está registrado en la red."),
    config?.paused && tt("Fundora está en pausa: las nuevas compras están detenidas."),
    profile?.profile.frozen && tt("Tu perfil está congelado por una deuda en mora."),
    !fits && tt("Supera tu {0} disponible ({1}). Sube la inicial o usa “Ajustar a mi línea”.", lineName.toLowerCase(), usd(available)),
    pool && q.poolPayout > pool.liquidity && tt("El pool de liquidez no puede financiar este monto ahora."),
    wallet && payMethod === "fusd" && fusd < q.downPayment && tt("Necesitas {0} fUSD para la inicial (tienes {1}). Usa “Recargar” en tu wallet.", usd(q.downPayment), usd(fusd)),
  ].filter(Boolean) as string[];

  const buy = () =>
    run(
      "buy",
      async (c) => {
        // Demo: the on-ramp or swap credits the down payment in fUSD first; the contract always collects fUSD.
        if (demo && payMethod !== "fusd") await (await c.faucet(down)).submit();
        const { built, plan } = await c.purchase({ merchantId: product.merchantId, price: product.price, downPayment: down });
        rememberPlanProduct(plan.planId, product.id);
        if (!PRODUCTS.some((p) => p.id === product.id)) rememberPlanLabel(plan.planId, { name: product.name, image: product.image });
        if (product.policy && keyHash) {
          const policy = issuePolicy(product.policy, plan.planId);
          savePolicy(keyHash, policy);
          setIssued(policy);
        }
        return built;
      },
      { kind: "purchase", title: tt("Nuevo acuerdo creado"), detail: product.name, amount: usd(product.price), method: methodLabel, success: tt("¡Compra financiada!") },
    ).then((hash) => {
      if (!hash) return;
      setDone({ down, first: schedule[0]!.at, count: q.installments, each: q.installment, hash, method: methodLabel, cashback: cashback.cashback });
      if (cashback.cardanoBonus > 0) rewards.credit({ kind: "cardano", amount: cashback.cardanoBonus, title: product.name, bps: CARDANO_BONUS_BPS, txHash: hash });
    });

  const openProfile = () =>
    run("profile", (c) => c.openProfile(), { kind: "profile", title: tt("Perfil Fundora abierto"), detail: tt("Nivel 1 · Semilla"), success: tt("Perfil creado") });

  if (done) {
    return (
      <Modal title={issued ? tt("Póliza emitida") : tt("Compra financiada")} onClose={onClose}>
        <div className="flex flex-col items-center py-2 text-center">
          <Doodle name={issued ? "loving" : "dancing"} className="pop h-44 w-56" />
          <h3 className="mt-3 font-display text-[26px] font-bold tracking-tight">{issued ? tt("¡Ya estás protegido!") : tt("¡Listo! Ya es tuyo")}</h3>
          {issued && (
            <div className="mt-3 w-full rounded-2xl border border-mist bg-white p-4 text-left">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[12.5px] font-semibold uppercase tracking-wider text-slate">{tt("Póliza N.º")}</p>
                <span className="rounded-full bg-mint px-2.5 py-0.5 text-[12px] font-bold text-deal">{tt("Vigente")}</span>
              </div>
              <p className="tabular mt-0.5 font-display text-[19px] font-bold">{issued.number}</p>
              <p className="mt-1 text-[13.5px] text-slate">
                {tt("{0} · {1} · vigente hasta el {2}", issued.name, issued.insured, date(issued.endsAt))}</p>
            </div>
          )}
          <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-slate">{tt("Pagaste")}{" "}<b className="text-ink">{usd(done.down)}</b>{" "}{tt("hoy por")}{" "}<b className="text-ink">{product.name}</b>{tt(". Te quedan {0} cuotas de", done.count)}{" "}<b className="text-ink">{usd(done.each)}</b>{tt(", la primera el {0}.", date(done.first))}</p>
          <div className="mt-5 grid w-full grid-cols-2 gap-3 text-left">
            <div className="rounded-2xl bg-fog p-3.5">
              <p className="text-[12.5px] text-slate">{issued ? tt("La aseguradora recibió") : tt("El comercio recibió")}</p>
              <p className="tabular font-display text-lg font-bold">{usd(q.price - q.merchantFee)}</p>
            </div>
            <div className="rounded-2xl bg-mint p-3.5">
              <p className="text-[12.5px] text-slate">{tt("Puntos ganados")}</p>
              <p className="tabular font-display text-lg font-bold text-moss">{tt("+{0} pts", q.points.toString())}</p>
            </div>
          </div>
          <div className="mt-3 w-full rounded-2xl border border-mist p-3.5 text-left text-[13px]">
            <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-slate">{tt("Comprobante on-chain")}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-slate">{tt("Pagado con")}</dt>
              <dd className="text-right font-semibold">{done.method}</dd>
              <dt className="text-slate">{tt("Transacción")}</dt>
              <dd className="text-right">
                {demo ? (
                  <span className="font-mono font-semibold">{shortHash(done.hash)}</span>
                ) : (
                  <a href={explorerTx(done.hash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono font-semibold text-moss hover:underline">
                    {shortHash(done.hash)} <ExternalLink size={12} />
                  </a>
                )}
              </dd>
              <dt className="text-slate">{tt("Red")}</dt>
              <dd className="text-right font-semibold">{tt("Cardano {0} · ₳ {1} de comisión", NETWORK_LABEL, NETWORK_FEE_ADA.toFixed(2))}</dd>
            </dl>
          </div>
          {done.cashback > 0 && (
            <button
              onClick={() => {
                onClose();
                nav.go("recompensas");
              }}
              className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-mint p-3.5 text-left text-[13.5px] transition hover:brightness-95"
            >
              <IconGift size={26} duo />
              <span className="flex-1 font-semibold">{tt("Paga tus cuotas a tiempo y gana {0} de cashback.", `$${done.cashback.toFixed(2)}`)}</span>
              <ArrowRight size={16} />
            </button>
          )}
          <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
            <button
              onClick={() => {
                onClose();
                nav.go("financiacion");
              }}
              className="btn-ink h-12 flex-1 px-5"
            >{tt("Ver mi financiación")}</button>
            <button
              onClick={() => {
                onClose();
                nav.go("explorar");
              }}
              className="btn-ghost h-12 flex-1 px-5"
            >{tt("Seguir explorando")}</button>
          </div>
          {demo && <p className="mt-3 text-[12.5px] text-slate">{tt("Modo demo: compra simulada, sin blockchain.")}</p>}
        </div>
      </Modal>
    );
  }

  const chips: { label: string; value: bigint }[] = [
    { label: tt("Mínimo {0}%", pctOf(minDown, product.price).toFixed(0)), value: minDown },
    ...[60, 75]
      .map((p) => ({ label: `${p}%`, value: clamp(roundUp((product.price * BigInt(p)) / 100n), minDown, maxDown) }))
      .filter((c) => c.value > minDown && c.value < maxDown),
  ];

  return (
    <Modal title={tt("Financia tu compra")} onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        {/* The product and the credit line it uses */}
        <div className="flex flex-col gap-4">
          <div>
            <ProductPhoto image={product.image} alt={product.name} eager className="aspect-[4/3] w-full rounded-[1.25rem] md:aspect-square" />
            <p className="mt-3 font-display text-[19px] font-bold leading-tight">{product.name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-slate">
              <Store size={13} /> {merchant?.name ?? MERCHANT_NAMES[product.merchantId] ?? product.merchantId}
              {merchant && <BadgeCheck size={14} className="text-moss" aria-label={tt("Comercio verificado")} />}
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-slate">{product.blurb}</p>
            <p className="mt-3 font-display text-[30px] font-bold leading-none tabular-nums">{usd(product.price)}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-[12px] font-bold text-moss">
                <Sparkles size={13} weight="fill" />{" "}{tt("0% de interés")}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-lav-line bg-lav-soft px-2.5 py-1 text-[12px] font-semibold text-lav-ink">{tt("{0} cuotas", installments(level))}</span>
            </div>
          </div>

          <div className="on-dark rounded-[1.25rem] bg-ink p-4 text-white">
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-semibold text-white/70">{lineName}</p>
              <p className="text-[12px] text-white/50">{tt("de {0}", usd(limit, 0))}</p>
            </div>
            <p className="mt-1 font-display text-xl font-bold tabular-nums">
              {usd(available)} <span className="text-[13px] font-medium text-white/60">{tt("disponible")}</span>
            </p>
            <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-white/35" style={{ width: `${Math.min(100, pctOf(used, limit))}%` }} />
              <div
                className={`h-full transition-[width] duration-300 ${fits ? "bg-neon" : "bg-red-400"}`}
                style={{ width: `${Math.min(100 - Math.min(100, pctOf(used, limit)), pctOf(q.principal, limit))}%` }}
              />
            </div>
            <p className={`mt-2 text-[12px] ${fits ? "text-white/60" : "font-semibold text-red-300"}`}>{tt("Esta compra usa {0}", usd(q.principal))}{fits ? "" : tt(" · excede por {0}", usd(q.principal - available))}
            </p>
          </div>
        </div>

        {/* How it is paid */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="rounded-[1.25rem] border border-mist p-4 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[15px] font-bold">{tt("¿Cuánto pagas hoy?")}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-fog py-0.5 pl-0.5 pr-2.5 text-[12px] font-semibold text-slate">
                <LevelBadge level={level} size={22} />{tt("Nivel {0} · {1} · inicial mín. {2}%", level, info.name, Number((info.downPaymentBps * 100n) / BPS))}</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="font-display text-[36px] font-bold leading-none tracking-tight tabular-nums">{usd(down)}</p>
              <span className="text-sm font-semibold text-slate">{tt("{0}% hoy", pctOf(down, product.price).toFixed(0))}</span>
            </div>
            <input
              type="range"
              aria-label={tt("Inicial")}
              min={Number(minDown / UNIT)}
              max={Math.max(Number(minDown / UNIT), Number(maxDown / UNIT))}
              step={1}
              value={Number(down / UNIT)}
              onChange={(e) => setDown(clamp(BigInt(e.target.value) * UNIT, minDown, maxDown))}
              className="range mt-4 w-full"
              style={{ "--fill": `${maxDown > minDown ? pctOf(down - minDown, maxDown - minDown) : 0}%` } as CSSProperties}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {chips.map((c) => (
                <button
                  key={c.label}
                  onClick={() => setDown(c.value)}
                  aria-pressed={down === c.value}
                  className="chip h-9 px-4 text-[13px]"
                >
                  {c.label}
                </button>
              ))}
              {!fits && canFit && (
                <button onClick={() => setDown(fitDown)} className="btn-neon h-9 px-4 text-[13px]">{tt("Ajustar a mi línea ({0})", usd(fitDown, 0))}</button>
              )}
            </div>
          </div>

          <PaymentPicker amountUsd={Number(down) / Number(UNIT)} method={payMethod} onChange={setMethod} demo={demo} inStore={inStore} />

          <div className="rounded-[1.25rem] border border-mist p-4 md:p-5">
            <p className="text-[15px] font-bold">{tt("Luego, {0} cuotas de {1}", q.installments, usd(q.installment))}{" "}<span className="font-medium text-slate">{tt("cada {0} días", Math.round(interval / DAY))}</span>
            </p>
            <ol className="relative mt-3 flex flex-col">
              <TimelineRow first label={tt("Hoy · inicial")} value={usd(down)} active />
              {schedule.map((s, i) => (
                <TimelineRow key={i} label={tt("Cuota {0} · {1}", i + 1, date(s.at))} value={usd(s.amount)} last={i === schedule.length - 1} />
              ))}
            </ol>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-mist pt-3 text-[13px]">
              <span className="text-slate">{tt("Intereses")}</span>
              <span className="text-right font-bold text-deal">$0.00</span>
              <span className="text-slate">{tt("Total que pagas")}</span>
              <span className="text-right font-extrabold">{usd(product.price)}</span>
              <span className="text-slate">{tt("El comercio recibe hoy")}</span>
              <span className="text-right font-semibold">{usd(q.price - q.merchantFee)}</span>
              <span className="text-slate">{tt("Puntos Fundora Club")}</span>
              <span className="text-right font-bold text-deal">{tt("+{0} pts", q.points.toString())}</span>
              <span className="text-slate">{tt("Cashback pagando a tiempo")}</span>
              <span className="text-right font-bold text-deal">+${cashback.total.toFixed(2)}</span>
            </div>
            {profile && nextLevel > level && (
              <p className="mt-3 flex items-center gap-2 rounded-2xl bg-[#fff3d6] px-3 py-2 text-[13px] font-semibold text-ink">
                <LevelBadge level={nextLevel} size={26} />{" "}{tt("Con esta inicial subes a nivel {0} · {1}", nextLevel, LEVEL_NAMES[nextLevel - 1])}</p>
            )}
          </div>

          {problems.length > 0 && (
            <div className="flex flex-col gap-1.5 rounded-2xl bg-[#fff3d6] p-3.5 text-[13.5px] text-[#7a4a00]" role="alert">
              {problems.map((p) => (
                <p key={p} className="flex gap-2">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {p}
                </p>
              ))}
            </div>
          )}

          {!wallet ? (
            <button onClick={nav.openWallet} className="btn-ink inline-flex h-[52px] items-center justify-center gap-2 px-5 text-[15.5px]">{tt("Conectar wallet para comprar")}{" "}<ArrowRight size={17} />
            </button>
          ) : !profile ? (
            <TxButton label={tt("Abrir mi perfil Fundora (gratis, una vez)")} busyKey="profile" onClick={openProfile} className="btn-ink h-[52px] px-5 text-[15.5px]" />
          ) : (
            <TxButton
              label={
                <>
                  <Check size={17} /> {tt("Pagar {0} hoy y financiar", payMethod === "fusd" ? usd(down) : money(pq.pay, pq.currency))}
                </>
              }
              busyKey="buy"
              onClick={buy}
              disabled={problems.length > 0}
              className="btn-neon h-[52px] px-5 text-[15.5px]"
            />
          )}

          <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-slate">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-moss" />{tt("El contrato inteligente verifica la inicial de tu nivel, tu línea disponible y que el comercio cobre al instante. Paga a tiempo para subir de nivel; pagar tarde suma un recargo de {0}% y baja un nivel.", ((config?.lateFeeBps ?? 500) / 100).toString())}</p>
        </div>
      </div>
    </Modal>
  );
}

function TimelineRow({ label, value, active = false, first = false, last = false }: { label: string; value: string; active?: boolean; first?: boolean; last?: boolean }) {
  return (
    <li className="relative flex items-center gap-3 py-1.5 pl-1">
      <span className="relative flex w-4 justify-center self-stretch">
        {!first && <span className="absolute top-0 h-1/2 w-px bg-mist" />}
        {!last && <span className="absolute bottom-0 h-1/2 w-px bg-mist" />}
        <span className={`relative z-10 my-auto h-3.5 w-3.5 rounded-full border-2 ${active ? "border-ink bg-neon" : "border-[#c5d3ce] bg-white"}`} />
      </span>
      <span className={`flex-1 text-[13.5px] ${active ? "font-bold" : "text-slate"}`}>{label}</span>
      <span className={`text-[14px] tabular-nums ${active ? "font-bold" : "font-semibold"}`}>{value}</span>
    </li>
  );
}
