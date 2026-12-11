import { useEffect, useState } from "react";

import { BuyModal } from "./components/BuyModal";
import { BottomNav, Sidebar } from "./components/Sidebar";
import { SimulatorModal } from "./components/SimulatorModal";
import { readPaymentLink, StoreModal } from "./components/StoreModal";
import { Toasts } from "./components/Toasts";
import { Topbar } from "./components/Topbar";
import { DemoBar, NotDeployed } from "./components/ui";
import { WalletModal } from "./components/WalletModal";
import { useFundora } from "./lib/store";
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
  | "soporte"
  | "pagar";

export type Nav = {
  go: (page: Page, query?: string) => void;
  buy: (product: Product) => void;
  openWallet: () => void;
  /** "Simula tu compra". */
  simulate: () => void;
  /** Pay in a store (the QR button). */
  payInStore: () => void;
};

const readHash = (): { page: Page; query: string } => {
  const [page, query = ""] = window.location.hash.replace(/^#\/?/, "").split("?");
  return { page: (page || "inicio") as Page, query: decodeURIComponent(query) };
};

export function App() {
  const [route, setRoute] = useState(readHash);
  const [buying, setBuying] = useState<Product | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [inStore, setInStore] = useState(false);
  const { deployed, demo } = useFundora();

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
    simulate: () => setSimulating(true),
    payInStore: () => setInStore(true),
  };

  // A payment link (#/pagar?m=…&a=…) opens checkout over the home page.
  useEffect(() => {
    if (route.page !== "pagar") return;
    const product = readPaymentLink(window.location.hash);
    window.history.replaceState(null, "", "#/inicio");
    setRoute({ page: "inicio", query: "" });
    if (product) setBuying(product);
  }, [route.page]);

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
    pagar: <HomePage nav={nav} />,
  };

  return (
    <div className="flex h-full bg-ink">
      <Sidebar page={route.page} nav={nav} />
      <div className="flex min-w-0 flex-1 flex-col">
        <main id="main" className="scroll-thin flex-1 overflow-y-auto overflow-x-hidden pb-[76px] lg:pb-0">
          <Topbar nav={nav} />
          {demo ? <DemoBar /> : !deployed && <NotDeployed />}
          <div key={route.page} className="rise">
            {pages[route.page] ?? pages.inicio}
          </div>
        </main>
      </div>
      <BottomNav page={route.page} nav={nav} />
      {buying && <BuyModal product={buying} onClose={() => setBuying(null)} nav={nav} />}
      {walletOpen && <WalletModal onClose={() => setWalletOpen(false)} />}
      {simulating && <SimulatorModal onClose={() => setSimulating(false)} nav={nav} />}
      {inStore && <StoreModal onClose={() => setInStore(false)} nav={nav} />}
      <Toasts />
    </div>
  );
}
