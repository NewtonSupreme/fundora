// Identity verification (KYC) tiers, as designed in docs/legal/kyc.*.md.
//
// A KYC provider runs the checks and an attestation is derived from the
// result; only its hash reaches Fundora and, later, the profile-opening
// transaction. With zkPassport (frontend/server/zkpassport.ts) the checks are
// zero-knowledge proofs made on the person's phone from their passport's chip;
// with Didit (frontend/server/didit.ts) they run on Didit's side; the prototype
// can also simulate them in the browser.
// In every case the app keeps only the tier, the dates and the attestation hash,
// in this browser's local storage.

export type KycTier = 0 | 1 | 2;

export const KYC_VERSION = "fundora-kyc-v1";
export const VALID_MONTHS = 24;
const MONTH_MS = 30 * 24 * 3600 * 1000;

/** The highest Fundora Club level and credit line each tier unlocks. */
export const TIER_MAX_LEVEL: Record<KycTier, number> = { 0: 0, 1: 3, 2: 6 };
export const TIER_MAX_LINE: Record<KycTier, number> = { 0: 0, 1: 500, 2: 5000 };
/** Deposits in the pool above this amount need tier 2. */
export const TIER1_MAX_DEPOSIT = 1000;

/** The verification a Fundora Club level needs. */
export const requiredTier = (level: number): KycTier => (level <= TIER_MAX_LEVEL[1] ? 1 : 2);

export type KycRecord = {
  tier: KycTier;
  verifiedAt: number;
  expires: number;
  /** sha256 of the attestation preimage, hex. */
  attestation: string;
  provider: "demo" | "didit" | "zkpassport";
};

export const tierOf = (r: KycRecord | null, now = Date.now()): KycTier => (r && r.expires > now ? r.tier : 0);

// ---- input checks (the provider's first, client-side pass) ----

export function ageOn(dobIso: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIso);
  if (!m) return null;
  const [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!];
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age--;
  return age >= 0 && age < 130 ? age : null;
}
export const isAdult = (dobIso: string, now = new Date()) => (ageOn(dobIso, now) ?? 0) >= 18;
export const validName = (s: string) => /^[\p{L}][\p{L}'.-]*(\s+[\p{L}][\p{L}'.-]*)+$/u.test(s.trim());
export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
/** International format: optional +, 8 to 15 digits, spaces and dashes allowed. */
export const validPhone = (s: string) => /^\+?[\d\s-]{8,20}$/.test(s.trim()) && s.replace(/\D/g, "").length >= 8 && s.replace(/\D/g, "").length <= 15;
export const maskPhone = (s: string) => {
  const d = s.replace(/\D/g, "");
  return d.length < 4 ? "•••" : `${s.trim().startsWith("+") ? "+" : ""}${d.slice(0, Math.min(2, d.length - 4))} ••• ${d.slice(-4)}`;
};

export type DocType = "cedula" | "pasaporte";
export function validDocument(type: DocType, n: string): boolean {
  const s = n.trim().toUpperCase().replace(/[.\s]/g, "");
  return type === "cedula" ? /^[VE]-?\d{6,9}$/.test(s) : /^[A-Z0-9]{6,12}$/.test(s);
}

// ---- attestation ----

export const preimage = (keyHash: string, tier: KycTier, expires: number, nonce: string) => `${KYC_VERSION}|${keyHash}|${tier}|${expires}|${nonce}`;

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomNonce(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function attest(keyHash: string, tier: KycTier, now = Date.now(), nonce = randomNonce()): Promise<KycRecord> {
  const expires = now + VALID_MONTHS * MONTH_MS;
  return { tier, verifiedAt: now, expires, attestation: await sha256Hex(preimage(keyHash, tier, expires, nonce)), provider: "demo" };
}

/** A one-time code for the simulated SMS. */
export const otpCode = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 900000));

// ---- storage (local only) ----

const key = (owner: string) => `fundora.kyc.${owner}`;

export function loadKyc(owner: string | null): KycRecord | null {
  if (!owner || typeof localStorage === "undefined") return null;
  try {
    const r = JSON.parse(localStorage.getItem(key(owner)) ?? "null") as KycRecord | null;
    return r && typeof r.tier === "number" && typeof r.attestation === "string" ? r : null;
  } catch {
    return null;
  }
}

export function saveKyc(owner: string, r: KycRecord | null) {
  if (r) localStorage.setItem(key(owner), JSON.stringify(r));
  else localStorage.removeItem(key(owner));
}
