import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { preimage } from "./didit";
import { kycRoutes } from "./kyc";
import { bindTag, buildQuery, domainOf, fileStore, judge, memoryStore, type QueryResult, type Verifier, verifyProofs } from "./zkpassport";

const OWNER = "a".repeat(56);
const OTHER = "b".repeat(56);
const PROOFS = [{ name: "outer_evm_count_4", proof: "00", vkeyHash: "0x01", version: "0.16.0" }] as never;

/** What the zkPassport app sends back for a passing tier 2 request. */
const passing = (owner = OWNER, over: Record<string, unknown> = {}) =>
  ({
    age: { gte: { expected: 18, result: true } },
    sanctions: { passed: true, isStrict: true },
    facematch: { mode: "strict", passed: true },
    bind: { custom_data: bindTag(owner) },
    ...over,
  }) as QueryResult;

const verifier = (out: Awaited<ReturnType<Verifier>> = { verified: true, uniqueIdentifier: "123456789" }) => {
  const calls: Parameters<Verifier>[0][] = [];
  const fn: Verifier = async (a) => (calls.push(a), out);
  return Object.assign(fn, { calls });
};

describe("zkPassport query", () => {
  it("asks for age, sanctions and the wallet, and a face match for tier 2", () => {
    const q1 = buildQuery(1, OWNER) as Record<string, unknown>;
    expect(q1).toMatchObject({ age: { gte: 18 }, sanctions: { countries: "all", lists: "all", strict: true }, bind: { custom_data: `fundora:${OWNER}` } });
    expect(q1.facematch).toBeUndefined();
    expect(buildQuery(2, OWNER)).toMatchObject({ facematch: { mode: "strict" } });
  });

  it("judges the disclosed results", () => {
    const ok = (r: QueryResult, tier: 1 | 2 = 2, owner = OWNER) => judge(r, tier, owner).filter((c) => !c.ok).map((c) => c.name);
    expect(ok(passing())).toEqual([]);
    expect(ok(passing(OWNER, { age: { gte: { expected: 18, result: false } } }))).toEqual(["age"]);
    expect(ok(passing(OWNER, { age: { gte: { expected: 16, result: true } } }))).toEqual(["age"]);
    expect(ok(passing(OWNER, { sanctions: { passed: false, isStrict: true } }))).toEqual(["aml"]);
    expect(ok(passing(OWNER, { facematch: { mode: "regular", passed: true } }))).toEqual(["face"]);
    expect(ok(passing(OWNER, { facematch: undefined }), 1)).toEqual([]);
    expect(ok(passing(OTHER))).toEqual(["wallet"]);
  });
});

describe("verifyProofs", () => {
  it("approves valid proofs with a record bound to the wallet", async () => {
    const verify = verifier();
    const store = memoryStore("s3cret");
    const now = 1_800_000_000_000;
    const r = await verifyProofs({ owner: OWNER, tier: 2, proofs: PROOFS, queryResult: passing(), domain: "fundora.app", devMode: true }, { verify, store }, now);
    expect(r).toMatchObject({ status: "approved", tier: 2, record: { tier: 2, verifiedAt: now, provider: "zkpassport" } });
    expect(r.checks.every((c) => c.ok)).toBe(true);
    // The verifier gets the query rebuilt on the server, not one from the browser.
    expect(verify.calls[0]).toMatchObject({ domain: "fundora.app", devMode: true, query: buildQuery(2, OWNER) });
    // The attestation follows the same preimage as every provider, with a nonce only this server can derive.
    const { expires, attestation } = r.record!;
    expect(expires - now).toBe(24 * 30 * 24 * 3600 * 1000);
    const { createHmac } = await import("node:crypto");
    const nonce = createHmac("sha256", "s3cret").update(`nonce|123456789|${OWNER}`).digest("hex").slice(0, 32);
    expect(attestation).toBe(createHash("sha256").update(preimage(OWNER, 2, expires, nonce)).digest("hex"));
  });

  it("declines invalid proofs and failed checks without a record", async () => {
    const store = memoryStore();
    const bad = await verifyProofs({ owner: OWNER, tier: 2, proofs: PROOFS, queryResult: passing(), domain: "x", devMode: false }, { verify: verifier({ verified: false, uniqueIdentifier: "1" }), store });
    expect(bad).toMatchObject({ status: "declined", tier: 0 });
    expect(bad.record).toBeUndefined();
    expect(bad.checks.find((c) => c.name === "document")?.ok).toBe(false);

    const errs = await verifyProofs({ owner: OWNER, tier: 2, proofs: PROOFS, queryResult: passing(), domain: "x", devMode: false }, { verify: verifier({ verified: true, uniqueIdentifier: "1", queryResultErrors: { age: { gte: { message: "mismatch" } } } }), store });
    expect(errs.status).toBe("declined");

    const young = await verifyProofs({ owner: OWNER, tier: 1, proofs: PROOFS, queryResult: passing(OWNER, { age: { gte: { expected: 18, result: false } } }), domain: "x", devMode: false }, { verify: verifier(), store });
    expect(young).toMatchObject({ status: "declined", tier: 0 });
  });

  it("lets one document verify one wallet", async () => {
    const store = memoryStore();
    const verify = verifier({ verified: true, uniqueIdentifier: "42" });
    const args = { tier: 1 as const, proofs: PROOFS, domain: "x", devMode: false };
    expect((await verifyProofs({ ...args, owner: OWNER, queryResult: passing(OWNER) }, { verify, store })).status).toBe("approved");
    // The same wallet can verify again, for example to move up to tier 2.
    expect((await verifyProofs({ ...args, tier: 2, owner: OWNER, queryResult: passing(OWNER) }, { verify, store })).status).toBe("approved");
    await expect(verifyProofs({ ...args, owner: OTHER, queryResult: passing(OTHER) }, { verify, store })).rejects.toMatchObject({ status: 409 });
  });

  it("refuses malformed input", async () => {
    const deps = { verify: verifier(), store: memoryStore() };
    await expect(verifyProofs({ owner: "nope", tier: 1, proofs: PROOFS, queryResult: passing(), domain: "x", devMode: false }, deps)).rejects.toMatchObject({ status: 400 });
    await expect(verifyProofs({ owner: OWNER, tier: 1, proofs: [] as never, queryResult: passing(), domain: "x", devMode: false }, deps)).rejects.toMatchObject({ status: 400 });
  });
});

