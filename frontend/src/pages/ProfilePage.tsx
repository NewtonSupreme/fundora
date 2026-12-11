import { levelInfo, LEVELS } from "fundora-off-chain";

import type { Nav, Page } from "../App";
import { LevelBadge } from "../components/Art";
import { Avatar } from "../components/Avatar";
import {
  type AppIcon,
  ChevronRight,
  IconBag,
  IconChart,
  IconCrown,
  IconScales,
  IconShield,
  IconStore,
  IconUser,
  Activity,
  ArrowRight,
  HelpCircle,
  LogOut,
  Settings,
  Wallet,
} from "../components/icons";
import { DemoButton, Notice } from "../components/ui";
import { NETWORK_LABEL } from "../lib/chain";
import { shortHash } from "../lib/format";
import { useFundora } from "../lib/store";

/** "Perfil": the phone's home for everything that is not shopping or paying. */
export function ProfilePage({ nav }: { nav: Nav }) {
  const { wallet, profile, keyHash, address, disconnect, demo } = useFundora();
  const p = profile?.profile;
  const level = p?.level ?? 1;
  const info = levelInfo(level);
  const next = LEVELS.find((l) => l.level === level + 1);
  const points = Number(p?.points ?? 0n);

  const tiles: { icon: AppIcon; label: string; go: Page }[] = [
    { icon: IconUser, label: "Tu wallet", go: "wallet" },
    { icon: IconBag, label: "Tus compras", go: "financiacion" },
    { icon: HelpCircle, label: "Centro de ayuda", go: "soporte" },
  ];
  const rows: { icon: AppIcon; label: string; hint?: string; go: Page }[] = [
    { icon: IconCrown, label: "Fundora Club", hint: "Niveles, beneficios y puntos", go: "club" },
    { icon: IconShield, label: "Mis seguros", hint: "Pólizas de carro, salud y hogar en cuotas", go: "seguros" },
    { icon: IconChart, label: "Fundora Earn", hint: "Invierte en el pool de crédito", go: "invertir" },
    { icon: IconScales, label: "Cómo funciona", hint: "Modalidades, niveles y reglas", go: "modalidades" },
    { icon: IconStore, label: "Comercios", hint: "Tiendas y cobros con QR", go: "comercios" },
    { icon: Activity, label: "Actividad", hint: "Tus transacciones on-chain", go: "actividad" },
    { icon: Settings, label: "Configuración", hint: `Red ${NETWORK_LABEL}`, go: "configuracion" },
  ];

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-14 md:px-7">
      <div className="flex items-center justify-between gap-4 pt-1">
        <div className="min-w-0">
          <p className="text-[19px] text-slate">Hola</p>
          <h1 className="truncate font-display text-[34px] font-bold leading-tight tracking-tight">{wallet ? (demo ? "Carlos" : wallet.name) : "Bienvenido"}</h1>
          {address && <p className="mt-0.5 truncate text-[13px] text-slate">{address.startsWith("addr") ? shortHash(address, 12, 6) : address}</p>}
        </div>
        <Avatar seed={keyHash} size={64} />
      </div>

      <div className="grid grid-cols-3 gap-3">
        {tiles.map(({ icon: Icon, label, go }) => (
          <button key={label} onClick={() => (wallet || go === "soporte" ? nav.go(go) : nav.openWallet())} className="card card-hover flex flex-col items-center gap-2.5 px-2 pb-4 pt-5 text-center">
            <Icon duo size={38} />
            <span className="text-[14px] font-medium leading-tight">{label}</span>
          </button>
        ))}
      </div>

      {!wallet && (
        <Notice title="Conecta tu wallet Cardano" action={<button onClick={nav.openWallet} className="link text-[14.5px]">Conectar</button>}>
          Así vemos tu línea de crédito, tus cuotas y tu nivel. ¿Sin wallet? <DemoButton className="link" label="Prueba el modo demo" />
        </Notice>
      )}

      <button onClick={() => nav.go("club")} className="card card-hover flex items-center justify-between gap-4 px-5 py-5 text-left">
        <div className="min-w-0">
          <p className="font-display text-[28px] font-bold leading-none">Nivel {level}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-[15px] text-slate">
            <LevelBadge level={level} size={26} /> {wallet && p ? `${points} puntos` : info.name}
          </p>
          {wallet && p && next && <p className="mt-1 text-[12.5px] text-slate">Te faltan {next.threshold - points} para {next.name}</p>}
        </div>
        <span className="btn-neon inline-flex h-12 shrink-0 items-center px-5 font-display text-[16px] tracking-tight">fundora club</span>
      </button>

      <section>
        <h2 className="mb-1 font-display text-[24px] font-bold tracking-tight">Información</h2>
        <div className="divide-y divide-mist">
          {rows.map(({ icon: Icon, label, hint, go }) => (
            <button key={label} onClick={() => nav.go(go)} className="flex w-full items-center gap-4 py-4 text-left transition hover:opacity-75">
              <Icon size={28} />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-medium">{label}</span>
                {hint && <span className="block text-[13px] text-slate">{hint}</span>}
              </span>
              <ChevronRight size={22} />
            </button>
          ))}
        </div>
      </section>

      <button
        onClick={() => nav.go("invertir")}
        className="on-dark group relative flex min-h-[104px] items-center overflow-hidden rounded-[1.375rem] bg-[radial-gradient(130%_180%_at_0%_100%,#1b4a37_0%,#0e1311_60%)] px-6 text-left text-white"
      >
        <span className="relative z-10">
          <span className="block font-display text-[20px] font-bold">Gana con Fundora Earn</span>
          <span className="mt-0.5 inline-flex items-center gap-1.5 text-[15px] font-semibold text-white/85">
            Tu fUSD financia compras reales <ArrowRight size={16} weight="bold" className="transition group-hover:translate-x-0.5" />
          </span>
        </span>
        <Wallet duo size={60} className="absolute right-5 top-1/2 -translate-y-1/2 rotate-[-8deg] text-white" />
      </button>

      {wallet && (
        <button onClick={disconnect} className="flex items-center justify-between py-2 text-left text-[17px] font-medium">
          {demo ? "Salir del modo demo" : "Desconectar wallet"}
          <LogOut size={26} />
        </button>
      )}
      <p className="text-[13px] text-slate">Fundora · {NETWORK_LABEL} · Cardano</p>
    </div>
  );
}
