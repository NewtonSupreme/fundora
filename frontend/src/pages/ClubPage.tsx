import { LEVELS, levelInfo, UNIT } from "fundora-off-chain";
import { CheckCircle2, Lock, TrendingDown, TrendingUp } from "lucide-react";

import type { Nav } from "../App";
import { Emblem } from "../components/Art";
import { Avatar } from "../components/Avatar";
import { levelIcon } from "../components/SimulatorModal";
import { ConnectPrompt, PageHeader, Panel, Progress } from "../components/ui";
import { shortHash, usd } from "../lib/format";
import { useFundora } from "../lib/store";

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
      <PageHeader title="Fundora Club" subtitle="Seis niveles. Cada pago a tiempo te acerca al siguiente: más línea, menos inicial y más cuotas." />
      <Panel>
        {!wallet ? (
          <ConnectPrompt onConnect={nav.openWallet} />
        ) : (
          <div className="card-dark relative mb-6 flex flex-wrap items-center gap-6 overflow-hidden p-6">
            <div className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full bg-neon/15 blur-3xl" />
            <div className="relative">
              <Avatar seed={keyHash} size={84} />
              <Emblem icon={levelIcon(level)} size={44} className="absolute -bottom-2 -right-3 drop-shadow-lg" />
            </div>
            <div className="min-w-[220px] flex-1">
              <p className="text-sm text-white/60">{address ? (address.startsWith("addr") ? shortHash(address, 14, 8) : address) : ""}</p>
              <p className="text-3xl font-extrabold">
                Nivel {level} · <span className="text-gradient">{current.name}</span>
              </p>
              <p className="mt-1 text-white/75">
                {points} puntos {next ? `· te faltan ${next.threshold - points} para ${next.name}` : "· nivel máximo"}
              </p>
              <Progress value={progress} className="mt-3 max-w-md bg-white/10" />
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-white/60">Pagos tardíos</p>
                <p className="text-xl font-extrabold">{p ? String(p.latePayments) : "—"}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-white/60">Acuerdos activos</p>
                <p className="text-xl font-extrabold">{p ? String(p.activePlans) : "—"}</p>
              </div>
            </div>
          </div>
        )}

        {/* The ladder: where you are among the six levels */}
        <div className="card mb-6 overflow-x-auto p-5">
          <div className="relative flex min-w-[560px] justify-between">
            <div className="absolute left-[8%] right-[8%] top-[34px] h-1.5 rounded-full bg-mist" />
            <div
              className="absolute left-[8%] top-[34px] h-1.5 rounded-full bg-gradient-to-r from-neon-2 to-neon transition-[width] duration-700"
              style={{ width: `${(Math.min(Math.max(level - 1 + (next ? progress : 0), 0), 5) / 5) * 84}%` }}
            />
            {LEVELS.map((l) => {
              const reached = l.level <= level;
              return (
                <div key={l.level} className="relative flex w-[16%] flex-col items-center text-center">
                  <span className={`grid h-[70px] w-[70px] place-items-center rounded-full border-4 ${l.level === level ? "border-neon bg-white shadow-[0_0_0_6px_rgba(30,227,138,0.18)]" : reached ? "border-emerald-200 bg-white" : "border-mist bg-paper"}`}>
                    <Emblem icon={levelIcon(l.level)} size={40} className={reached ? "art-float" : "opacity-40 grayscale"} />
                  </span>
                  <p className={`mt-2 text-[13px] font-extrabold ${reached ? "" : "text-slate"}`}>{l.name}</p>
                  <p className="text-[11px] text-slate">{l.threshold} pts</p>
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
              <div key={l.level} className={`card relative p-5 ${isCurrent ? "ring-2 ring-neon" : ""}`}>
                <div className="flex items-center justify-between">
                  <span className="relative">
                    <Emblem icon={levelIcon(l.level)} size={52} className={reached ? "" : "opacity-50 grayscale"} />
                    {!reached && <Lock size={14} className="absolute -bottom-0.5 -right-1 rounded-full bg-white p-0.5 text-slate" />}
                  </span>
                  {isCurrent && <span className="rounded-md bg-neon px-2 py-0.5 text-xs font-bold text-ink">Tu nivel</span>}
                </div>
                <p className="mt-3 text-lg font-extrabold">
                  Nivel {l.level} · {l.name}
                </p>
                <p className="text-[12.5px] text-slate">Desde {l.threshold} puntos</p>
                <ul className="mt-3 space-y-1.5 text-sm">
                  <li className="flex justify-between">
                    <span className="text-slate">Línea principal</span>
                    <b>{usd(l.mainLimit, 0)}</b>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate">Línea cotidiana</span>
                    <b>{usd((l.dailyLimit / UNIT) * UNIT, 0)}</b>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate">Inicial mínima</span>
                    <b>{Number(l.downPaymentBps) / 100}%</b>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate">Cuotas</span>
                    <b>{l.installments} cada 14 días</b>
                  </li>
                </ul>
              </div>
            );
          })}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Rule icon={<TrendingUp size={18} />} title="Gana puntos" body="1 punto por cada $1 de inicial y 2 puntos por cada $1 de cuota pagada a tiempo. Los puntos te suben de nivel automáticamente, on-chain." />
          <Rule icon={<TrendingDown size={18} />} title="Pagar tarde cuesta" body="Una cuota pagada después del vencimiento + gracia lleva un recargo del 5% y te baja un nivel." />
          <Rule icon={<CheckCircle2 size={18} />} title="Todo verificable" body="Tu nivel y tus puntos viven en el datum de tu NFT de perfil. El contrato los calcula; nadie puede editarlos a mano." />
        </div>
      </Panel>
    </>
  );
}

function Rule({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="card p-5">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-moss">{icon}</span>
      <p className="mt-2 font-bold">{title}</p>
      <p className="text-sm text-slate">{body}</p>
    </div>
  );
}
