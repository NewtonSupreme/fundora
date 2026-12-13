import { stringToHex } from "@meshsdk/core";
import {
  BPS,
  installments,
  LEVEL_NAMES,
  levelForPoints,
  levelInfo,
  lineLimit,
  minDownPayment,
  quote,
  UNIT,
} from "fundora-off-chain";
import { type CSSProperties, useEffect, useMemo, useState } from "react";

import type { Nav } from "../App";
import { rememberPlanLabel, rememberPlanProduct, type PlanSnapshot } from "../lib/activity";
import { issuePolicy, type Policy, savePolicy } from "../lib/insurance";
import {
  createShipment,
  packageFor,
  etaText,
  type Shipment,
  VEHICLES,
} from "../lib/delivery";
import { hasWebGL, preloadMap, VehicleShot } from "./Delivery";
import { DeliveryOnboarding } from "./DeliveryOnboarding";
import { IconTruck } from "./icons";
import { MERCHANT_NAMES, type Product, PRODUCTS } from "../lib/catalog";
import { explorerTx, NETWORK_LABEL } from "../lib/chain";
import { date, shortHash, usd } from "../lib/format";
import {
  type MethodId,
  methodById,
  money,
  NETWORK_FEE_ADA,
  payQuote,
} from "../lib/payments";
import { useRates } from "../lib/rates";
import { useFundora } from "../lib/store";
import { Doodle, LevelBadge, ProductPhoto } from "./Art";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Check,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Store,
} from "./icons";
import { methodAvailable, PaymentPicker } from "./PaymentPicker";
import { FlowSteps, Modal, StickyFooter, TxButton } from "./ui";
import { tt } from "../i18n";
import { CARDANO_BONUS_BPS, projectPurchase } from "../lib/rewards";
import { useRewards } from "../lib/useRewards";
import { IconGift } from "./icons";

const DAY = 86_400_000;
const pctOf = (part: bigint, whole: bigint) =>
  whole === 0n ? 0 : Number((part * 10_000n) / whole) / 100;
const clamp = (v: bigint, lo: bigint, hi: bigint) =>
  v < lo ? lo : v > hi ? hi : v;
const roundUp = (v: bigint) => ((v + UNIT - 1n) / UNIT) * UNIT;

