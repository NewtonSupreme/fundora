import { createHmac } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { canonicalJson, type Decision, preimage, toResult, verifyWebhook } from "./didit";
import { kycRoutes } from "./kyc";
import { memoryStore } from "./zkpassport";

const OWNER = "a".repeat(56);
const SESSION = "11111111-2222-3333-4444-555555555555";
const env = { DIDIT_API_KEY: "test-key", DIDIT_WORKFLOW_ID: "wf-full", DIDIT_WORKFLOW_ID_BASIC: "wf-basic", DIDIT_WEBHOOK_SECRET: "whsec" };
const NOW = Date.UTC(2026, 11, 11);

const approved = (over: Partial<Decision> = {}): Decision => ({
  session_id: SESSION,
  status: "Approved",
  vendor_data: OWNER,
  workflow_id: "wf-full",
  id_verifications: [{ status: "Approved", expiration_date: "2034-05-01" }],
  liveness_checks: [{ status: "Approved" }],
  face_matches: [{ status: "Approved" }],
  aml_screenings: [{ status: "Approved" }],
  ...over,
});

describe("toResult", () => {
  it("grants tier 2 for an approved full workflow, with a 24-month attestation", () => {
    const r = toResult(env, approved(), OWNER, NOW);
    expect(r.status).toBe("approved");
    expect(r.tier).toBe(2);
    expect(r.checks.map((c) => c.name)).toEqual(["document", "liveness", "face", "aml"]);
    expect(r.record?.expires).toBe(NOW + 24 * 30 * 24 * 3600 * 1000);
    expect(r.record?.attestation).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(r)).not.toMatch(/2034|first_name|document_number/);
  });

  it("caps validity at the document's expiry", () => {
    const r = toResult(env, approved({ id_verifications: [{ status: "Approved", expiration_date: "2027-03-01" }] }), OWNER, NOW);
    expect(r.record?.expires).toBe(Date.parse("2027-03-01"));
  });

  it("gives tier 1 for the basic workflow and tier 0 for anything not approved", () => {
    expect(toResult(env, approved({ workflow_id: "wf-basic", id_verifications: [], liveness_checks: [], face_matches: [] }), OWNER, NOW).tier).toBe(1);
    const declined = toResult(env, approved({ status: "Declined", liveness_checks: [{ status: "Declined" }] }), OWNER, NOW);
    expect(declined).toMatchObject({ status: "declined", tier: 0 });
    expect(declined.record).toBeUndefined();
    expect(declined.checks.find((c) => c.name === "liveness")?.ok).toBe(false);
    expect(toResult(env, approved({ status: "In Review" }), OWNER, NOW).status).toBe("review");
    expect(toResult(env, approved({ status: "In Progress" }), OWNER, NOW).status).toBe("pending");
    expect(toResult(env, approved({ status: "Abandoned" }), OWNER, NOW).status).toBe("expired");
  });

  it("reads the version 2 decision shape too", () => {
    const r = toResult(env, { session_id: SESSION, status: "Approved", vendor_data: OWNER, workflow_id: "wf-full", id_verification: { status: "Approved" }, liveness: { status: "Approved" } }, OWNER, NOW);
    expect(r.tier).toBe(2);
  });

  it("derives the attestation from the wallet, tier, expiry and a session nonce", () => {
    const a = toResult(env, approved(), OWNER, NOW).record!.attestation;
    expect(toResult(env, approved(), "b".repeat(56), NOW).record!.attestation).not.toBe(a);
    expect(toResult(env, approved({ session_id: SESSION.replace("1", "9") }), OWNER, NOW).record!.attestation).not.toBe(a);
    expect(preimage(OWNER, 2, 5, "n")).toBe(`fundora-kyc-v1|${OWNER}|2|5|n`);
  });
});

