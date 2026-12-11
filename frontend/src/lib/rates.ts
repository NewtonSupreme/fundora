import { useEffect, useState } from "react";

import { parseRates, type Rates, REFERENCE_RATES } from "./payments";

// Live reference rates: the BCV official dollar (ve.dolarapi.com) and ADA/USD
// (CoinGecko). Both are public, keyless and CORS-enabled. They only price the
// on-ramp simulations; nothing on chain depends on them.
const BCV_URL = "https://ve.dolarapi.com/v1/dolares/oficial";
const ADA_URL = "https://api.coingecko.com/api/v3/simple/price?ids=cardano&vs_currencies=usd&include_24hr_change=true";
const KEY = "fundora.rates";
const TTL = 10 * 60_000;

let current: Rates = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Rates | null;
    return saved && saved.vesPerUsd > 0 && saved.usdPerAda > 0 ? saved : REFERENCE_RATES;
  } catch {
    return REFERENCE_RATES;
  }
})();
let inflight: Promise<void> | null = null;
const listeners = new Set<(r: Rates) => void>();

async function load(force = false) {
  if (!force && current.source === "live" && Date.now() - current.updatedAt < TTL) return;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const [bcv, gecko] = await Promise.all([BCV_URL, ADA_URL].map((u) => fetch(u).then((r) => (r.ok ? r.json() : null))));
      const next = parseRates(bcv, gecko, Date.now());
      if (next) {
        current = next;
        localStorage.setItem(KEY, JSON.stringify(next));
        listeners.forEach((l) => l(next));
      }
    } catch {
      // Offline or rate-limited: keep the last known rates.
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** The latest rates, refreshed every ten minutes while a component uses them. */
export function useRates(): { rates: Rates; refresh: () => void; loading: boolean } {
  const [rates, setRates] = useState(current);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    listeners.add(setRates);
    void load();
    const t = setInterval(() => void load(), TTL);
    return () => {
      listeners.delete(setRates);
      clearInterval(t);
    };
  }, []);
  const refresh = () => {
    setLoading(true);
    void load(true).finally(() => setLoading(false));
  };
  return { rates, refresh, loading };
}
