import { useEffect, useState } from "react";

import { BuyModal } from "./components/BuyModal";
import { Sidebar } from "./components/Sidebar";
import { Toasts } from "./components/Toasts";
import { Topbar } from "./components/Topbar";
import { WalletModal } from "./components/WalletModal";
import type { Product } from "./lib/catalog";
import { ActivityPage } from "./pages/ActivityPage";
import { ClubPage } from "./pages/ClubPage";
import { ExplorePage } from "./pages/ExplorePage";
import { FinancingPage } from "./pages/FinancingPage";
import { HomePage } from "./pages/HomePage";
import { InstallmentsPage } from "./pages/InstallmentsPage";
import { InvestPage } from "./pages/InvestPage";
import { MerchantsPage } from "./pages/MerchantsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SupportPage } from "./pages/SupportPage";
import { WalletPage } from "./pages/WalletPage";

export type Page =
  | "inicio"
  | "financiacion"
  | "explorar"
  | "cuotas"
  | "comercios"
  | "club"
  | "invertir"
  | "actividad"
  | "wallet"
  | "configuracion"
  | "soporte";

export type Nav = {
  go: (page: Page, query?: string) => void;
  buy: (product: Product) => void;
  openWallet: () => void;
};

const readHash = (): { page: Page; query: string } => {
  const [page, query = ""] = window.location.hash.replace(/^#\/?/, "").split("?");
  return { page: (page || "inicio") as Page, query: decodeURIComponent(query) };
};

export function App() {
  const [route, setRoute] = useState(readHash);
  const [buying, setBuying] = useState<Product | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);

  useEffect(() => {
    const onHash = () => {
      setRoute(readHash());
      document.getElementById("main")?.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const nav: Nav = {
    go: (page, query) => {
      window.location.hash = `/${page}${query ? `?${encodeURIComponent(query)}` : ""}`;
    },
    buy: setBuying,
    openWallet: () => setWalletOpen(true),
  };

  const pages: Record<Page, JSX.Element> = {
    inicio: <HomePage nav={nav} />,
    financiacion: <FinancingPage nav={nav} />,
    explorar: <ExplorePage nav={nav} query={route.query} />,
    cuotas: <InstallmentsPage nav={nav} />,
    comercios: <MerchantsPage nav={nav} />,
    club: <ClubPage nav={nav} />,
    invertir: <InvestPage nav={nav} />,
    actividad: <ActivityPage nav={nav} />,
    wallet: <WalletPage nav={nav} />,
    configuracion: <SettingsPage />,
    soporte: <SupportPage nav={nav} />,
  };

  return (
    <div className="flex h-full bg-ink">
      <Sidebar page={route.page} nav={nav} />
      <div className="flex min-w-0 flex-1 flex-col">
        <main id="main" className="scroll-thin flex-1 overflow-y-auto">
          <Topbar nav={nav} />
          <div key={route.page} className="rise">
            {pages[route.page] ?? pages.inicio}
          </div>
        </main>
      </div>
      {buying && <BuyModal product={buying} onClose={() => setBuying(null)} nav={nav} />}
      {walletOpen && <WalletModal onClose={() => setWalletOpen(false)} />}
      <Toasts />
    </div>
  );
}