describe("webhooks", () => {
  const body = { session_id: SESSION, status: "Approved", webhook_type: "status.updated", n: 1.0, name: "Peña" };
  const raw = Buffer.from(JSON.stringify(body));
  const ts = String(Math.floor(NOW / 1000));
  const sign = (data: string | Buffer) => createHmac("sha256", "whsec").update(data).digest("hex");

  it("writes canonical JSON with sorted keys and unescaped Unicode", () => {
    expect(canonicalJson({ b: 1, a: { d: [1, "ñ"], c: null } })).toBe('{"a":{"c":null,"d":[1,"ñ"]},"b":1}');
  });

  it("accepts X-Signature-V2 and X-Signature, rejects bad or stale ones", () => {
    expect(verifyWebhook("whsec", raw, { "x-timestamp": ts, "x-signature-v2": sign(canonicalJson(body)) }, NOW)).toMatchObject({ status: "Approved" });
    expect(verifyWebhook("whsec", raw, { "x-timestamp": ts, "x-signature": sign(raw) }, NOW)).not.toBeNull();
    expect(verifyWebhook("whsec", raw, { "x-timestamp": ts, "x-signature": sign("other") }, NOW)).toBeNull();
    expect(verifyWebhook("whsec", raw, { "x-timestamp": ts, "x-signature": sign(raw) }, NOW + 301_000)).toBeNull();
    expect(verifyWebhook("other", raw, { "x-timestamp": ts, "x-signature": sign(raw) }, NOW)).toBeNull();
  });
});

describe("routes", () => {
  // A stand-in for Didit's API, and the app's routes in front of it.
  let didit: Server;
  let app: Server;
  let base = "";
  const created: unknown[] = [];

  beforeAll(async () => {
    didit = createServer((req, res) => {
      let data = "";
      req.on("data", (c) => (data += c));
      req.on("end", () => {
        res.setHeader("content-type", "application/json");
        if (req.headers["x-api-key"] !== "test-key") return void ((res.statusCode = 401), res.end("{}"));
        if (req.method === "POST" && req.url === "/v3/session/") {
          created.push(JSON.parse(data));
          res.statusCode = 201;
          return void res.end(JSON.stringify({ session_id: SESSION, url: "https://verify.didit.me/session/abc", status: "Not Started" }));
        }
        if (req.url === `/v3/session/${SESSION}/decision/`) return void res.end(JSON.stringify(approved()));
        res.statusCode = 404;
        res.end("{}");
      });
    });
    await new Promise<void>((r) => didit.listen(0, r));
    const routes = kycRoutes({ ...env, DIDIT_BASE_URL: `http://127.0.0.1:${(didit.address() as AddressInfo).port}` });
    app = createServer((req, res) => void routes(req, res, () => ((res.statusCode = 404), res.end())));
    await new Promise<void>((r) => app.listen(0, r));
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}/api/kyc`;
  });
  afterAll(() => {
    didit.close();
    app.close();
  });

  it("reports the provider", async () => {
    expect(await (await fetch(`${base}/config`)).json()).toEqual({ provider: "didit", basic: true, zkpassport: { enabled: true, devMode: false } });
    const demo = kycRoutes({ ZKPASSPORT_DISABLED: "1" }, { store: memoryStore() });
    const res = { statusCode: 0, body: "", setHeader() {}, end(b: string) { this.body = b; } };
    await demo({ url: "/api/kyc/config", method: "GET", headers: {} } as never, res as never, () => {});
    expect(JSON.parse(res.body)).toEqual({ provider: "demo", basic: false, zkpassport: { enabled: false, devMode: false } });
  });

  it("creates a session bound to the wallet and returns its url", async () => {
    const r = await fetch(`${base}/session`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:5173" }, body: JSON.stringify({ owner: OWNER, tier: 2, lang: "es" }) });
    expect(r.status).toBe(201);
    expect(await r.json()).toMatchObject({ sessionId: SESSION, url: "https://verify.didit.me/session/abc" });
    expect(created.at(-1)).toMatchObject({ workflow_id: "wf-full", vendor_data: OWNER, language: "es", callback: "http://localhost:5173/", callback_method: "both" });
  });

  it("refuses a bad owner and releases a result only to its own wallet", async () => {
    expect((await fetch(`${base}/session`, { method: "POST", body: JSON.stringify({ owner: "nope" }) })).status).toBe(400);
    const mine = await fetch(`${base}/session/${SESSION}?owner=${OWNER}`);
    expect(await mine.json()).toMatchObject({ status: "approved", tier: 2, record: { provider: "didit" } });
    expect((await fetch(`${base}/session/${SESSION}?owner=${"b".repeat(56)}`)).status).toBe(404);
  });

  it("rejects an unsigned webhook", async () => {
    expect((await fetch(`${base}/webhook`, { method: "POST", body: "{}" })).status).toBe(401);
  });
});
