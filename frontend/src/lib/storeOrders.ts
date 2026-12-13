import { parseUnits } from "fundora-off-chain";
import { customProduct, MERCHANT_NAMES } from "./catalog";

const MAX_ORDER = 100_000;
const ORDER_MINUTES = 20;

export type StoreOrder = {
  merchant: string;
  amount: string;
  note: string;
  mode: "demo" | "live" | null;
  reference?: string;
  expiresAt?: number;
};

export function validSaleAmount(input: string) {
  const value = input.trim().replace(",", ".");
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(value)) return null;
  const amount = Number(value);
  return amount >= 5 && amount <= MAX_ORDER ? amount.toFixed(2) : null;
}

export function orderLink(merchant: string, options: { amount?: string; note?: string; demo?: boolean; dynamic?: boolean; reference?: string; expiresAt?: number } = {}) {
  const { amount = "", note = "", demo = false, dynamic = false, reference, expiresAt } = options;
  const url = new URL(window.location.pathname, window.location.origin);
  const params = new URLSearchParams({ m: merchant, mode: demo ? "demo" : "live" });
  if (amount) params.set("a", amount);
  if (note.trim()) params.set("d", note.trim().slice(0, 100));
  if (dynamic) {
    params.set("ref", crypto.randomUUID().slice(0, 8).toUpperCase());
    params.set("exp", String(Date.now() + ORDER_MINUTES * 60_000));
  } else if (reference && expiresAt) {
    params.set("ref", reference);
    params.set("exp", String(expiresAt));
  }
  url.hash = `/pagar?${params}`;
  return url.toString();
}

export function readOrderLink(input: string, origin = window.location.origin): StoreOrder | null {
  if (!input.trim() || input.length > 1800) return null;
  let url: URL;
  try {
    url = new URL(input.trim(), origin);
  } catch {
    return null;
  }
  if (url.origin !== origin || !url.hash.startsWith("#/pagar?")) return null;

  const params = new URLSearchParams(url.hash.slice("#/pagar?".length));
  const merchant = params.get("m");
  if (!merchant || !Object.hasOwn(MERCHANT_NAMES, merchant)) return null;

  const rawAmount = params.get("a");
  const amount = rawAmount === null ? "" : validSaleAmount(rawAmount);
  if (amount === null) return null;
  const modeParam = params.get("mode");
  if (modeParam !== null && modeParam !== "live" && modeParam !== "demo") return null;
  const reference = params.get("ref") ?? undefined;
  const rawExpiry = params.get("exp");
  const expiresAt = rawExpiry === null ? undefined : Number(rawExpiry);
  if (reference !== undefined && !/^[A-F\d]{8}$/.test(reference)) return null;
  if (expiresAt !== undefined && (!reference || !amount || !Number.isSafeInteger(expiresAt) || expiresAt <= 0)) return null;

  return { merchant, amount, note: (params.get("d") ?? "").slice(0, 100), mode: modeParam, reference, expiresAt };
}

export function orderProduct(order: StoreOrder, now = Date.now()) {
  const amount = validSaleAmount(order.amount);
  if (!amount || (order.expiresAt !== undefined && order.expiresAt <= now)) return null;
  return {
    ...customProduct(order.merchant, parseUnits(amount), order.note),
    storeOrder: { url: orderLink(order.merchant, {
      amount, note: order.note, demo: order.mode === "demo", reference: order.reference, expiresAt: order.expiresAt,
    }), expiresAt: order.expiresAt },
  };
}