export function BuyModal({
  product,
  onClose,
  nav,
}: {
  product: Product;
  onClose: () => void;
  nav: Nav;
}) {
  const {
    merchants,
    profile,
    pool,
    config,
    balance,
    stableUnit,
    wallet,
    run,
    demo,
    keyHash,
  } = useFundora();
  const merchant = merchants.find(
    (m) => m.merchant.merchantId === stringToHex(product.merchantId),
  )?.merchant;
  const level = profile?.profile.level ?? 1;
  const info = levelInfo(level);
  const minDown = minDownPayment(level, product.price);
  const maxDown = product.price - BigInt(installments(level)) * UNIT;
  const [down, setDown] = useState(minDown);
  const [done, setDone] = useState<{
    down: bigint;
    first: number;
    count: number;
    each: bigint;
    hash: string;
    method: string;
    cashback: number;
  } | null>(null);
  const [issued, setIssued] = useState<Policy | undefined>();
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [story, setStory] = useState(false);
  // Warm up what the delivery story needs while the buyer is still choosing: the map's code and the vehicle's render.
  useEffect(() => {
    const pkg = packageFor(product);
    if (!pkg) return;
    const t = window.setTimeout(() => {
      preloadMap();
      if (hasWebGL()) void import("./map/studio").then((m) => m.vehicleShot(pkg.vehicle)).catch(() => undefined);
    }, 1200);
    return () => window.clearTimeout(t);
  }, [product]);
  const inStore = product.id.startsWith("custom-");
  const [method, setMethod] = useState<MethodId>(
    inStore && demo ? "cash" : "fusd",
  );
  const { rates } = useRates();
  const payMethod = methodAvailable(method, demo, inStore) ? method : "fusd";
  const pq = payQuote(payMethod, Number(down) / Number(UNIT), rates);
  const methodLabel = `${methodById(payMethod).name} · ${money(pq.pay, pq.currency)}`;
  const rewards = useRewards();

  const q = useMemo(
    () => quote(level, product.price, Number(merchant?.feeBps ?? 0n), down),
    [level, product.price, merchant, down],
  );
  const interval = config?.intervalMs ?? 15 * DAY;
  const schedule = Array.from({ length: q.installments }, (_, i) => ({
    at: Date.now() + (i + 1) * interval,
    amount: i + 1 === q.installments ? q.lastInstallment : q.installment,
  }));

  const line = merchant?.line ?? "main";
  const lineName =
    line === "daily" ? tt("Línea cotidiana") : tt("Línea principal");
  const used = profile
    ? line === "daily"
      ? profile.profile.usedDaily
      : profile.profile.usedMain
    : 0n;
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
    cardanoDown:
      payMethod === "ada" || payMethod === "usdm" || payMethod === "djed",
  });

  const points = (profile?.profile.points ?? 0n) + q.points;
  const nextLevel = levelForPoints(points);

  // Each problem blocks the step where it can be fixed: the plan, or the payment.
  const problems = [
    !merchant && {
      text: tt("Este comercio aún no está registrado en la red."),
      at: "plan",
    },
    config?.paused && {
      text: tt("Fundora está en pausa: las nuevas compras están detenidas."),
      at: "plan",
    },
    profile?.profile.frozen && {
      text: tt("Tu perfil está congelado por una deuda en mora."),
      at: "plan",
    },
    !fits && {
      text: tt(
        "Supera tu {0} disponible ({1}). Sube la inicial o usa “Ajustar a mi línea”.",
        lineName.toLowerCase(),
        usd(available),
      ),
      at: "plan",
      line: true,
    },
    pool &&
      q.poolPayout > pool.liquidity && {
        text: tt("El pool de liquidez no puede financiar este monto ahora."),
        at: "plan",
      },
    wallet &&
      payMethod === "fusd" &&
      fusd < q.downPayment && {
        text: tt(
          "Necesitas {0} fUSD para la inicial (tienes {1}). Usa “Recargar” en tu wallet.",
          usd(q.downPayment),
          usd(fusd),
        ),
        at: "pay",
      },
  ].filter(Boolean) as { text: string; at: "plan" | "pay"; line?: boolean }[];
  const [step, setStep] = useState(0);
  const purchaseActivity = {
    kind: "purchase" as const,
    title: tt("Nuevo acuerdo creado"),
    detail: product.name,
    amount: usd(product.price),
    method: methodLabel,
    success: tt("¡Compra financiada!"),
    planId: undefined as string | undefined,
    planSnapshot: undefined as PlanSnapshot | undefined,
  };

  const buy = () =>
    run(
      "buy",
      async (c) => {
        if (product.storeOrder?.expiresAt !== undefined && product.storeOrder.expiresAt <= Date.now()) {
          throw new Error(tt("La orden venció. Solicita un código nuevo."));
        }
        // Demo: the on-ramp or swap credits the down payment in fUSD first; the contract always collects fUSD.
        if (demo && payMethod !== "fusd") await (await c.faucet(down)).submit();
        const { built, plan } = await c.purchase({
          merchantId: product.merchantId,
          price: product.price,
          downPayment: down,
        });
        purchaseActivity.planId = plan.planId;
        purchaseActivity.planSnapshot = {
          planId: plan.planId,
          productId: product.id,
          title: product.name,
          merchantId: plan.merchantId,
          price: plan.price.toString(),
          downPayment: plan.downPayment.toString(),
          principal: plan.principal.toString(),
          installment: plan.installment.toString(),
          installmentsTotal: plan.installmentsTotal,
          intervalMs: plan.intervalMs.toString(),
          firstDue: Number(plan.nextDue),
          graceMs: plan.graceMs.toString(),
          lateFeeBps: plan.lateFeeBps.toString(),
        };
        rememberPlanProduct(plan.planId, product.id);
        if (!PRODUCTS.some((p) => p.id === product.id))
          rememberPlanLabel(plan.planId, {
            name: product.name,
            image: product.image,
          });
        if (product.policy && keyHash) {
          const policy = issuePolicy(product.policy, plan.planId);
          savePolicy(keyHash, policy);
          setIssued(policy);
        }
        if (keyHash && !inStore) {
          const sh = createShipment(keyHash, product, plan.planId);
          setShipment(sh);
          setStory(!!sh);
        }
        return built;
      },
      purchaseActivity,
    ).then((hash) => {
      if (!hash) return;
      setDone({
        down,
        first: schedule[0]!.at,
        count: q.installments,
        each: q.installment,
        hash,
        method: methodLabel,
        cashback: cashback.cashback,
      });
      if (cashback.cardanoBonus > 0)
        rewards.credit({
          kind: "cardano",
          amount: cashback.cardanoBonus,
          title: product.name,
          bps: CARDANO_BONUS_BPS,
          txHash: hash,
        });
    });

  const openProfile = () =>
    run("profile", (c) => c.openProfile(), {
      kind: "profile",
      title: tt("Perfil Fundora abierto"),
      detail: tt("Nivel 1 · Semilla"),
      success: tt("Perfil creado"),
    });

  if (done) {
    return (
      <>
        {shipment && story && (
          <DeliveryOnboarding
            s={shipment}
            summary={{
              paid: usd(done.down),
              count: done.count,
              each: usd(done.each),
              first: date(done.first),
              hash: done.hash,
            }}
            onClose={() => setStory(false)}
            onTrack={() => {
              onClose();
              nav.go("envios", shipment.id);
            }}
            onPlan={() => {
              onClose();
              nav.go("financiacion");
            }}
          />
        )}
        <Modal
          title={issued ? tt("Póliza emitida") : tt("Compra financiada")}
          onClose={onClose}
        >
          <div className="flex flex-col items-center py-2 text-center">
            {shipment ? (
              <button
                onClick={() => setStory(true)}
                className="group flex w-full items-center gap-3 rounded-2xl p-3 text-left ring-1 transition hover:brightness-[0.98]"
                style={{
                  background: VEHICLES[shipment.vehicle].accentSoft,
                  ["--tw-ring-color" as string]: `${VEHICLES[shipment.vehicle].accent}55`,
                }}
              >
                <span className="grid h-[64px] w-[92px] shrink-0 place-items-center overflow-hidden rounded-xl bg-white">
                  <VehicleShot
                    vehicle={shipment.vehicle}
                    className="h-[60px] w-[88px]"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-bold uppercase tracking-wider text-slate">
                    {tt("Tu envío")} ·{" "}
                    <span className="font-mono">{shipment.id}</span>
                  </span>
                  <span className="mt-0.5 block font-display text-[16px] font-bold leading-tight">
                    {tt(
                      "Va en {0} · llega en {1}",
                      VEHICLES[shipment.vehicle].name.toLowerCase(),
                      etaText(shipment),
                    )}
                  </span>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[13px] font-semibold text-moss">
                    {tt("Ver la entrega")} <ArrowRight size={13} />
                  </span>
                </span>
              </button>
            ) : (
              <Doodle
                name={issued ? "loving" : "dancing"}
                className="pop h-44 w-56"
              />
            )}
            <h3 className="mt-3 font-display text-[26px] font-bold tracking-tight">
              {issued ? tt("¡Ya estás protegido!") : tt("¡Listo! Ya es tuyo")}
            </h3>
            {issued && (
              <div className="mt-3 w-full rounded-2xl border border-mist bg-white p-4 text-left">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[12.5px] font-semibold uppercase tracking-wider text-slate">
                    {tt("Póliza N.º")}
                  </p>
                  <span className="rounded-full bg-mint px-2.5 py-0.5 text-[12px] font-bold text-deal">
                    {tt("Vigente")}
                  </span>
                </div>
                <p className="tabular mt-0.5 font-display text-[19px] font-bold">
                  {issued.number}
                </p>
                <p className="mt-1 text-[13.5px] text-slate">
                  {tt(
                    "{0} · {1} · vigente hasta el {2}",
                    issued.name,
                    issued.insured,
                    date(issued.endsAt),
                  )}
                </p>
              </div>
            )}
            <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-slate">
              {tt("Pagaste")} <b className="text-ink">{usd(done.down)}</b>{" "}
              {tt("hoy por")} <b className="text-ink">{product.name}</b>
              {tt(". Te quedan {0} cuotas de", done.count)}{" "}
              <b className="text-ink">{usd(done.each)}</b>
              {tt(", la primera el {0}.", date(done.first))}
            </p>
            <div className="mt-5 grid w-full grid-cols-2 gap-3 text-left">
              <div className="rounded-2xl bg-fog p-3.5">
                <p className="text-[12.5px] text-slate">
                  {issued
                    ? tt("La aseguradora recibió")
                    : tt("El comercio recibió")}
                </p>
                <p className="tabular font-display text-lg font-bold">
                  {usd(q.price - q.merchantFee)}
                </p>
              </div>
              <div className="rounded-2xl bg-mint p-3.5">
                <p className="text-[12.5px] text-slate">
                  {tt("Puntos ganados")}
                </p>
                <p className="tabular font-display text-lg font-bold text-moss">
                  {tt("+{0} pts", q.points.toString())}
                </p>
              </div>
            </div>
            <div className="mt-3 w-full rounded-2xl border border-mist p-3.5 text-left text-[13px]">
              <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-slate">
                {tt("Comprobante on-chain")}
              </p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="text-slate">{tt("Pagado con")}</dt>
                <dd className="text-right font-semibold">{done.method}</dd>
                <dt className="text-slate">{tt("Transacción")}</dt>
                <dd className="text-right">
                  {demo ? (
                    <span className="font-mono font-semibold">
                      {shortHash(done.hash)}
                    </span>
                  ) : (
                    <a
                      href={explorerTx(done.hash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono font-semibold text-moss hover:underline"
                    >
                      {shortHash(done.hash)} <ExternalLink size={12} />
                    </a>
                  )}
                </dd>
                <dt className="text-slate">{tt("Red")}</dt>
                <dd className="text-right font-semibold">
                  {tt(
                    "Cardano {0} · ₳ {1} de comisión",
                    NETWORK_LABEL,
                    NETWORK_FEE_ADA.toFixed(2),
                  )}
                </dd>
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
                <span className="flex-1 font-semibold">
                  {tt(
                    "Paga tus cuotas a tiempo y gana {0} de cashback.",
                    `$${done.cashback.toFixed(2)}`,
                  )}
                </span>
                <ArrowRight size={16} />
              </button>
            )}
            <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
              {shipment && (
                <button
                  onClick={() => {
                    onClose();
                    nav.go("envios", shipment.id);
                  }}
                  className="btn-neon inline-flex h-12 shrink-0 sm:flex-1 items-center justify-center gap-2 px-5"
                >
                  <IconTruck size={19} weight="fill" /> {tt("Seguir mi envío")}
                </button>
              )}
              <button
                onClick={() => {
                  onClose();
                  nav.go("financiacion");
                }}
                className={`${shipment ? "btn-ghost" : "btn-ink"} h-12 shrink-0 sm:flex-1 px-5`}
              >
                {tt("Ver mi financiación")}
              </button>
              {!shipment && (
                <button
                  onClick={() => {
                    onClose();
                    nav.go("explorar");
                  }}
                  className="btn-ghost h-12 shrink-0 sm:flex-1 px-5"
                >
                  {tt("Seguir explorando")}
                </button>
              )}
            </div>
            {demo && (
              <p className="mt-3 text-[12.5px] text-slate">
                {tt("Modo demo: compra simulada, sin blockchain.")}
              </p>
            )}
          </div>
        </Modal>
      </>
    );
  }

  const chips: { label: string; value: bigint }[] = [
    {
      label: tt("Mínimo {0}%", pctOf(minDown, product.price).toFixed(0)),
      value: minDown,
    },
    ...[60, 75]
      .map((p) => ({
        label: `${p}%`,
        value: clamp(
          roundUp((product.price * BigInt(p)) / 100n),
          minDown,
          maxDown,
        ),
      }))
      .filter((c) => c.value > minDown && c.value < maxDown),
  ];
  const planProblems = problems.filter((p) => p.at === "plan");
  // The line problem has its own alert, with the fix, next to the down payment.
  const shown = step === 0 ? planProblems.filter((p) => !p.line) : problems;
  const merchantName =
    merchant?.name ?? MERCHANT_NAMES[product.merchantId] ?? product.merchantId;
  const payLabel =
    payMethod === "fusd" ? usd(down) : money(pq.pay, pq.currency);

  return (
    <Modal
      title={product.policy ? tt("Paga tu póliza") : tt("Financia tu compra")}
      onClose={onClose}
      wide
    >
      <FlowSteps
        steps={[tt("Tu plan"), tt("Pago")]}
        at={step}
        onJump={setStep}
      />

      {/* What is being financed, always in view */}
      <div className="mt-5 flex items-center gap-3.5 rounded-[1.25rem] border border-mist p-3">
        <ProductPhoto
          image={product.image}
          alt=""
          eager
          className="h-16 w-16 shrink-0 rounded-2xl sm:h-[72px] sm:w-[88px]"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[16px] font-bold leading-tight sm:text-[17px]">
            {product.name}
          </p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[13px] text-slate">
            <Store size={13} /> {merchantName}
            {merchant && (
              <BadgeCheck
                size={14}
                className="shrink-0 text-moss"
                aria-label={tt("Comercio verificado")}
              />
            )}
          </p>
          <div className="mt-1.5 hidden flex-wrap gap-1.5 sm:flex">
            <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2 py-0.5 text-[11.5px] font-bold text-moss">
              <Sparkles size={12} weight="fill" /> {tt("0% de interés")}
            </span>
            <span className="inline-flex items-center rounded-full border border-lav-line bg-lav-soft px-2 py-0.5 text-[11.5px] font-semibold text-lav-ink">
              {tt("{0} cuotas", installments(level))}
            </span>
          </div>
        </div>
        <p className="tabular shrink-0 font-display text-[20px] font-bold sm:text-[24px]">
          {usd(product.price)}
        </p>
      </div>

      {step === 0 ? (
        <div
          key="plan"
          className="rise mt-4 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_250px]"
        >
          <div className="flex min-w-0 flex-col gap-4">
            <div className="rounded-[1.25rem] border border-mist p-4 md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[15px] font-bold">
                  {tt("¿Cuánto pagas hoy?")}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-fog py-0.5 pl-0.5 pr-2.5 text-[12px] font-semibold text-slate">
                  <LevelBadge level={level} size={22} />
                  {tt(
                    "Nivel {0} · {1} · inicial mín. {2}%",
                    level,
                    info.name,
                    Number((info.downPaymentBps * 100n) / BPS),
                  )}
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <p className="font-display text-[36px] font-bold leading-none tracking-tight tabular-nums">
                  {usd(down)}
                </p>
                <span className="text-sm font-semibold text-slate">
                  {tt("{0}% hoy", pctOf(down, product.price).toFixed(0))}
                </span>
              </div>
              <input
                type="range"
                aria-label={tt("Inicial")}
                min={Number(minDown / UNIT)}
                max={Math.max(Number(minDown / UNIT), Number(maxDown / UNIT))}
                step={1}
                value={Number(down / UNIT)}
                onChange={(e) =>
                  setDown(
                    clamp(BigInt(e.target.value) * UNIT, minDown, maxDown),
                  )
                }
                className="range mt-4 w-full"
                style={
                  {
                    "--fill": `${maxDown > minDown ? pctOf(down - minDown, maxDown - minDown) : 0}%`,
                  } as CSSProperties
                }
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
              </div>
              {!fits && (
                <div
                  className="mt-3 flex flex-col gap-3 rounded-2xl bg-[#fff3d6] p-3 text-[13px] font-semibold text-[#7a4a00] sm:flex-row sm:items-center"
                  role="alert"
                >
                  <span className="flex min-w-0 flex-1 items-start gap-2">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <span>
                      {tt(
                        "Esta compra usa {0} y tienes {1} disponibles.",
                        usd(q.principal),
                        usd(available),
                      )}
                    </span>
                  </span>
                  {canFit && (
                    <button
                      onClick={() => setDown(fitDown)}
                      className="btn-ink h-10 shrink-0 self-start px-4 text-[13px] sm:self-auto"
                    >
                      {tt("Ajustar a mi línea ({0})", usd(fitDown, 0))}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-[1.25rem] border border-mist p-4 md:p-5">
              <p className="text-[15px] font-bold">
                {tt(
                  "Luego, {0} cuotas de {1}",
                  q.installments,
                  usd(q.installment),
                )}{" "}
                <span className="font-medium text-slate">
                  {tt("cada {0} días", Math.round(interval / DAY))}
                </span>
              </p>
              <ol className="relative mt-3 flex flex-col">
                <TimelineRow
                  first
                  label={tt("Hoy · inicial")}
                  value={usd(down)}
                  active
                />
                {schedule.map((s, i) => (
                  <TimelineRow
                    key={i}
                    label={tt("Cuota {0} · {1}", i + 1, date(s.at))}
                    value={usd(s.amount)}
                    last={i === schedule.length - 1}
                  />
                ))}
              </ol>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-mist pt-3 text-[13px]">
                <span className="text-slate">{tt("Intereses")}</span>
                <span className="text-right font-bold text-deal">$0.00</span>
                <span className="text-slate">{tt("Total que pagas")}</span>
                <span className="text-right font-extrabold">
                  {usd(product.price)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="on-dark rounded-[1.25rem] bg-ink p-4 text-white">
              <div className="flex items-baseline justify-between">
                <p className="text-[13px] font-semibold text-white/70">
                  {lineName}
                </p>
                <p className="text-[12px] text-white/50">
                  {tt("de {0}", usd(limit, 0))}
                </p>
              </div>
              <p className="mt-1 font-display text-xl font-bold tabular-nums">
                {usd(available)}{" "}
                <span className="text-[13px] font-medium text-white/60">
                  {tt("disponible")}
                </span>
              </p>
              <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-white/35"
                  style={{ width: `${Math.min(100, pctOf(used, limit))}%` }}
                />
                <div
                  className={`h-full transition-[width] duration-300 ${fits ? "bg-neon" : "bg-red-400"}`}
                  style={{
                    width: `${Math.min(100 - Math.min(100, pctOf(used, limit)), pctOf(q.principal, limit))}%`,
                  }}
                />
              </div>
              <p
                className={`mt-2 text-[12px] ${fits ? "text-white/60" : "font-semibold text-red-300"}`}
              >
                {tt("Esta compra usa {0}", usd(q.principal))}
                {fits
                  ? ""
                  : tt(" · excede por {0}", usd(q.principal - available))}
              </p>
            </div>
            <div className="rounded-[1.25rem] bg-mint p-4">
              <p className="text-[12px] font-bold uppercase tracking-wider text-moss">
                {tt("Pagando a tiempo ganas")}
              </p>
              <p className="tabular mt-1.5 flex items-center justify-between text-[14px]">
                <span>{tt("Puntos Fundora Club")}</span>
                <b className="text-deal">
                  {tt("+{0} pts", q.points.toString())}
                </b>
              </p>
              <p className="tabular mt-1 flex items-center justify-between text-[14px]">
                <span>{tt("Cashback")}</span>
                <b className="text-deal">+${cashback.total.toFixed(2)}</b>
              </p>
              {profile && nextLevel > level && (
                <p className="mt-2.5 flex items-center gap-2 border-t border-moss/15 pt-2.5 text-[13px] font-semibold">
                  <LevelBadge level={nextLevel} size={24} />{" "}
                  {tt(
                    "Con esta inicial subes a nivel {0} · {1}",
                    nextLevel,
                    LEVEL_NAMES[nextLevel - 1],
                  )}
                </p>
              )}
            </div>
            <Doodle
              name={product.policy ? "meditating" : "unboxing"}
              className="mx-auto hidden h-32 w-40 md:block"
            />
          </div>
        </div>
      ) : (
        <div key="pago" className="rise mt-4 flex flex-col gap-4">
          <PaymentPicker
            amountUsd={Number(down) / Number(UNIT)}
            method={payMethod}
            onChange={setMethod}
            demo={demo}
            inStore={inStore}
          />
          <div className="rounded-[1.25rem] border border-mist p-4 md:p-5">
            <p className="text-[15px] font-bold">{tt("Resumen")}</p>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-[13.5px]">
              <dt className="text-slate">{tt("Hoy · inicial")}</dt>
              <dd className="tabular text-right font-bold">{payLabel}</dd>
              <dt className="text-slate">{tt("Cuotas")}</dt>
              <dd className="tabular text-right font-semibold">
                {tt(
                  "{0} × {1}, desde el {2}",
                  q.installments,
                  usd(q.installment),
                  date(schedule[0]!.at),
                )}
              </dd>
              <dt className="text-slate">
                {product.policy
                  ? tt("La aseguradora recibe hoy")
                  : tt("El comercio recibe hoy")}
              </dt>
              <dd className="tabular text-right font-semibold">
                {usd(q.price - q.merchantFee)}
              </dd>
              <dt className="text-slate">{tt("Red")}</dt>
              <dd className="text-right font-semibold">
                {tt(
                  "Cardano {0} · ₳ {1} de comisión",
                  NETWORK_LABEL,
                  NETWORK_FEE_ADA.toFixed(2),
                )}
              </dd>
              <dt className="border-t border-mist pt-1.5 font-bold">
                {tt("Total que pagas")}
              </dt>
              <dd className="tabular border-t border-mist pt-1.5 text-right font-extrabold">
                {usd(product.price)}{" "}
                <span className="font-bold text-deal">
                  · {tt("0% de interés")}
                </span>
              </dd>
            </dl>
          </div>
          <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-slate">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-moss" />
            {tt(
              "El contrato inteligente verifica la inicial de tu nivel, tu línea disponible y que el comercio cobre al instante. Paga a tiempo para subir de nivel; pagar tarde suma un recargo de {0}% y baja un nivel.",
              ((config?.lateFeeBps ?? 500) / 100).toString(),
            )}
          </p>
        </div>
      )}

      {shown.length > 0 && (
        <div
          className="mt-4 flex flex-col gap-1.5 rounded-2xl bg-[#fff3d6] p-3.5 text-[13.5px] text-[#7a4a00]"
          role="alert"
        >
          {shown.map((p) => (
            <p key={p.text} className="flex gap-2">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {p.text}
            </p>
          ))}
        </div>
      )}

      <StickyFooter>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] text-slate">{tt("Hoy pagas")}</p>
            <p className="tabular truncate text-[14.5px]">
              <b className="text-[17px]">{payLabel}</b>{" "}
              <span className="text-slate">
                {tt("+ {0} cuotas de {1}", q.installments, usd(q.installment))}
              </span>
            </p>
          </div>
          <div className="flex gap-2 [&>*:last-child]:flex-1 sm:[&>*:last-child]:flex-none">
            {step === 1 && (
              <button
                type="button"
                onClick={() => setStep(0)}
                className="btn-ghost h-12 shrink-0 px-4 text-[14.5px] sm:px-5"
              >
                {tt("Atrás")}
              </button>
            )}
            {step === 0 ? (
              <button
                type="button"
                disabled={planProblems.length > 0}
                onClick={() => setStep(1)}
                className="btn-neon inline-flex h-12 shrink-0 items-center justify-center gap-2 px-5 text-[14.5px] disabled:opacity-45 sm:px-6"
              >
                {tt("Elegir cómo pagar")} <ArrowRight size={17} weight="bold" />
              </button>
            ) : !wallet ? (
              <button
                onClick={() => product.storeOrder ? nav.openWalletFor(product.storeOrder.url) : nav.openWallet()}
                className="btn-ink inline-flex h-12 shrink-0 items-center justify-center gap-2 px-5 text-[14.5px]"
              >
                {tt("Conectar wallet")} <ArrowRight size={17} />
              </button>
            ) : !profile ? (
              <TxButton
                label={tt("Abrir mi perfil Fundora (gratis, una vez)")}
                busyKey="profile"
                onClick={openProfile}
                className="btn-ink h-12 shrink-0 px-5 text-[14.5px]"
              />
            ) : (
              <TxButton
                label={
                  <>
                    <Check size={17} /> {tt("Pagar {0} y financiar", payLabel)}
                  </>
                }
                busyKey="buy"
                onClick={buy}
                disabled={problems.length > 0}
                className="btn-neon h-12 shrink-0 px-5 text-[14.5px]"
              />
            )}
          </div>
        </div>
      </StickyFooter>
    </Modal>
  );
}

function TimelineRow({
  label,
  value,
  active = false,
  first = false,
  last = false,
}: {
  label: string;
  value: string;
  active?: boolean;
  first?: boolean;
  last?: boolean;
}) {
  return (
    <li className="relative flex items-center gap-3 py-1.5 pl-1">
      <span className="relative flex w-4 justify-center self-stretch">
        {!first && <span className="absolute top-0 h-1/2 w-px bg-mist" />}
        {!last && <span className="absolute bottom-0 h-1/2 w-px bg-mist" />}
        <span
          className={`relative z-10 my-auto h-3.5 w-3.5 rounded-full border-2 ${active ? "border-ink bg-neon" : "border-[#c5d3ce] bg-white"}`}
        />
      </span>
      <span
        className={`flex-1 text-[13.5px] ${active ? "font-bold" : "text-slate"}`}
      >
        {label}
      </span>
      <span
        className={`text-[14px] tabular-nums ${active ? "font-bold" : "font-semibold"}`}
      >
        {value}
      </span>
    </li>
  );
}
