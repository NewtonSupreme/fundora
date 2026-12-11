// Identity verification through Didit (https://didit.me), server side.
//
// The Didit API key is a secret, so the browser never calls Didit's API: it
// asks these routes, which run inside the Vite dev and preview servers (see
// vite.config.ts) or any Node server that mounts `kycRoutes`.
//
//   GET  /api/kyc/config            which provider is active ("didit" or "demo")
//   POST /api/kyc/session           create a Didit session bound to a wallet key hash
//   GET  /api/kyc/session/:id       the session's result, reduced to tier + attestation
//   POST /api/kyc/webhook           Didit's signed status webhook
//
// What reaches the browser is the same as in the demo: a tier, dates, an
// attestation hash and pass/fail per check. Names, document numbers, images
// and birth dates stay with Didit; this server reads them only to decide.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

export type DiditEnv = {
  DIDIT_API_KEY?: string;
  /** The workflow for full verification: ID document, liveness, face match, AML. Grants tier 2. */
  DIDIT_WORKFLOW_ID?: string;
  /** Optional lighter workflow (e.g. phone, email, AML). Grants tier 1. */
  DIDIT_WORKFLOW_ID_BASIC?: string;
  DIDIT_WEBHOOK_SECRET?: string;
  /** Override for tests. */
  DIDIT_BASE_URL?: string;
  /** Salt for the attestation nonce; defaults to a hash of the API key. */
  FUNDORA_ATTESTATION_SECRET?: string;
};

export const KYC_VERSION = "fundora-kyc-v1";
export const VALID_MONTHS = 24;
const MONTH_MS = 30 * 24 * 3600 * 1000;
const KEY_HASH = /^[0-9a-f]{56}$/;
const SESSION_ID = /^[0-9a-f-]{36}$/i;

export type DiditStatus =
  | "Not Started"
  | "In Progress"
  | "Awaiting User"
  | "In Review"
  | "Approved"
  | "Declined"
  | "Resubmitted"
  | "Expired"
  | "Kyc Expired"
  | "Abandoned";

/** What the app is told about a session. No personal data. */
export type KycResult = {
  sessionId: string;
  status: "approved" | "declined" | "review" | "pending" | "expired";
  providerStatus: string;
  tier: 0 | 1 | 2;
  checks: { name: "document" | "liveness" | "face" | "aml" | "phone" | "email"; ok: boolean | null }[];
  /** Present only when approved. */
  record?: { tier: 1 | 2; verifiedAt: number; expires: number; attestation: string; provider: "didit" };
};

export const diditEnabled = (env: DiditEnv) => Boolean(env.DIDIT_API_KEY && env.DIDIT_WORKFLOW_ID);

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const preimage = (keyHash: string, tier: number, expires: number, nonce: string) => `${KYC_VERSION}|${keyHash}|${tier}|${expires}|${nonce}`;

/** The provider nonce: tied to the session, unguessable without the server secret. */
const nonceFor = (env: DiditEnv, sessionId: string) =>
  createHmac("sha256", env.FUNDORA_ATTESTATION_SECRET || sha256(`fundora|${env.DIDIT_API_KEY ?? ""}`)).update(sessionId).digest("hex").slice(0, 32);

// ---- Didit API ----

