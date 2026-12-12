// The identity verification routes (/api/kyc/*), mounted by the Vite dev and
// preview servers (vite.config.ts) or any Node server.
//
//   GET /api/kyc/config        which providers this server offers
//   /api/kyc/zkpassport/*      zkPassport: free, zero-knowledge (server/zkpassport.ts)
//   /api/kyc/session…          Didit, optional, needs an API key (server/didit.ts)

import { type DiditEnv, diditEnabled, diditRoutes } from "./didit";
import { fail, type Middleware, send } from "./http";
import { type Verifier, type ZkEnv, zkDevMode, zkEnabled, zkRoutes, type ZkStore } from "./zkpassport";

export type KycEnv = DiditEnv & ZkEnv;

export type KycConfig = {
  /** Kept for older clients: "didit" when Didit is set up. */
  provider: "didit" | "demo";
  basic: boolean;
  zkpassport: { enabled: boolean; devMode: boolean };
};

export const kycConfig = (env: KycEnv): KycConfig => ({
  provider: diditEnabled(env) ? "didit" : "demo",
  basic: Boolean(env.DIDIT_WORKFLOW_ID_BASIC),
  zkpassport: { enabled: zkEnabled(env), devMode: zkDevMode(env) },
});

export function kycRoutes(env: KycEnv, deps: { verify?: Verifier; store?: ZkStore } = {}): Middleware {
  const zk = zkRoutes(env, deps);
  const didit = diditRoutes(env);
  return async (req, res, next) => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname.replace(/\/$/, "");
    if (!path.startsWith("/api/kyc/")) return next();
    try {
      if (path === "/api/kyc/config" && req.method === "GET") return send(res, 200, kycConfig(env));
      await zk(req, res, () => didit(req, res, () => send(res, 404, { error: "not found" })));
    } catch (e) {
      fail(res, e);
    }
  };
}

export const describeKyc = (env: KycEnv) =>
  [zkEnabled(env) && `zkPassport${zkDevMode(env) ? " (dev mode: mock passports accepted)" : ""}`, diditEnabled(env) && "Didit"].filter(Boolean).join(" + ") ||
  "in-app check (simulated on testnet)";
