import { useEffect, useState } from "react";

import { BuyModal } from "./components/BuyModal";
import { useTour, WelcomeTour } from "./components/Onboarding";
import { BottomNav, Sidebar } from "./components/Sidebar";
import { SimulatorModal } from "./components/SimulatorModal";
import { StoreModal } from "./components/StoreModal";
import { readOrderLink, type StoreOrder } from "./lib/storeOrders";
import { Toasts } from "./components/Toasts";
import { Topbar } from "./components/Topbar";
import { DemoBar, Modal, NotDeployed } from "./components/ui";
import { WalletModal } from "./components/WalletModal";
import { PaymentReceipt, type PaymentReceiptData } from "./components/PaymentReceipt";
import { ProductDetailsModal } from "./components/ProductDetailsModal";
import { Doodle } from "./components/Art";
import { consumeDiditReturn } from "./lib/didit";
import { useFundora } from "./lib/store";
import type { Product } from "./lib/catalog";
import { ActivityPage } from "./pages/ActivityPage";
import { ClubPage } from "./pages/ClubPage";
import { DeliveryPage } from "./pages/DeliveryPage";
import { ExplorePage } from "./pages/ExplorePage";
import { FinancingPage } from "./pages/FinancingPage";
import { HomePage } from "./pages/HomePage";
import { InstallmentsPage } from "./pages/InstallmentsPage";
import { InvestPage } from "./pages/InvestPage";
import { LoansPage } from "./pages/LoansPage";
import { MerchantsPage } from "./pages/MerchantsPage";
import { ModalitiesPage } from "./pages/ModalitiesPage";
import { PaymentsPage } from "./pages/PaymentsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { RewardsPage } from "./pages/RewardsPage";
import { KycPage } from "./pages/KycPage";
import { LandingPage } from "./pages/LandingPage";
import { LegalPage } from "./pages/LegalPage";
import { InsurancePage } from "./pages/InsurancePage";
import { SettingsPage } from "./pages/SettingsPage";
import { SupportPage } from "./pages/SupportPage";
import { WalletPage } from "./pages/WalletPage";
import { tt } from "./i18n";

export type Page =
  | "inicio"
  | "financiacion"
  | "explorar"
  | "cuotas"
  | "comercios"
  | "club"
  | "invertir"
  | "prestamos"
  | "actividad"
  | "wallet"
  | "configuracion"
  | "soporte"
  | "perfil"
  | "seguros"
  | "modalidades"
  | "pagos"
  | "recompensas"
  | "verificacion"
  | "legal"
  | "conoce"
  | "envios"
  | "pagar";

export type Nav = {
  go: (page: Page, query?: string) => void;
  buy: (product: Product) => void;
  details: (product: Product) => void;
  openWallet: () => void;
  openWalletFor: (handoff: string) => void;
  /** "Simula tu compra". */
  simulate: () => void;
  /** Pay in a store (the QR button). */
  payInStore: () => void;
};

// Coming back from Didit (?verificationSessionId=…) lands on the verification page.
consumeDiditReturn();

const readHash = (): { page: Page; query: string } => {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const q = raw.indexOf("?");
  const page = (q < 0 ? raw : raw.slice(0, q)) || "inicio";
  const query = q < 0 ? "" : raw.slice(q + 1);
  try {
    return { page: page as Page, query: page === "pagar" || page === "prestamos" ? query : decodeURIComponent(query) };
  } catch {
    return { page: page as Page, query: "" };
  }
};