async function didit<T>(env: DiditEnv, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${env.DIDIT_BASE_URL ?? "https://verification.didit.me"}${path}`, {
    method: init.method ?? "GET",
    headers: { "x-api-key": env.DIDIT_API_KEY ?? "", "content-type": "application/json", accept: "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  if (!res.ok) throw new HttpError(res.status === 401 || res.status === 403 ? 502 : res.status === 404 ? 404 : 502, `Didit ${res.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const DIDIT_LANG: Record<string, string> = { es: "es", en: "en", pt: "pt", fr: "fr", de: "de", zh: "zh" };

export async function createSession(env: DiditEnv, opts: { owner: string; tier: 1 | 2; lang?: string; callback?: string }) {
  if (!KEY_HASH.test(opts.owner)) throw new HttpError(400, "owner must be a 28-byte key hash in hex");
  const workflow = opts.tier === 1 && env.DIDIT_WORKFLOW_ID_BASIC ? env.DIDIT_WORKFLOW_ID_BASIC : env.DIDIT_WORKFLOW_ID!;
  const body: Record<string, unknown> = {
    workflow_id: workflow,
    // Binds the session to the wallet: the result is only ever released for this key hash.
    vendor_data: opts.owner,
    metadata: { app: "fundora", tier: workflow === env.DIDIT_WORKFLOW_ID ? 2 : 1 },
    ...(opts.callback ? { callback: opts.callback, callback_method: "both" } : {}),
  };
  const lang = DIDIT_LANG[(opts.lang ?? "").slice(0, 2)];
  type Created = { session_id: string; url?: string; verification_url?: string; status: string };
  let s: Created;
  try {
    s = await didit<Created>(env, "/v3/session/", { method: "POST", body: lang ? { ...body, language: lang } : body });
  } catch (e) {
    // An unsupported language code is the one 400 worth retrying without.
    if (!(e instanceof HttpError) || !lang || !/language/i.test(e.message)) throw e;
    s = await didit<Created>(env, "/v3/session/", { method: "POST", body });
  }
  const url = s.url ?? s.verification_url;
  if (!url) throw new HttpError(502, "Didit returned no verification url");
  return { sessionId: s.session_id, url, status: s.status };
}

type Node = { status?: string; expiration_date?: string | null };
export type Decision = {
  session_id: string;
  status: DiditStatus | string;
  vendor_data?: string;
  workflow_id?: string;
  metadata?: { tier?: number } | null;
  id_verifications?: Node[];
  liveness_checks?: Node[];
  face_matches?: Node[];
  aml_screenings?: Node[];
  phone_verifications?: Node[];
  email_verifications?: Node[];
  // Version 2 shape, still sent by some workflows.
  id_verification?: Node | null;
  liveness?: Node | null;
  face_match?: Node | null;
  aml?: Node | null;
  phone?: Node | null;
  email?: Node | null;
};

const all = (plural?: Node[], single?: Node | null) => [...(plural ?? []), ...(single ? [single] : [])];
const passed = (nodes: Node[]) => (nodes.length === 0 ? null : nodes.every((n) => n.status === "Approved"));

/** Reduces a Didit decision to what the app may see. Pure, for tests. */
export function toResult(env: DiditEnv, d: Decision, owner: string, now = Date.now()): KycResult {
  const docs = all(d.id_verifications, d.id_verification);
  const checks: KycResult["checks"] = [
    { name: "document", ok: passed(docs) },
    { name: "liveness", ok: passed(all(d.liveness_checks, d.liveness)) },
    { name: "face", ok: passed(all(d.face_matches, d.face_match)) },
    { name: "aml", ok: passed(all(d.aml_screenings, d.aml)) },
    { name: "phone", ok: passed(all(d.phone_verifications, d.phone)) },
    { name: "email", ok: passed(all(d.email_verifications, d.email)) },
  ].filter((c) => c.ok !== null) as KycResult["checks"];

  const status: KycResult["status"] =
    d.status === "Approved" ? "approved"
    : d.status === "Declined" ? "declined"
    : d.status === "In Review" || d.status === "Resubmitted" ? "review"
    : d.status === "Expired" || d.status === "Kyc Expired" || d.status === "Abandoned" ? "expired"
    : "pending";

  // Tier 2 needs a document, liveness and a face match; anything less approved is tier 1.
  const full = d.workflow_id ? d.workflow_id === env.DIDIT_WORKFLOW_ID : Number(d.metadata?.tier) === 2;
  const strong = checks.some((c) => c.name === "document" && c.ok) && checks.some((c) => c.name === "liveness" && c.ok);
  const tier: 0 | 1 | 2 = status !== "approved" ? 0 : full && strong ? 2 : 1;

  const result: KycResult = { sessionId: d.session_id, status, providerStatus: String(d.status), tier, checks };
  if (tier > 0) {
    // Valid for 24 months, or until the document expires if that is sooner.
    let expires = now + VALID_MONTHS * MONTH_MS;
    const docExpiry = docs.map((x) => (x.expiration_date ? Date.parse(x.expiration_date) : NaN)).find((t) => Number.isFinite(t));
    if (docExpiry !== undefined && docExpiry > now) expires = Math.min(expires, docExpiry);
    result.record = { tier: tier as 1 | 2, verifiedAt: now, expires, attestation: sha256(preimage(owner, tier, expires, nonceFor(env, d.session_id))), provider: "didit" };
  }
  return result;
}

export async function sessionResult(env: DiditEnv, sessionId: string, owner: string): Promise<KycResult> {
  if (!SESSION_ID.test(sessionId)) throw new HttpError(400, "bad session id");
  if (!KEY_HASH.test(owner)) throw new HttpError(400, "bad owner");
  const d = await didit<Decision>(env, `/v3/session/${sessionId}/decision/`);
  // A session is released only to the wallet it was opened for.
  if (d.vendor_data !== owner) throw new HttpError(404, "session not found");
  return toResult(env, d, owner);
}

// ---- webhooks ----

/** Didit's canonical JSON for X-Signature-V2: sorted keys, compact, unescaped Unicode, whole floats as integers. */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
}

const hmacHex = (secret: string, data: string | Buffer) => createHmac("sha256", secret).update(data).digest("hex");
const same = (a: string, b?: string | string[]) => {
  if (typeof b !== "string" || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b.toLowerCase()));
};

