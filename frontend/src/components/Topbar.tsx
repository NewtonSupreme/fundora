import { planStatus } from "fundora-off-chain";
import { Bell, ChevronRight, Menu, Search, WalletCards } from "lucide-react";
import { useState } from "react";

import type { Nav, Page } from "../App";
import { NETWORK_LABEL } from "../lib/chain";
import { ada } from "../lib/format";
import { useFundora } from "../lib/store";
import { Avatar } from "./Avatar";

const MOBILE: [Page, string][] = [
  ["inicio", "Inicio"],
  ["financiacion", "Mi financiación"],
  ["explorar", "Explorar"],
  ["cuotas", "Mis cuotas"],
  ["comercios", "Comercios"],
  ["club", "Fundora Club"],
  ["invertir", "Invertir"],
  ["actividad", "Actividad"],
  ["wallet", "Wallet"],
  ["configuracion", "Configuración"],
  ["soporte", "Soporte"],
];

export function Topbar({ nav }: { nav: Nav }) {
  const { wallet, balance, plans, keyHash } = useFundora();
  const [q, setQ] = useState("");
  const [menu, setMenu] = useState(false);
  const now = Date.now();
  const alerts = plans.filter(({ plan }) => {
    const s = planStatus(plan, now);
    return s !== "current" || Number(plan.nextDue) - now < 3 * 86_400_000;
  }).length;

  return (
    <header className="relative flex items-center gap-2 px-4 pb-4 pt-4 sm:gap-3 md:px-7 md:pb-5 md:pt-5">
      <button className="-ml-1 shrink-0 rounded-xl p-1.5 text-white lg:hidden" aria-label="Menú" onClick={() => setMenu((m) => !m)}>
        <Menu />
      </button>
      {menu && (
        <div className="absolute left-4 top-16 z-30 flex w-56 flex-col rounded-2xl border border-line bg-ink-2 p-2 shadow-2xl lg:hidden">
          {MOBILE.map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                nav.go(id);
                setMenu(false);
              }}
              className="rounded-lg px-3 py-2 text-left text-white/85 hover:bg-white/5"
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <form
        className="flex h-11 min-w-0 max-w-[560px] flex-1 items-center gap-2.5 rounded-2xl bg-white px-3.5 shadow-[0_0_0_1px_rgba(255,255,255,0.1)] md:h-12 md:gap-3 md:px-4"
        onSubmit={(e) => {
          e.preventDefault();
          nav.go("explorar", q.trim());
        }}
      >
        <Search size={20} className="shrink-0 text-ink" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar productos, comercios o proyectos..."
          aria-label="Buscar"
          className="w-full min-w-0 bg-transparent text-[14.5px] text-ink outline-none placeholder:text-slate"
        />
      </form>
      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
        <button
          onClick={() => nav.go("configuracion")}
          className="hidden h-12 items-center gap-2 rounded-2xl border border-line px-4 text-[15px] font-semibold text-white md:flex"
        >
          <span className="h-3 w-3 rounded-full border-[3px] border-neon" />
          {NETWORK_LABEL}
          <ChevronRight size={14} className="text-neon" />
        </button>
        <button
          onClick={() => (wallet ? nav.go("wallet") : nav.openWallet())}
          aria-label={wallet ? "Wallet" : "Conectar wallet"}
          className="flex h-11 items-center gap-2 rounded-2xl border border-line px-3 text-[15px] font-semibold text-white transition hover:border-neon/60 md:h-12 md:px-4"
        >
          <WalletCards size={20} className="text-neon" />
          <span className="hidden sm:inline">{wallet ? ada(balance.lovelace ?? 0n) : "Conectar wallet"}</span>
        </button>
        <button onClick={() => nav.go("cuotas")} aria-label="Notificaciones" className="relative grid h-11 w-9 place-items-center text-white sm:w-12 md:h-12">
          <Bell size={24} />
          {alerts > 0 && (
            <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-red-500 text-[11px] font-bold">
              {alerts}
            </span>
          )}
        </button>
        <button onClick={() => (wallet ? nav.go("club") : nav.openWallet())} aria-label="Perfil" className="hidden sm:block">
          <Avatar seed={keyHash} size={48} />
        </button>
      </div>
    </header>
  );
}
