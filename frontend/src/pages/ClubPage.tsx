import { LEVELS, levelInfo, UNIT } from "fundora-off-chain";

import type { Nav } from "../App";
import { Doodle, LevelBadge } from "../components/Art";
import { CheckCircle2, Lock, TrendingDown, TrendingUp } from "../components/icons";
import { Avatar } from "../components/Avatar";
import { ConnectPrompt, PageHeader, Panel, Progress } from "../components/ui";
import { shortHash, usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

export function ClubPage({ nav }: { nav: Nav }) {
  const { wallet, profile, keyHash, address } = useFundora();
  const p = profile?.profile;
  const level = p?.level ?? 1;
  const next = LEVELS.find((l) => l.level === level + 1);
  const current = levelInfo(level);
  const points = Number(p?.points ?? 0n);
  const progress = next ? (points - current.threshold) / (next.threshold - current.threshold) : 1;
  return (
    <>
      <PageHeader title="Fundora Club" subtitle={tt("Seis niveles. Cada pago a tiempo te acerca al siguiente: más línea, menos inicial y más cuotas.")} />
      <Panel>
        {!wallet ? (
          <ConnectPrompt onConnect={nav.openWallet} />
        ) : (
          <div className="card-dark on-dark relative mb-6 flex flex-wrap items-center gap-6 overflow-hidden p-6 md:p-7">
            <Doodle name="groovy" ink="#ffffff" className="pointer-events-none absolute -bottom-3 right-2 hidden h-44 w-56 opacity-90 xl:block" />
            <div className="relative">
              <Avatar seed={keyHash} size={84} />
              <LevelBadge level={level} size={40} className="absolute -bottom-1 -right-2 shadow-lg" />
            </div>
            <div className="min-w-[220px] flex-1">
              <p className="text-sm text-white/60">{address ? (address.startsWith("addr") ? shortHash(address, 14, 8) : address) : ""}</p>
              <p className="font-display text-3xl font-bold">{tt("Nivel {0} ·", level)}{" "}<span className="text-gradient">{current.name}</span>
              </p>
              <p className="mt-1 text-white/75">
                {tt("{0} puntos", points)}{" "}{next ? tt("· te faltan {0} para {1}", next.threshold - points, next.name) : tt("· nivel máximo")}
              </p>
              <Progress value={progress} className="mt-3 max-w-md !bg-white/10" />
            </div>
            <div className="relative grid grid-cols-2 gap-3 text-sm xl:mr-56">
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-white/60">{tt("Pagos tardíos")}</p>
                <p className="font-display text-xl font-bold">{p ? String(p.latePayments) : "—"}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-white/60">{tt("Acuerdos activos")}</p>
                <p className="font-display text-xl font-bold">{p ? String(p.activePlans) : "—"}</p>
              </div>
            </div>
          </div>
        )}

        {/* The ladder: where you are among the six levels */}
        <div className="card mb-6 overflow-x-auto p-5">
          <div className="relative flex min-w-[560px] justify-between">
            <div className="absolute left-[8%] right-[8%] top-[34px] h-1.5 rounded-full bg-mist" />
            <div
              className="absolute left-[8%] top-[34px] h-1.5 rounded-full bg-ink transition-[width] duration-700"
              style={{ width: `${(Math.min(Math.max(level - 1 + (next ? progress : 0), 0), 5) / 5) * 84}%` }}
            />
            {LEVELS.map((l) => {
              const reached = l.level <= level;
              return (
                <div key={l.level} className="relative flex w-[16%] flex-col items-center text-center">
                  <span className={`grid h-[70px] w-[70px] place-items-center rounded-full ${l.level === level ? "bg-neon ring-[6px] ring-neon/25" : reached ? "bg-mint" : "bg-fog"}`}>
                    <LevelBadge level={l.level} size={52} muted={!reached} />
                  </span>
                  <p className={`mt-2 text-[13.5px] font-bold ${reached ? "" : "text-slate"}`}>{l.name}</p>
                  <p className="text-[11px] text-slate">{tt("{0} pts", l.threshold)}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {LEVELS.map((l) => {
            const reached = l.level <= level;
            const isCurrent = l.level === level && !!p;
            return (
              <div key={l.level} className={`card relative p-5 ${isCurrent ? "!border-ink ring-1 ring-ink" : ""}`}>
                <div className="flex items-center justify-between">
                  <span className="relative">
                    <LevelBadge level={l.level} size={52} muted={!reached} />
                    {!reached && <Lock size={18} className="absolute -bottom-0.5 -right-1 rounded-full bg-white p-0.5 text-slate" />}
                  </span>
                  {isCurrent && <span className="rounded-full bg-neon px-3 py-1 text-xs font-bold text-ink">{tt("Tu nivel")}</span>}
                </div>
                <p className="mt-3 font-display text-lg font-bold">{tt("Nivel {0} · {1}", l.level, l.name)}</p>
                <p className="text-[12.5px] text-slate">{tt("Desde {0} puntos", l.threshold)}</p>
                <ul className="mt-3 space-y-1.5 text-sm">
                  <li className="flex justify-between">
                    <span className="text-slate">{tt("Línea principal")}</span>
                    <b>{usd(l.mainLimit, 0)}</b>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate">{tt("Línea cotidiana")}</span>
                    <b>{usd((l.dailyLimit / UNIT) * UNIT, 0)}</b>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate">{tt("Inicial mínima")}</span>
                    <b>{Number(l.downPaymentBps) / 100}%</b>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate">{tt("Cuotas")}</span>
                    <b>{tt("{0} cada 14 días", l.installments)}</b>
                  </li>
                </ul>
              </div>
            );
          })}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Rule icon={<TrendingUp size={22} />} title={tt("Gana puntos")} body={tt("1 punto por cada $1 de inicial y 2 puntos por cada $1 de cuota pagada a tiempo. Los puntos te suben de nivel automáticamente, on-chain.")} />
          <Rule icon={<TrendingDown size={22} />} title={tt("Pagar tarde cuesta")} body={tt("Una cuota pagada después del vencimiento + gracia lleva un recargo del 5% y te baja un nivel.")} />
          <Rule icon={<CheckCircle2 size={22} />} title={tt("Todo verificable")} body={tt("Tu nivel y tus puntos viven en el datum de tu NFT de perfil. El contrato los calcula; nadie puede editarlos a mano.")} />
        </div>
      </Panel>
    </>
  );
}

function Rule({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="card p-5">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-mint text-ink">{icon}</span>
      <p className="mt-3 font-bold">{title}</p>
      <p className="mt-1 text-[14px] leading-relaxed text-slate">{body}</p>
    </div>
  );
}
