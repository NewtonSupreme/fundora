// Which verification methods the server offers, and the browser side of the
// Didit verification: talks to the app's own /api/kyc
// routes (frontend/server/didit.ts), never to Didit's API, which needs a
// secret key. What comes back is a tier, dates and an attestation hash.

import type { KycRecord } from "./kyc";

/** How a verification is done: zkPassport proofs, Didit, or the in-browser simulation. */
export type KycMethod = "zkpassport" | "didit" | "demo";
export type KycCheck = { name: "document" | "liveness" | "face" | "aml" | "phone" | "email" | "age" | "wallet"; ok: boolean };
export type KycResult = {
  sessionId: string;
  status: "approved" | "declined" | "review" | "pending" | "expired";
  providerStatus: string;
  tier: 0 | 1 | 2;
  checks: KycCheck[];
  record?: KycRecord;
};

/** The methods this server offers. */
export type KycOptions = { zkpassport: boolean; zkDevMode: boolean; didit: boolean; basic: boolean };
const NONE: KycOptions = { zkpassport: false, zkDevMode: false, didit: false, basic: false };

let config: Promise<KycOptions> | null = null;

/** Asks the app's server which methods it offers. Without the routes (a static build) only the simulation is left. */
export function kycConfig() {
  config ??= fetch("/api/kyc/config", { signal: AbortSignal.timeout(5000) })
    .then((r) => (r.ok ? r.json() : {}))
    .then((c: { provider?: string; basic?: boolean; zkpassport?: { enabled?: boolean; devMode?: boolean } }) => ({
      zkpassport: c.zkpassport?.enabled === true,
      zkDevMode: c.zkpassport?.devMode === true,
      didit: c.provider === "didit",
      basic: Boolean(c.basic),
    }))
    .catch(() => NONE);
  return config;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`/api/kyc/${path}`, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((body as { error?: string }).error ?? `HTTP ${r.status}`);
  return body as T;
}

export const startSession = (owner: string, tier: 1 | 2, lang: string) =>
  call<{ sessionId: string; url: string }>("session", { method: "POST", body: JSON.stringify({ owner, tier, lang }) });

export const sessionResult = (sessionId: string, owner: string) => call<KycResult>(`session/${sessionId}?owner=${owner}`);

/** Polls until the result is final (or still in review after the timeout). */
export async function waitForResult(sessionId: string, owner: string, { tries = 20, every = 2500, signal }: { tries?: number; every?: number; signal?: AbortSignal } = {}) {
  let last: KycResult | null = null;
  for (let n = 0; n < tries && !signal?.aborted; n++) {
    last = await sessionResult(sessionId, owner);
    if (last.status !== "pending") return last;
    await new Promise((r) => setTimeout(r, every));
  }
  return last;
}

// ---- a session waiting for a result, kept across reloads ----

export type Pending = { sessionId: string; tier: 1 | 2; startedAt: number };
const pendingKey = (owner: string) => `fundora.kyc.pending.${owner}`;

export function loadPending(owner: string | null): Pending | null {
  if (!owner) return null;
  try {
    const p = JSON.parse(localStorage.getItem(pendingKey(owner)) ?? "null") as Pending | null;
    return p && typeof p.sessionId === "string" ? p : null;
  } catch {
    return null;
  }
}
export function savePending(owner: string, p: Pending | null) {
  if (p) localStorage.setItem(pendingKey(owner), JSON.stringify(p));
  else localStorage.removeItem(pendingKey(owner));
}

// ---- coming back from Didit on another tab or device ----

const RETURN_KEY = "fundora.kyc.return";

/** Didit redirects to the app with ?verificationSessionId=…; keep the id and open the verification page. */
export function consumeDiditReturn(): boolean {
  const q = new URLSearchParams(window.location.search);
  const id = q.get("verificationSessionId");
  if (!id) return false;
  sessionStorage.setItem(RETURN_KEY, id);
  window.history.replaceState(null, "", `${window.location.pathname}#/verificacion`);
  return true;
}
export function takeReturnedSession(): string | null {
  const id = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  return id;
}

/** Messages the Didit iframe posts, from https://verify.didit.me. */
export type DiditMessage = { type: string; data?: { sessionId?: string; status?: string; step?: string; error?: string } };
export const isDiditOrigin = (origin: string) => /^https:\/\/([a-z0-9-]+\.)*didit\.me$/.test(origin);
export function readDiditMessage(e: MessageEvent): DiditMessage | null {
  if (!isDiditOrigin(e.origin)) return null;
  const raw = typeof e.data === "string" ? safeJson(e.data) : e.data;
  if (!raw || typeof raw !== "object" || typeof (raw as DiditMessage).type !== "string" || !(raw as DiditMessage).type.startsWith("didit:")) return null;
  const m = raw as { type: string; data?: unknown };
  // The payload is nested one level ({ type, data: { data: {...} } }) in some SDK versions.
  const inner = (m.data && typeof m.data === "object" && "data" in (m.data as object) ? (m.data as { data: unknown }).data : m.data) as DiditMessage["data"];
  return { type: m.type, data: inner ?? {} };
}
const safeJson = (s: string) => {
  try {
    return JSON.parse(s) as unknown;
  } catch {
    return null;
  }
};
