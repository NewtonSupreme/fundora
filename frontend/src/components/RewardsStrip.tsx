import type { Nav } from "../App";
import { tt } from "../i18n";
import { BOOSTS, bpsLabel, CASHBACK_BPS, cashbackRate, REFERRAL_USD } from "../lib/rewards";
import { useFundora } from "../lib/store";
import { useRewards } from "../lib/useRewards";
import { ArrowRight, IconFire, IconGift } from "./icons";

/** Home: the buyer's cashback at a glance, and why paying on time pays. */
export function RewardsStrip({ nav }: { nav: Nav }) {
  const { wallet, demo, profile } = useFundora();
  const r = useRewards();
  const connected = Boolean(wallet || demo);
  const level = profile?.profile.level ?? 1;
  const rate = cashbackRate({ level, streak: r.streak });
  const topBoost = Math.max(...Object.values(BOOSTS).map((b) => b.bps));

  return (
    <section className="card-dark on-dark relative mt-7 overflow-hidden p-5 md:p-6">
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-neon/25 blur-3xl" />
      <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
        <span className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/10 md:grid">
          <IconGift size={30} className="text-neon" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-bold uppercase tracking-wider text-neon">{tt("Fundora Rewards")}</p>
          <h2 className="mt-1 font-display text-[20px] font-bold leading-tight tracking-tight md:text-[22px]">
            {tt("Paga a tiempo y recibe hasta {0} de cashback", bpsLabel(CASHBACK_BPS[5]! * 2))}
          </h2>
          <p className="mt-1 text-[13.5px] text-white/70">
            {tt("Rachas x2, comercios Boost +{0} e invita amigos: {1} cada uno.", bpsLabel(topBoost), `$${REFERRAL_USD}`)}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 md:w-[300px]">
          <div className="rounded-2xl bg-white/[0.08] p-3.5 ring-1 ring-white/10">
            <p className="text-[12px] font-semibold text-white/60">{tt("Tu cashback")}</p>
            <p className="tabular font-display text-[21px] font-bold text-neon">${(connected ? r.balance : 0).toFixed(2)}</p>
          </div>
          <div className="rounded-2xl bg-white/[0.08] p-3.5 ring-1 ring-white/10">
            <p className="flex items-center gap-1 text-[12px] font-semibold text-white/60">
              <IconFire size={14} className="text-[#ff9f43]" /> {tt("Tu tasa")}
            </p>
            <p className="tabular font-display text-[21px] font-bold">{bpsLabel(rate.totalBps)}</p>
          </div>
        </div>
        <button onClick={() => nav.go("recompensas")} className="btn-neon inline-flex h-11 shrink-0 items-center justify-center gap-2 px-5 text-[14px]">
          {tt("Ver recompensas")} <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}
