import { LEVEL_NAMES, planStatus } from "fundora-off-chain";
import { useState } from "react";

import type { Nav } from "../App";
import { NETWORK_LABEL } from "../lib/chain";
import { ada } from "../lib/format";
import { useFundora } from "../lib/store";
import { LevelBadge } from "./Art";
import { Avatar } from "./Avatar";
import { Bell, ChevronRight, HelpCircle, Search, WalletCards } from "./icons";
import { tt } from "../i18n";
import { LanguagePicker } from "./LanguagePicker";

const pill = "flex h-11 items-center gap-2 rounded-full bg-white/80 px-3.5 text-[14px] font-semibold text-ink ring-1 ring-black/[0.06] backdrop-blur transition hover:bg-white";

/** The header over every screen: level, search, network, wallet and alerts. */
export function Topbar({ nav }: { nav: Nav }) {
  const { wallet, balance, plans, keyHash, profile } = useFundora();
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const now = Date.now();
  const alerts = plans.filter(({ plan }) => {
    const s = planStatus(plan, now);
    return s !== "current" || Number(plan.nextDue) - now < 3 * 86_400_000;
  }).length;
  const level = profile?.profile.level ?? null;

  const search = (compact = false) => (
    <form
      role="search"
      className={`flex h-[46px] min-w-0 flex-1 items-center gap-3 rounded-full bg-white px-4 shadow-[0_6px_18px_-12px_rgba(14,19,17,0.35)] ring-1 ring-black/[0.05] focus-within:ring-2 focus-within:ring-ink md:h-[52px] md:px-5 ${compact ? "" : "md:max-w-[560px]"}`}
      onSubmit={(e) => {
        e.preventDefault();
        nav.go("explorar", q.trim());
        setSearchOpen(false);
      }}
    >
      <Search size={20} className="text-ink/70" />
      <input
        autoFocus={compact}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={tt("¿Qué quieres comprar hoy?")}
        aria-label={tt("Buscar productos o comercios")}
        className="w-full min-w-0 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink/55 md:text-[15.5px]"
      />
    </form>
  );

  const levelPill = (
    <button onClick={() => (wallet ? nav.go("club") : nav.openWallet())} className={`${pill} pl-1.5`} aria-label={level ? tt("Nivel {0}, ver Fundora Club", level) : tt("Conectar wallet")}>
      {level ? <LevelBadge level={level} size={34} /> : <Avatar seed={keyHash} size={34} />}
      <span className="whitespace-nowrap">{level ? tt("Nivel {0}", level) : wallet ? tt("Mi perfil") : tt("Ingresar")}</span>
      {level && <span className="hidden text-slate xl:inline">· {LEVEL_NAMES[level - 1]}</span>}
    </button>
  );

  const bell = (
    <button onClick={() => nav.go("cuotas")} aria-label={alerts ? tt("{0} pagos por atender", alerts) : tt("Notificaciones")} className={`${pill} relative w-11 justify-center px-0`}>
      <Bell size={22} />
      {alerts > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" />}
    </button>
  );

  return (
    <header className="relative px-4 pb-3 pt-3 md:px-7 md:pb-5 md:pt-6">
      {/* Keep the mobile header to one compact row; reveal search only on request. */}
      <div className="flex items-center gap-1.5 md:hidden">
        {levelPill}
        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => setSearchOpen((open) => !open)} aria-label={tt("Buscar productos o comercios")} aria-expanded={searchOpen} className={`${pill} w-10 justify-center px-0`}>
            <Search size={20} />
          </button>
          <LanguagePicker compact />
          <button onClick={() => nav.go("soporte")} aria-label={tt("Ayuda")} className={`${pill} w-11 justify-center px-0`}>
            <HelpCircle size={22} />
          </button>
          {bell}
        </div>
      </div>
      {searchOpen && <div className="mt-2.5 md:hidden">{search(true)}</div>}

      {/* tablet & desktop: one row */}
      <div className="hidden items-center gap-3 md:flex">
        {search()}
        <div className="ml-auto flex shrink-0 items-center gap-2.5">
          <LanguagePicker />
          <button onClick={() => nav.go("configuracion")} className={pill}>
            <span className="h-2.5 w-2.5 rounded-full bg-neon ring-4 ring-neon/25" />
            {NETWORK_LABEL}
            <ChevronRight size={14} weight="bold" className="text-slate" />
          </button>
          <button onClick={() => (wallet ? nav.go("wallet") : nav.openWallet())} aria-label={wallet ? tt("Wallet") : tt("Conectar wallet")} className={pill}>
            <WalletCards size={20} />
            <span className="tabular">{wallet ? ada(balance.lovelace ?? 0n) : tt("Conectar wallet")}</span>
          </button>
          {bell}
          {levelPill}
        </div>
      </div>
    </header>
  );
}
