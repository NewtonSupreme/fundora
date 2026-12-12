// Cloudflare Worker for the hosted app: serves the built frontend (dist/) and
// the identity verification routes the Vite servers mount in development.
// zkPassport is left out here: it is off by default and keeps its registry on
// disk; the config route says so.
//
//   GET /api/kyc/config      which providers this deployment offers
//   /api/kyc/session…        Didit, when DIDIT_API_KEY and DIDIT_WORKFLOW_ID are set (secrets)
//   /api/chain/…             Blockfrost-compatible chain API (Demeter or Blockfrost),
//                            keyed here so no provider key ships in the page

import type { IncomingMessage, ServerResponse } from "node:http";

import { type DiditEnv, diditEnabled, diditRoutes } from "../server/didit";
import { fail, send } from "../server/http";

type Env = DiditEnv & {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  CARDANO_NETWORK?: string;
  DEMETER_API_KEY?: string;
  BLOCKFROST_PROJECT_ID?: string;
  /** wrangler dev reads .env.local, where the key has this name. */
  VITE_DEMETER_API_KEY?: string;
};

/** Forwards /api/chain/<path> to the keyed Blockfrost-compatible endpoint. */
async function chain(request: Request, env: Env, path: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return Response.json({ error: "method not allowed" }, { status: 405 });
  const network = env.CARDANO_NETWORK || "preprod";
  const demeter = (env.DEMETER_API_KEY || env.VITE_DEMETER_API_KEY)?.trim();
  const blockfrost = env.BLOCKFROST_PROJECT_ID?.trim();
  const headers = new Headers();
  let base: string;
  if (demeter) base = `https://${demeter}.cardano-${network}.blockfrost-m1.dmtr.host/api/v0`;
  else if (blockfrost) {
    base = `https://cardano-${network}.blockfrost.io/api/v0`;
    headers.set("project_id", blockfrost);
  } else return Response.json({ error: "no chain provider configured" }, { status: 503 });

  const rest = path.slice("/api/chain".length);
  if (!/^[\w\-/.]*$/.test(rest) || rest.includes("..")) return Response.json({ error: "bad path" }, { status: 400 });
  const type = request.headers.get("content-type");
  if (type) headers.set("content-type", type);
  const upstream = await fetch(base + rest + new URL(request.url).search, {
    method: request.method,
    headers,
    body: request.method === "POST" ? await request.arrayBuffer() : undefined,
  });
  const out = new Headers({ "cache-control": "no-store" });
  const upstreamType = upstream.headers.get("content-type");
  if (upstreamType) out.set("content-type", upstreamType);
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

/** Runs a Node-style middleware against a fetch Request and returns its Response. */
async function run(request: Request, handle: (req: IncomingMessage, res: ServerResponse, next: () => void) => void | Promise<void>): Promise<Response> {
  const url = new URL(request.url);
  const body = request.method === "GET" || request.method === "HEAD" ? new Uint8Array() : new Uint8Array(await request.arrayBuffer());
  const headers: Record<string, string> = {};
  request.headers.forEach((v, k) => (headers[k] = v));
  const req = {
    url: url.pathname + url.search,
    method: request.method,
    headers,
    on(event: string, cb: (x?: unknown) => void) {
      if (event === "data" && body.length) queueMicrotask(() => cb(Buffer.from(body)));
      if (event === "end") queueMicrotask(() => queueMicrotask(() => cb()));
      return req;
    },
  } as unknown as IncomingMessage;

  return new Promise<Response>((resolve) => {
    const out = new Headers();
    const res = {
      statusCode: 200,
      setHeader: (k: string, v: string) => out.set(k, v),
      end: (b?: string) => resolve(new Response(b ?? null, { status: res.statusCode, headers: out })),
    };
    const reply = res as unknown as ServerResponse;
    Promise.resolve(handle(req, reply, () => send(reply, 404, { error: "not found" }))).catch((e) => fail(reply, e));
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname.replace(/\/$/, "");
    if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (path === "/api/kyc/config" && request.method === "GET") {
      const body = { provider: diditEnabled(env) ? "didit" : "demo", basic: Boolean(env.DIDIT_WORKFLOW_ID_BASIC), zkpassport: { enabled: false, devMode: false } };
      return Response.json(body, { headers: { "cache-control": "no-store" } });
    }
    if (path.startsWith("/api/kyc/")) return run(request, diditRoutes(env));
    if (path.startsWith("/api/chain/")) return chain(request, env, new URL(request.url).pathname);
    return Response.json({ error: "not found" }, { status: 404 });
  },
};