export function App() {
  const [route, setRoute] = useState(readHash);
  const [buying, setBuying] = useState<Product | null>(null);
  const [productDetails, setProductDetails] = useState<Product | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);
  const [walletHandoff, setWalletHandoff] = useState<string>();
  const [simulating, setSimulating] = useState(false);
  const [inStore, setInStore] = useState(false);
  const [storeOrder, setStoreOrder] = useState<StoreOrder | null>();
  const { deployed, demo, profile, keyHash } = useFundora();
  const [paymentReceipt, setPaymentReceipt] = useState<PaymentReceiptData | null>(null);
  const [frozenNoticeFor, setFrozenNoticeFor] = useState<string | null>(null);
  const tour = useTour(route.page !== "pagar");

  useEffect(() => {
    const onPayment = (event: Event) => setPaymentReceipt((event as CustomEvent<PaymentReceiptData>).detail);
    window.addEventListener("fundora:payment-sent", onPayment);
    return () => window.removeEventListener("fundora:payment-sent", onPayment);
  }, []);

  useEffect(() => {
    if (profile?.profile.frozen && keyHash) setFrozenNoticeFor(keyHash);
  }, [profile?.profile.frozen, keyHash]);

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
    details: setProductDetails,
    openWallet: () => { setWalletHandoff(undefined); setWalletOpen(true); },
    openWalletFor: (handoff) => { setWalletHandoff(handoff); setWalletOpen(true); },
    simulate: () => setSimulating(true),
    payInStore: () => { setStoreOrder(undefined); setInStore(true); },
  };

  // A payment link (#/pagar?m=…&a=…) opens checkout over the home page.
  useEffect(() => {
    if (route.page !== "pagar") return;
    const order = readOrderLink(window.location.href);
    window.history.replaceState(null, "", "#/inicio");
    setRoute({ page: "inicio", query: "" });
    setStoreOrder(order);
    setInStore(true);
  }, [route.page, route.query]);

  const pages: Record<Page, JSX.Element> = {
    inicio: <HomePage nav={nav} />,
    financiacion: <FinancingPage nav={nav} />,
    explorar: <ExplorePage nav={nav} query={route.query} />,
    cuotas: <InstallmentsPage nav={nav} />,
    envios: <DeliveryPage nav={nav} query={route.query} />,
    comercios: <MerchantsPage nav={nav} />,
    club: <ClubPage nav={nav} />,
    invertir: <InvestPage nav={nav} />,
    prestamos: <LoansPage nav={nav} query={route.query} />,
    actividad: <ActivityPage nav={nav} />,
    wallet: <WalletPage nav={nav} />,
    configuracion: <SettingsPage />,
    soporte: <SupportPage nav={nav} />,
    perfil: <ProfilePage nav={nav} />,
    seguros: <InsurancePage nav={nav} />,
    modalidades: <ModalitiesPage nav={nav} />,
    pagos: <PaymentsPage nav={nav} />,
    recompensas: <RewardsPage nav={nav} />,
    verificacion: <KycPage nav={nav} />,
    legal: <LegalPage nav={nav} query={route.query} />,
    conoce: <LandingPage nav={nav} />,
    pagar: <HomePage nav={nav} />,
  };

  // The marketing site is a full-bleed page, outside the app shell.
  if (route.page === "conoce") {
    return (
      <>
        <LandingPage nav={nav} />
        {walletOpen && <WalletModal handoff={walletHandoff} onClose={() => setWalletOpen(false)} />}
        <Toasts />
      </>
    );
  }

  return (
    <div className="flex h-full bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">{tt("Ir al contenido")}</a>
      <Sidebar page={route.page} nav={nav} />
      <div className="flex min-w-0 flex-1 flex-col">
        <main id="main" className="scroll-thin relative flex-1 overflow-y-auto overflow-x-hidden pb-[96px] lg:pb-0">
          <div className="brand-wash pointer-events-none absolute inset-x-0 top-0 h-[460px]" aria-hidden />
          <div className="relative mx-auto max-w-[1480px]">
            <Topbar nav={nav} />
            {demo ? <DemoBar /> : !deployed && <NotDeployed />}
            <div key={route.page} className="rise">
              {pages[route.page] ?? pages.inicio}
            </div>
          </div>
        </main>
      </div>
      <BottomNav page={route.page} nav={nav} />
      {buying && <BuyModal product={buying} onClose={() => setBuying(null)} nav={nav} />}
      {productDetails && <ProductDetailsModal product={productDetails} onClose={() => setProductDetails(null)} onBuy={() => { const product = productDetails; setProductDetails(null); setBuying(product); }} />}
      {walletOpen && <WalletModal handoff={walletHandoff} onClose={() => setWalletOpen(false)} />}
      {simulating && <SimulatorModal onClose={() => setSimulating(false)} nav={nav} />}
      {inStore && <StoreModal key={storeOrder ? `${storeOrder.merchant}-${storeOrder.reference ?? storeOrder.amount}` : "scanner"} initialOrder={storeOrder} onClose={() => setInStore(false)} nav={nav} />}
      {paymentReceipt && <PaymentReceipt receipt={paymentReceipt} onClose={() => setPaymentReceipt(null)} />}
      {frozenNoticeFor && frozenNoticeFor === keyHash && (
        <Modal title={tt("Tu perfil está congelado")} onClose={() => setFrozenNoticeFor(null)}>
          <div className="relative overflow-hidden rounded-[1.4rem] border border-red-200 bg-red-50 px-5 pb-4 pt-5">
            <Doodle name="loving" className="absolute -right-2 -top-2 h-28 w-28 opacity-70" />
            <div className="relative max-w-[75%]">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-red-100 text-red-700"><span aria-hidden>!</span></span>
              <h3 className="mt-3 font-display text-[21px] font-extrabold leading-tight">{tt("Lamentamos que hayas perdido tus beneficios")}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-red-950">{tt("Un acuerdo pasó a mora y el protocolo congeló tu perfil en nivel 1. No puedes financiar compras nuevas. Revisa tus cuotas o contacta soporte para conocer el siguiente paso.")}</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button className="btn-ghost h-10 px-4 text-[13px]" onClick={() => { setFrozenNoticeFor(null); nav.go("soporte"); }}>{tt("Hablar con soporte")}</button>
            <button className="btn-ink h-10 px-5 text-[13px]" onClick={() => { setFrozenNoticeFor(null); nav.go("cuotas"); }}>{tt("Ver mis cuotas")}</button>
          </div>
        </Modal>
      )}
      {tour.open && route.page !== "legal" && route.page !== "verificacion" && <WelcomeTour nav={nav} onClose={tour.close} lostHint={tour.lostHint} />}
      <Toasts />
    </div>
  );
}
