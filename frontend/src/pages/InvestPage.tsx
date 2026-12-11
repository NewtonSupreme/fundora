import { Fundora, formatUnits, parseUnits } from "fundora-off-chain";
import { Coins, Landmark, Percent, PiggyBank } from "lucide-react";
import { useState } from "react";

import type { Nav } from "../App";
import { ConnectPrompt, PageHeader, Panel, Progress, SectionTitle, Skeleton, TxButton } from "../components/ui";
import { pct, usd } from "../lib/format";
import { useFundora } from "../lib/store";

export function InvestPage({ nav }: { nav: Nav }) {
  const { pool, wallet, balance, stableUnit, lpUnit, run, config } = useFundora();
  const [dep, setDep] = useState("100");
  const [wd, setWd] = useState("");
  const lp = balance[lpUnit] ?? 0n;
  const fusd = balance[stableUnit] ?? 0n;
  const sharePrice = pool && pool.state.totalShares > 0n ? Number(pool.nav) / Number(pool.state.totalShares) : 1;
  const utilization = pool && pool.nav > 0n ? Number(pool.state.outstanding) / Number(pool.nav) : 0;
  const parse = (s: string) => {
    try {
      return parseUnits(s || "0");
    } catch {
      return 0n;
    }
  };
  const depAmount = parse(dep);
  const wdShares = parse(wd);
  const depShares = pool ? Fundora.sharesFor(pool, depAmount) : 0n;
  const wdValue = pool ? Fundora.redeemValue(pool, wdShares) : 0n;

  const stats = [
    { icon: Landmark, label: "Liquidez disponible", value: pool ? usd(pool.liquidity) : null },
    { icon: Coins, label: "Crédito en la calle", value: pool ? usd(pool.state.outstanding) : null },
    { icon: PiggyBank, label: "Valor por fLP", value: pool ? `$${sharePrice.toFixed(4)}` : null },
    { icon: Percent, label: "Utilización", value: pool ? pct(utilization * 100) : null },
  ];

  return (
    <>
      <PageHeader title="Invertir en el pool" subtitle="El pool financia las compras. Gana con la comisión que paga cada comercio y con los recargos por mora: el valor de tu fLP sube con cada venta." />
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(({ icon: Icon, label, value }) => (
            <div key={label} className="card flex items-center gap-4 p-4">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100 text-moss">
                <Icon size={26} />
              </span>
              <div>
                <p className="text-sm font-medium">{label}</p>
                {value ? <p className="text-2xl font-extrabold">{value}</p> : <Skeleton className="mt-1 h-7 w-28" />}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="card p-6">
            <SectionTitle title="Depositar fUSD" />
            {!wallet ? (
              <ConnectPrompt onConnect={nav.openWallet} />
            ) : (
              <>
                <label className="text-sm text-slate" htmlFor="dep">
                  Monto (tienes {usd(fusd)})
                </label>
                <input id="dep" value={dep} onChange={(e) => setDep(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-xl border border-mist px-4 py-3 text-xl font-bold outline-none focus:border-neon" />
                <p className="mt-2 text-sm text-slate">Recibes ≈ {formatUnits(depShares)} fLP</p>
                <TxButton
                  label="Depositar"
                  busyKey="deposit"
                  disabled={depAmount <= 0n || depAmount > fusd || config?.paused}
                  className="btn-neon mt-4 w-full py-3"
                  onClick={() =>
                    void run("deposit", async (c) => (await c.deposit(depAmount)).built, { kind: "deposit", title: "Depósito en el pool", amount: usd(depAmount), success: "Depósito enviado" })
                  }
                />
                {config?.paused && <p className="mt-2 text-sm text-amber-700">Los depósitos están en pausa.</p>}
              </>
            )}
          </div>
          <div className="card p-6">
            <SectionTitle title="Retirar" />
            {!wallet ? (
              <ConnectPrompt onConnect={nav.openWallet} />
            ) : (
              <>
                <label className="text-sm text-slate" htmlFor="wd">
                  fLP a quemar (tienes {formatUnits(lp)} fLP ≈ {pool ? usd(Fundora.redeemValue(pool, lp)) : "—"})
                </label>
                <div className="mt-1 flex gap-2">
                  <input id="wd" value={wd} onChange={(e) => setWd(e.target.value)} inputMode="decimal" className="w-full rounded-xl border border-mist px-4 py-3 text-xl font-bold outline-none focus:border-neon" />
                  <button onClick={() => setWd(formatUnits(lp, 6).replace(/,/g, ""))} className="btn-ghost px-4">
                    Máx
                  </button>
                </div>
                <p className="mt-2 text-sm text-slate">Recibes ≈ {usd(wdValue)}</p>
                <TxButton
                  label="Retirar"
                  busyKey="withdraw"
                  disabled={wdShares <= 0n || wdShares > lp}
                  className="btn-moss mt-4 w-full py-3"
                  onClick={() =>
                    void run("withdraw", async (c) => (await c.withdraw(wdShares)).built, { kind: "withdraw", title: "Retiro del pool", amount: usd(wdValue), success: "Retiro enviado" })
                  }
                />
                <p className="mt-2 text-xs text-slate">Los retiros nunca se pausan. Se pagan con la liquidez disponible del pool.</p>
              </>
            )}
          </div>
        </div>

        <div className="card-dark mt-5 p-6">
          <p className="text-lg font-extrabold">De dónde sale el rendimiento</p>
          <div className="mt-3 grid gap-4 text-sm text-white/80 md:grid-cols-3">
            <p>
              <b className="text-white">Comisión del comercio (MDR).</b> En una compra de $150 con 4% de comisión, el pool adelanta $54 y cobra $60 en cuotas: +$6 para los inversionistas.
            </p>
            <p>
              <b className="text-white">Recargos por mora.</b> {((config?.lateFeeBps ?? 500) / 100).toString()}% sobre cada cuota pagada tarde, directo al pool.
            </p>
            <p>
              <b className="text-white">Riesgo acotado.</b> Inicial de 20–60% según nivel, líneas pequeñas al empezar y perfiles congelados tras 28 días de mora.
            </p>
          </div>
          <Progress value={utilization} className="mt-5 bg-white/10" />
          <p className="mt-1.5 text-xs text-white/60">Utilización del pool</p>
        </div>
      </Panel>
    </>
  );
}
