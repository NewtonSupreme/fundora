import { formatUnits } from "fundora-off-chain";
import { intlLocale, tt } from "../i18n";

/** fUSD amount, e.g. "$ 1,250.00". */
export const usd = (n: bigint, decimals = 2) => `$${formatUnits(n, decimals)}`;

/** ADA amount from lovelace, e.g. "₳ 2,750.50". */
export const ada = (lovelace: bigint) => `₳ ${formatUnits(lovelace, 2)}`;

export const shortHash = (h: string, head = 8, tail = 6) =>
  h.length > head + tail + 1 ? `${h.slice(0, head)}…${h.slice(-tail)}` : h;

const dateFmt = new Intl.DateTimeFormat(intlLocale, { day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat(intlLocale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const date = (ms: number | bigint) => dateFmt.format(new Date(Number(ms)));
export const dateTime = (ms: number | bigint) => timeFmt.format(new Date(Number(ms)));

export function ago(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return tt("Hace un momento");
  if (s < 3600) return tt("Hace {0} min", Math.round(s / 60));
  if (s < 86400) return tt("Hace {0} h", Math.round(s / 3600));
  return tt("Hace {0} d", Math.round(s / 86400));
}

export function until(ms: number): string {
  const s = Math.round((ms - Date.now()) / 1000);
  const abs = Math.abs(s);
  const text = abs < 3600 ? tt("{0} min", Math.max(1, Math.round(abs / 60))) : abs < 86400 ? tt("{0} h", Math.round(abs / 3600)) : tt("{0} días", Math.round(abs / 86400));
  return s >= 0 ? tt("en {0}", text) : tt("hace {0}", text);
}

export const pct = (n: number) => `${Math.round(n * 10) / 10}%`;
