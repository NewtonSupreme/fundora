import { formatUnits } from "fundora-off-chain";

/** fUSD amount, e.g. "$ 1,250.00". */
export const usd = (n: bigint, decimals = 2) => `$${formatUnits(n, decimals)}`;

/** ADA amount from lovelace, e.g. "₳ 2,750.50". */
export const ada = (lovelace: bigint) => `₳ ${formatUnits(lovelace, 2)}`;

export const shortHash = (h: string, head = 8, tail = 6) =>
  h.length > head + tail + 1 ? `${h.slice(0, head)}…${h.slice(-tail)}` : h;

const dateFmt = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const date = (ms: number | bigint) => dateFmt.format(new Date(Number(ms)));
export const dateTime = (ms: number | bigint) => timeFmt.format(new Date(Number(ms)));

export function ago(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return "Hace un momento";
  if (s < 3600) return `Hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `Hace ${Math.round(s / 3600)} h`;
  return `Hace ${Math.round(s / 86400)} d`;
}

export function until(ms: number): string {
  const s = Math.round((ms - Date.now()) / 1000);
  const abs = Math.abs(s);
  const text = abs < 3600 ? `${Math.max(1, Math.round(abs / 60))} min` : abs < 86400 ? `${Math.round(abs / 3600)} h` : `${Math.round(abs / 86400)} días`;
  return s >= 0 ? `en ${text}` : `hace ${text}`;
}

export const pct = (n: number) => `${Math.round(n * 10) / 10}%`;
