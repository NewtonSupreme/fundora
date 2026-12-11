// Browser side of the zkPassport verification.
//
// The page shows a QR code (or, on a phone, a button) that opens the request
// in the zkPassport app. The app reads the passport's NFC chip and sends back
// zero-knowledge proofs over an encrypted bridge. This page forwards them to
// the app's own server (/api/kyc/zkpassport/verify, frontend/server/zkpassport.ts),
// which checks them and answers with the verification record. The SDK is large,
// so it loads only when a verification starts.

import type { KycRecord } from "./kyc";

export const ZK_SCOPE = "fundora-kyc";
export const bindTag = (owner: string) => `fundora:${owner}`;

export type ZkCheck = { name: "document" | "age" | "aml" | "face" | "wallet"; ok: boolean };

export type ZkPhase =
  | { kind: "connecting" }
  | { kind: "waiting"; url: string }
  | { kind: "received"; url: string }
  | { kind: "proving"; url: string }
  | { kind: "verifying" }
  | { kind: "approved"; record: KycRecord }
  | { kind: "declined"; checks: ZkCheck[] }
  | { kind: "rejected" }
  | { kind: "used" }
  | { kind: "error"; message: string };

type VerifyAnswer = { status: "approved" | "declined"; tier: 0 | 1 | 2; checks: ZkCheck[]; record?: KycRecord };

export async function submitProofs(body: { owner: string; tier: 1 | 2; proofs: unknown; queryResult: unknown }): Promise<VerifyAnswer | "used"> {
  const r = await fetch("/api/kyc/zkpassport/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (r.status === 409) return "used";
  const json = (await r.json().catch(() => ({}))) as VerifyAnswer & { error?: string };
  if (!r.ok) throw new Error(json.error ?? `HTTP ${r.status}`);
  return json;
}

/**
 * Opens a request and reports its progress through `onPhase`. Resolves once the
 * request exists; returns a function that cancels it.
 */
export async function startZkPassport(opts: { owner: string; tier: 1 | 2; devMode: boolean; purpose: string; onPhase: (p: ZkPhase) => void }): Promise<() => void> {
  const { owner, tier, devMode, purpose, onPhase } = opts;
  const { ZKPassport } = await import("@zkpassport/sdk");
  const zk = new ZKPassport();
  const builder = await zk.request({
    name: "Fundora",
    logo: `${window.location.origin}/img/mark.png`,
    purpose,
    scope: ZK_SCOPE,
    devMode,
  });
  // The server rebuilds this same query from the tier and the wallet; a weaker one would not verify.
  let q = builder.gte("age", 18).sanctions().bind("custom_data", bindTag(owner));
  if (tier === 2) q = q.facematch("strict");
  const req = q.done();
  let done = false;
  const url = req.url;

  req.onRequestReceived(() => !done && onPhase({ kind: "received", url }));
  req.onGeneratingProof(() => !done && onPhase({ kind: "proving", url }));
  req.onReject(() => !done && ((done = true), onPhase({ kind: "rejected" })));
  req.onError((message) => !done && ((done = true), onPhase({ kind: "error", message })));
  req.onSuccess(async ({ proofs, result }) => {
    done = true;
    onPhase({ kind: "verifying" });
    try {
      const r = await submitProofs({ owner, tier, proofs, queryResult: result });
      if (r === "used") return onPhase({ kind: "used" }), false;
      if (r.status === "approved" && r.record) return onPhase({ kind: "approved", record: r.record }), true;
      onPhase({ kind: "declined", checks: r.checks });
      return false;
    } catch (e) {
      onPhase({ kind: "error", message: (e as Error).message });
      return false;
    }
  });

  onPhase({ kind: "waiting", url });
  return () => {
    done = true;
    zk.cancelRequest(req.requestId);
  };
}

/** Phones open the request straight in the app; computers show a QR code. */
export const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
