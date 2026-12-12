// Identity verification with zkPassport (https://zkpassport.id), server side.
//
// The person scans the NFC chip of their passport or ID card with the
// zkPassport app. The app proves, with zero-knowledge proofs, that the chip is
// signed by the issuing country, that its holder is 18 or older, that they are
// on no sanctions list and, for tier 2, that their face matches the chip photo.
// The proofs reveal none of the data they are about: no name, no number, no
// birth date, no photo. They also commit to the wallet (`bind`), so they cannot
// be replayed for another one.
//
//   POST /api/kyc/zkpassport/verify   { owner, tier, proofs, queryResult }
//
// This route rebuilds the query from the tier and the wallet, so a browser
// cannot weaken it, checks the proofs, and answers with the same record as
// every other provider: a tier, dates and an attestation hash. It needs no API
// key and costs nothing per verification.
//
// One passport verifies one wallet: the proofs carry a unique identifier for
// this site, and its keyed hash is kept with the wallet it verified.

import { createHash, createHmac, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import { createRequire } from "node:module";
import { join } from "node:path";

import { fail, HttpError, type Middleware, readJson, send } from "./http";
import { preimage } from "./didit";

type Sdk = typeof import("@zkpassport/sdk");
type VerifyArgs = Parameters<InstanceType<Sdk["ZKPassport"]>["verify"]>[0];
export type Proofs = VerifyArgs["proofs"];
export type Query = VerifyArgs["originalQuery"];
export type QueryResult = VerifyArgs["queryResult"];

export type ZkEnv = {
  /** "1" turns zkPassport on. It is off by default: it needs the zkPassport phone app. */
  ZKPASSPORT_ENABLED?: string;
  /** "1" also accepts the zkPassport app's mock passports. For development only. */
  ZKPASSPORT_DEV_MODE?: string;
  /** The site's domain, which the proofs are bound to. Defaults to the request's host. */
  ZKPASSPORT_DOMAIN?: string;
  /** Salt for attestation nonces and the passport registry. Generated and kept in the data folder if unset. */
  FUNDORA_ATTESTATION_SECRET?: string;
  /** Where the passport registry is kept. Default: .data */
  FUNDORA_DATA_DIR?: string;
};

export const SCOPE = "fundora-kyc";
export const MIN_AGE = 18;
const VALID_MONTHS = 24;
const MONTH_MS = 30 * 24 * 3600 * 1000;
const KEY_HASH = /^[0-9a-f]{56}$/;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export const zkEnabled = (env: ZkEnv) => env.ZKPASSPORT_ENABLED === "1";
export const zkDevMode = (env: ZkEnv) => env.ZKPASSPORT_DEV_MODE === "1";

/** What the proofs commit to, so they only verify the wallet they were made for. */
export const bindTag = (owner: string) => `fundora:${owner}`;

// The ESM build imports "buffer/", which Node does not resolve; the CommonJS build loads fine.
let sdk: Sdk | null = null;
export const loadSdk = (): Sdk => (sdk ??= createRequire(import.meta.url)("@zkpassport/sdk") as Sdk);

/** The query for a tier, as the browser must have asked it. */
export function buildQuery(tier: 1 | 2, owner: string): Query {
  const { ZKPassport } = loadSdk();
  let q = new ZKPassport("fundora").createQuery().gte("age", MIN_AGE).sanctions().bind("custom_data", bindTag(owner));
  if (tier === 2) q = q.facematch("strict");
  return (q.done() as unknown as { query: Query }).query;
}

export type ZkCheck = { name: "document" | "age" | "aml" | "face" | "wallet"; ok: boolean };
export type ZkResult = {
  status: "approved" | "declined";
  tier: 0 | 1 | 2;
  checks: ZkCheck[];
  record?: { tier: 1 | 2; verifiedAt: number; expires: number; attestation: string; provider: "zkpassport" };
};

/** Reads the disclosed results against what the tier needs. Pure, for tests. */
export function judge(result: QueryResult, tier: 1 | 2, owner: string): ZkCheck[] {
  const r = result as {
    age?: { gte?: { expected?: number; result?: boolean } };
    sanctions?: { passed?: boolean };
    facematch?: { passed?: boolean; mode?: string };
    bind?: { custom_data?: string };
  };
  const checks: ZkCheck[] = [
    { name: "age", ok: r.age?.gte?.result === true && Number(r.age.gte.expected) >= MIN_AGE },
    { name: "aml", ok: r.sanctions?.passed === true },
    { name: "wallet", ok: r.bind?.custom_data === bindTag(owner) },
  ];
  if (tier === 2) checks.push({ name: "face", ok: r.facematch?.passed === true && r.facematch.mode === "strict" });
  return checks;
}

// ---- the passport registry ----

export type ZkStore = {
  secret(): string;
  /** The wallet a passport (by keyed hash of its unique identifier) already verified. */
  ownerOf(id: string): string | undefined;
  claim(id: string, owner: string): void;
};

export function memoryStore(secret = randomBytes(32).toString("hex")): ZkStore {
  const ids = new Map<string, string>();
  return { secret: () => secret, ownerOf: (id) => ids.get(id), claim: (id, owner) => void ids.set(id, owner) };
}

/** A JSON file in the data folder. Enough for one server; a deployment would use its database. */
export function fileStore(dir: string, envSecret?: string): ZkStore {
  const file = join(dir, "zkpassport.json");
  type Data = { secret: string; passports: Record<string, { owner: string; at: number }> };
  let data: Data | null = null;
  const load = (): Data => {
    if (data) return data;
    data = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Data) : { secret: randomBytes(32).toString("hex"), passports: {} };
    if (!existsSync(file)) save();
    return data;
  };
  const save = () => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2), { mode: 0o600 });
    renameSync(`${file}.tmp`, file);
  };
  return {
    secret: () => envSecret || load().secret,
    ownerOf: (id) => load().passports[id]?.owner,
    claim: (id, owner) => {
      load().passports[id] = { owner, at: Date.now() };
      save();
    },
  };
}

