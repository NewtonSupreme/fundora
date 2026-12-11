import { stringToHex } from "@meshsdk/core";
import { installments, levelInfo, lineLimit, minDownPayment, UNIT } from "fundora-off-chain";
import { Lock, Search } from "lucide-react";
import { useState } from "react";

import type { Nav } from "../App";
import { Emblem, ProductArt } from "../components/Art";
import { PageHeader, Panel } from "../components/ui";
import { CATEGORIES, type Category, MERCHANT_CATEGORY, MERCHANT_NAMES, PRODUCTS } from "../lib/catalog";
import { usd } from "../lib/format";
import { useFundora } from "../lib/store";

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
      <PageHeader title="Explorar ofertas" subtitle="Elige lo que necesitas, paga una inicial y lleva el resto en cuotas cada 14 días, con 0% de interés.">
        <div className="flex h-11 w-full max-w-xs items-center gap-2 rounded-xl bg-white px-3">
          <Search size={18} />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Buscar…" aria-label="Buscar productos" className="w-full bg-transparent text-sm outline-none" />
        </div>
      </PageHeader>
      <Panel>
        <div className="mb-5 flex flex-wrap gap-2">
          <button onClick={() => setCat(null)} className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${cat === null ? "border-ink bg-ink text-white" : "border-mist bg-white text-ink hover:border-ink"}`}>
            <Emblem icon="shopping_bags" size={22} /> Todo
          </button>
          {CATEGORIES.map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)} className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${cat === c.id ? "border-ink bg-ink text-white" : "border-mist bg-white text-ink hover:border-ink"}`}>
              <Emblem icon={c.icon} size={22} /> {c.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {items.map((p) => {
            const merchant = merchantOf(p.merchantId);
            const line = merchant?.line ?? (MERCHANT_CATEGORY[p.merchantId] === "daily" || p.merchantId === "farmaciasalud" ? "daily" : "main");
            const need = levelNeeded(p.price, line);
            const count = installments(Math.max(level, 1));
            const down = minDownPayment(level, p.price);
            const locked = need > level;
            return (
              <button key={p.id} onClick={() => nav.buy(p)} className="card group flex flex-col overflow-hidden text-left transition hover:-translate-y-1 hover:shadow-xl">
                <div className="relative">
                  <ProductArt icon={p.icon} tint={p.tint} className="aspect-[4/3] w-full" />
                  <span className="absolute left-3 top-3 rounded-md bg-white/90 px-2 py-1 text-[11px] font-bold">
                    {line === "daily" ? "Línea cotidiana" : "Línea principal"}
                  </span>
                  {p.was !== undefined && !locked && (
                    <span className="absolute right-3 top-3 rounded-full bg-red-500 px-2.5 py-0.5 text-[12px] font-extrabold text-white">
                      -{Math.round(Number(((p.was - p.price) * 100n) / p.was))}%
                    </span>
                  )}
                  {locked && (
                    <span className="absolute right-3 top-3 flex items-center gap-1 rounded-md bg-ink/85 px-2 py-1 text-[11px] font-bold text-white">
                      <Lock size={11} /> Nivel {need > 6 ? "6+" : need} · {levelInfo(Math.min(need, 6)).name}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="font-extrabold">{p.name}</p>
                  <p className="text-[12.5px] text-slate">{merchant?.name ?? MERCHANT_NAMES[p.merchantId] ?? p.merchantId}</p>
                  <p className="mt-3 flex items-baseline gap-2">
                    <span className="tabular text-xl font-extrabold">{usd(p.price)}</span>
                    {p.was !== undefined && <span className="tabular text-[13px] text-slate line-through">{usd(p.was)}</span>}
                  </p>
                  <p className="text-[12.5px] text-slate">
                    Inicial {usd(down)} + {count} cuotas de {usd((p.price - down) / BigInt(count) / UNIT * UNIT)}
                  </p>
                  <span className="btn-moss mt-4 py-2 text-center text-sm">Financiar</span>
                </div>
              </button>
            );
          })}
        </div>
      </Panel>
    </>
  );
}
