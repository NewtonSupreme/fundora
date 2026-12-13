import { stringToHex } from "@meshsdk/core";
import { installments, levelInfo, lineLimit, minDownPayment, UNIT } from "fundora-off-chain";
import { useState } from "react";

import type { Nav } from "../App";
import { CATEGORY_ICON, ProductPhoto } from "../components/Art";
import { IconBag, Lock, Search } from "../components/icons";
import { PageHeader, Panel } from "../components/ui";
import { CATEGORIES, type Category, MERCHANT_CATEGORY, MERCHANT_NAMES, PRODUCTS } from "../lib/catalog";
import { usd } from "../lib/format";
import { useFundora } from "../lib/store";
import { tt } from "../i18n";

/** The lowest level whose line can finance `price` at its minimum down payment. */
function levelNeeded(price: bigint, line: "main" | "daily") {
  for (let level = 1; level <= 6; level++) {
    if (price - minDownPayment(level, price) <= lineLimit(line, level)) return level;
  }
  return 7;
}

export function ExplorePage({ nav, query }: { nav: Nav; query: string }) {
  const { merchants, profile } = useFundora();
  const initialCat = query.startsWith("cat:") ? (query.slice(4) as Category) : null;
  const [cat, setCat] = useState<Category | null>(initialCat);
  const [text, setText] = useState(initialCat ? "" : query);
  const level = profile?.profile.level ?? 1;
  const merchantOf = (id: string) => merchants.find((m) => m.merchant.merchantId === stringToHex(id))?.merchant;

  const items = PRODUCTS.filter((p) => {
    if (cat && MERCHANT_CATEGORY[p.merchantId] !== cat) return false;
    const t = text.trim().toLowerCase();
    return !t || `${p.name} ${merchantOf(p.merchantId)?.name ?? p.merchantId} ${p.blurb}`.toLowerCase().includes(t);
  });

  return (
    <>
      <PageHeader doodle="strolling" title={tt("Explorar ofertas")} subtitle={tt("Elige lo que necesitas, paga una inicial y lleva el resto en cuotas cada 15 días, con 0% de interés.")}>
        <div className="flex h-12 w-full items-center gap-2.5 rounded-full bg-white sm:max-w-xs px-4 ring-1 ring-mist focus-within:ring-2 focus-within:ring-ink">
          <Search size={20} className="text-ink/70" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={tt("Buscar en ofertas")} aria-label={tt("Buscar productos")} className="w-full bg-transparent text-[15px] outline-none placeholder:text-ink/50" />
        </div>
      </PageHeader>
      <Panel>
        <div className="rail -mx-4 mb-5 !gap-2.5 scroll-px-4 px-4 md:mx-0 md:flex-wrap md:px-0">
          <button onClick={() => setCat(null)} aria-pressed={cat === null} className="chip h-12 px-5 text-[15px]">
            <IconBag duo size={22} />{" "}{tt("Todo")}</button>
          {CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICON[c.id];
            return (
              <button key={c.id} onClick={() => (c.id === "insurance" ? nav.go("seguros") : setCat(c.id))} aria-pressed={cat === c.id} className="chip h-12 px-5 text-[15px]">
                <Icon duo size={22} /> {c.label}
              </button>
            );
          })}
        </div>
        <p className="mb-3 text-[14px] text-slate">
          {items.length} {items.length === 1 ? tt("producto") : tt("productos")}
        </p>
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
          {items.map((p) => {
            const merchant = merchantOf(p.merchantId);
            const line = merchant?.line ?? (MERCHANT_CATEGORY[p.merchantId] === "daily" || p.merchantId === "farmaciasalud" ? "daily" : "main");
            const need = levelNeeded(p.price, line);
            const count = installments(Math.max(level, 1));
            const down = minDownPayment(level, p.price);
            const locked = need > level;
            return (
              <button key={p.id} onClick={() => nav.details(p)} className="card card-hover group flex flex-col overflow-hidden text-left">
                <div className="relative">
                  <ProductPhoto image={p.image} alt={p.name} className="aspect-square w-full sm:aspect-[4/3]" />
                  <span className="absolute left-2.5 top-2.5 rounded-full border border-lav-line bg-lav-soft px-2.5 py-0.5 text-[12px] font-semibold text-lav-ink">
                    {tt("{0} cuotas", count)}</span>
                  {locked && (
                    <span className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-center gap-1 rounded-full bg-ink/85 px-2 py-1 text-[11.5px] font-bold text-white backdrop-blur">
                      <Lock size={12} weight="bold" />{" "}{tt("Nivel")}{" "}{need > 6 ? "6+" : need} · {levelInfo(Math.min(need, 6)).name}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col px-3.5 pb-4 pt-3 md:px-4">
                  <p className="line-clamp-2 text-[15px] font-medium leading-snug">{p.name}</p>
                  <p className="mt-0.5 text-[12.5px] text-slate">{merchant?.name ?? MERCHANT_NAMES[p.merchantId] ?? p.merchantId}</p>
                  <div className="mt-auto pt-2.5">
                    {p.was !== undefined && <p className="tabular text-[13px] text-slate line-through">{usd(p.was)}</p>}
                    <p className="flex items-baseline gap-2">
                      <span className="tabular font-display text-[22px] font-bold">{usd(p.price, 0)}</span>
                      {p.was !== undefined && <span className="text-[14px] font-bold text-deal">-{Math.round(Number(((p.was - p.price) * 100n) / p.was))}%</span>}
                    </p>
                    <p className="text-[12.5px] leading-snug text-slate">
                      {tt("{0} hoy + {1}×{2}", usd(down, 0), count, usd(((p.price - down) / BigInt(count) / UNIT) * UNIT, 0))}</p>
                    <span className="mt-1.5 inline-block text-[12.5px] text-slate">{line === "daily" ? tt("Línea cotidiana") : tt("Línea principal")}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </Panel>
    </>
  );
}