// ---- verification ----

export type Verifier = (a: { domain: string; devMode: boolean; query: Query; proofs: Proofs; queryResult: QueryResult }) => Promise<{
  verified: boolean;
  uniqueIdentifier?: string;
  queryResultErrors?: unknown;
}>;

/** zkPassport's own verifier: checks the proofs locally, and with zkPassport's API when the local check cannot. */
export const sdkVerifier: Verifier = async ({ domain, devMode, query, proofs, queryResult }) => {
  const { ZKPassport } = loadSdk();
  const r = await new ZKPassport(domain).verify({ proofs, originalQuery: query, queryResult, scope: SCOPE, devMode });
  return { verified: r.verified, uniqueIdentifier: r.uniqueIdentifier, queryResultErrors: r.queryResultErrors };
};

const hasErrors = (e: unknown) => Boolean(e && typeof e === "object" && Object.keys(e).length > 0);

export async function verifyProofs(
  a: { owner: string; tier: 1 | 2; proofs: Proofs; queryResult: QueryResult; domain: string; devMode: boolean },
  deps: { verify: Verifier; store: ZkStore },
  now = Date.now(),
): Promise<ZkResult> {
  if (!KEY_HASH.test(a.owner)) throw new HttpError(400, "owner must be a 28-byte key hash in hex");
  if (!Array.isArray(a.proofs) || a.proofs.length === 0 || a.proofs.length > 32) throw new HttpError(400, "proofs missing");
  if (!a.queryResult || typeof a.queryResult !== "object") throw new HttpError(400, "queryResult missing");

  const query = buildQuery(a.tier, a.owner);
  const v = await deps.verify({ domain: a.domain, devMode: a.devMode, query, proofs: a.proofs, queryResult: a.queryResult });
  const document = v.verified && !hasErrors(v.queryResultErrors) && typeof v.uniqueIdentifier === "string" && v.uniqueIdentifier.length > 0;
  const checks: ZkCheck[] = [{ name: "document", ok: document }, ...judge(a.queryResult, a.tier, a.owner)];
  if (!checks.every((c) => c.ok)) return { status: "declined", tier: 0, checks };

  const secret = deps.store.secret();
  const id = createHmac("sha256", secret).update(`passport|${v.uniqueIdentifier}`).digest("hex");
  const other = deps.store.ownerOf(id);
  if (other && other !== a.owner) throw new HttpError(409, "this document already verified another wallet");
  if (!other) deps.store.claim(id, a.owner);

  const expires = now + VALID_MONTHS * MONTH_MS;
  const nonce = createHmac("sha256", secret).update(`nonce|${v.uniqueIdentifier}|${a.owner}`).digest("hex").slice(0, 32);
  const attestation = sha256(preimage(a.owner, a.tier, expires, nonce));
  return { status: "approved", tier: a.tier, checks, record: { tier: a.tier, verifiedAt: now, expires, attestation, provider: "zkpassport" } };
}

/** The domain the proofs must be bound to: the configured one, or the host the browser used. */
export function domainOf(env: ZkEnv, req: IncomingMessage): string {
  if (env.ZKPASSPORT_DOMAIN) return env.ZKPASSPORT_DOMAIN;
  const host = String(req.headers.host ?? "localhost");
  return host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "").toLowerCase();
}

/** Connect-style middleware for /api/kyc/zkpassport/*; passes everything else on. */
export function zkRoutes(env: ZkEnv, deps: { verify?: Verifier; store?: ZkStore } = {}): Middleware {
  let store = deps.store;
  const verify = deps.verify ?? sdkVerifier;
  return async (req, res, next) => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname.replace(/\/$/, "");
    if (!path.startsWith("/api/kyc/zkpassport/")) return next();
    try {
      if (!zkEnabled(env)) return send(res, 503, { error: "zkPassport is turned off" });
      if (path !== "/api/kyc/zkpassport/verify") return send(res, 404, { error: "not found" });
      if (req.method !== "POST") return send(res, 405, { error: "method not allowed" });
      store ??= fileStore(env.FUNDORA_DATA_DIR || ".data", env.FUNDORA_ATTESTATION_SECRET);
      const body = await readJson<{ owner?: string; tier?: number; proofs?: Proofs; queryResult?: QueryResult }>(req, 8 * 1024 * 1024);
      const r = await verifyProofs(
        { owner: String(body.owner ?? ""), tier: body.tier === 1 ? 1 : 2, proofs: body.proofs as Proofs, queryResult: body.queryResult as QueryResult, domain: domainOf(env, req), devMode: zkDevMode(env) },
        { verify, store },
      );
      return send(res, 200, r);
    } catch (e) {
      return fail(res, e, "could not verify the proofs");
    }
  };
}