describe("passport registry file", () => {
  it("keeps its secret and claims across restarts, without the raw identifier", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fundora-zk-"));
    try {
      const verify = verifier({ verified: true, uniqueIdentifier: "987654321" });
      const a = fileStore(dir);
      const first = await verifyProofs({ owner: OWNER, tier: 1, proofs: PROOFS, queryResult: passing(), domain: "x", devMode: false }, { verify, store: a });
      expect(first.status).toBe("approved");
      const b = fileStore(dir);
      expect(b.secret()).toBe(a.secret());
      await expect(verifyProofs({ owner: OTHER, tier: 1, proofs: PROOFS, queryResult: passing(OTHER), domain: "x", devMode: false }, { verify, store: b })).rejects.toMatchObject({ status: 409 });
      expect(readFileSync(join(dir, "zkpassport.json"), "utf8")).not.toContain("987654321");
      // A secret from the environment takes precedence.
      expect(fileStore(dir, "from-env").secret()).toBe("from-env");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("zkPassport route", () => {
  let app: Server;
  let base: string;
  const verify = verifier({ verified: true, uniqueIdentifier: "777" });
  beforeAll(async () => {
    const routes = kycRoutes({ ZKPASSPORT_ENABLED: "1", ZKPASSPORT_DEV_MODE: "1" }, { verify, store: memoryStore() });
    app = createServer((req, res) => void routes(req, res, () => ((res.statusCode = 404), res.end())));
    await new Promise<void>((r) => app.listen(0, r));
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}/api/kyc`;
  });
  afterAll(() => void app.close());

  const post = (body: unknown) => fetch(`${base}/zkpassport/verify`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  it("advertises zkPassport and its mode", async () => {
    expect(await (await fetch(`${base}/config`)).json()).toEqual({ provider: "demo", basic: false, zkpassport: { enabled: true, devMode: true } });
  });

  it("verifies proofs for the host the browser used", async () => {
    const r = await post({ owner: OWNER, tier: 2, proofs: PROOFS, queryResult: passing() });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ status: "approved", tier: 2, record: { provider: "zkpassport" } });
    expect(verify.calls.at(-1)).toMatchObject({ domain: "127.0.0.1", devMode: true });
  });

  it("answers errors as JSON", async () => {
    expect((await post({ owner: "x", tier: 2, proofs: PROOFS, queryResult: passing() })).status).toBe(400);
    expect((await fetch(`${base}/zkpassport/verify`)).status).toBe(405);
    expect((await fetch(`${base}/zkpassport/verify`, { method: "POST", body: "{not json" })).status).toBe(400);
    expect((await fetch(`${base}/zkpassport/other`, { method: "POST" })).status).toBe(404);
    expect((await fetch(`${base}/nothing`)).status).toBe(404);
  });

  it("uses the configured domain over the host header", () => {
    const req = { headers: { host: "evil.example:443" } } as never;
    expect(domainOf({}, req)).toBe("evil.example");
    expect(domainOf({ ZKPASSPORT_DOMAIN: "fundora.app" }, req)).toBe("fundora.app");
  });
});