/** Checks a webhook's signature and freshness. Returns the parsed body, or null. */
export function verifyWebhook(secret: string, raw: Buffer, headers: IncomingMessage["headers"], now = Date.now()): Record<string, unknown> | null {
  const ts = Number(headers["x-timestamp"]);
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > 300) return null;
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw.toString("utf8"));
  } catch {
    return null;
  }
  const v2 = hmacHex(secret, canonicalJson(body));
  const v1 = hmacHex(secret, raw);
  const h = (n: string) => headers[n] as string | undefined;
  const ok = [h("x-signature-v2"), h("x-signature-v2-previous")].some((s) => same(v2, s)) || [h("x-signature"), h("x-signature-previous")].some((s) => same(v1, s));
  return ok ? body : null;
}

/** Latest webhook status per session, so a poll can answer without waiting on Didit. In memory only. */
const seen = new Map<string, { status: string; at: number }>();
const events = new Set<string>();

// ---- HTTP ----

const readBody = (req: IncomingMessage, limit = 256 * 1024) =>
  new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > limit) reject(new HttpError(413, "body too large"));
      else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
};

/** Connect-style middleware: handles /api/kyc/* and passes everything else on. */
export function kycRoutes(env: DiditEnv) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (!url.pathname.startsWith("/api/kyc/")) return next();
    const route = url.pathname.slice("/api/kyc/".length).replace(/\/$/, "");
    try {
      if (route === "config" && req.method === "GET") {
        return send(res, 200, { provider: diditEnabled(env) ? "didit" : "demo", basic: Boolean(env.DIDIT_WORKFLOW_ID_BASIC) });
      }
      if (route === "webhook" && req.method === "POST") {
        if (!env.DIDIT_WEBHOOK_SECRET) return send(res, 503, { error: "webhook secret not configured" });
        const body = verifyWebhook(env.DIDIT_WEBHOOK_SECRET, await readBody(req), req.headers);
        if (!body) return send(res, 401, { error: "bad signature" });
        const id = String(body.event_id ?? "");
        if (id && events.has(id)) return send(res, 200, { ok: true, duplicate: true });
        if (id) events.add(id);
        if (typeof body.session_id === "string" && typeof body.status === "string") seen.set(body.session_id, { status: body.status, at: Date.now() });
        return send(res, 200, { ok: true });
      }
      if (!diditEnabled(env)) return send(res, 503, { error: "Didit is not configured" });
      if (route === "session" && req.method === "POST") {
        const { owner, tier, lang } = JSON.parse((await readBody(req, 4096)).toString("utf8") || "{}") as { owner?: string; tier?: number; lang?: string };
        // Didit sends the user back here when the verification is opened on another device.
        const origin = req.headers.origin ?? `http://${req.headers.host}`;
        const s = await createSession(env, { owner: String(owner ?? ""), tier: tier === 1 ? 1 : 2, lang, callback: /^https?:\/\/[^/]+$/.test(origin) ? `${origin}/` : undefined });
        return send(res, 201, s);
      }
      const m = /^session\/([^/]+)$/.exec(route);
      if (m && req.method === "GET") {
        const r = await sessionResult(env, m[1]!, url.searchParams.get("owner") ?? "");
        return send(res, 200, { ...r, webhook: seen.get(r.sessionId)?.status ?? null });
      }
      return send(res, 404, { error: "not found" });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status >= 500) console.error("[kyc]", e instanceof Error ? e.message : e);
      return send(res, status, { error: status >= 500 ? "verification provider unavailable" : (e as Error).message });
    }
  };
}
