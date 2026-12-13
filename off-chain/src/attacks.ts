import {
  type BuiltTx,
  guard,
  mint,
  type NetworkInput,
  output,
  type PartEntry,
  referenceInput,
  spend,
  TxBuilder,
  type TxWallet,
  type UTxO,
  validity,
} from "@meshsdk/core";

import {
  MintRedeemer,
  merchantData,
  nodeData,
  nodeTokenName,
  planData,
  poolData,
  profileData,
  profileTokenName,
  SpendRedeemer,
} from "./data.js";
import { type Fundora, nextDueAmount, PROFILE_LOVELACE, NODE_LOVELACE, valueOf } from "./fundora.js";
import { UNIT } from "./levels.js";
import { type ChainIO, chainTime } from "./settings.js";

// Malicious transactions against a deployed Fundora, to show the chain refuses
// them. Each one is a well-formed transaction that breaks exactly one rule of
// the contract. Redeemers carry a fixed execution budget, so no evaluation runs
// before submission: the node itself executes the scripts and rejects the
// transaction (phase 2), and no collateral is taken. Used by the devnet test
// and by `npx tsx src/cli.ts attacks` on preprod.

/** A budget well inside the per-transaction limit, for up to four redeemers. */
const BUDGET = { mem: 3_000_000, steps: 1_200_000_000 };

export type AttackName =
  | "duplicate-profile"
  | "merchant-fee-hike"
  | "merchant-nft-theft"
  | "underpaid-installment"
  | "two-plans-one-payment"
  | "pool-drain"
  | "erase-debt"
  | "early-write-off";

export const ATTACKS: Record<AttackName, string> = {
  "duplicate-profile": "Open a second credit profile for a wallet that already has one",
  "merchant-fee-hike": "Admin raises a merchant's fee to 50% (cap is 10%)",
  "merchant-nft-theft": "Admin moves a merchant's registry NFT out of the protocol",
  "underpaid-installment": "Pay an installment while handing the pool half of what is due",
  "two-plans-one-payment": "Settle two plans with a single installment to the pool",
  "pool-drain": "Take 100 fUSD out of the pool without burning fLP shares",
  "erase-debt": "Reset the profile's used credit to zero without paying",
  "early-write-off": "Write off a plan (and its debt) long before it defaults",
};

export type AttackResult = {
  name: AttackName;
  description: string;
  /**
   * "rejected": the node refused it, as it should. "accepted" would be a
   * vulnerability. "error": the attack could not be built (no evidence either
   * way); "skipped": nothing to attack with.
   */
  outcome: "rejected" | "accepted" | "error" | "skipped";
  txHash?: string;
  reason: string;
};

const withStable = (utxo: UTxO, unit: string, delta: bigint) => {
  const v = valueOf(utxo);
  return { ...v, [unit]: (v[unit] ?? 0n) + delta };
};

function short(e: unknown): string {
  const err = e as { message?: string; details?: unknown; cause?: unknown };
  const text = [err.message, err.cause ? String(err.cause) : "", JSON.stringify(err.details ?? "", (_k, v) => (typeof v === "bigint" ? v.toString() : v))]
    .filter(Boolean)
    .join(" | ");
  const hint = /ScriptFailure|PlutusFailure|ValidationTagMismatch|script|Script|evaluat|redeemer|failed|rejected/i.exec(text);
  return (hint ? text.slice(Math.max(0, hint.index - 120), hint.index + 400) : text.slice(0, 500)).replace(/\s+/g, " ");
}

export class Attacks {
  private readonly builder: TxBuilder;

  constructor(
    private readonly fundora: Fundora,
    private readonly wallet: TxWallet,
    network: NetworkInput,
    private readonly provider: ChainIO,
  ) {
    // No local evaluation: the node runs the scripts.
    this.builder = new TxBuilder({ network, provider, evaluator: null });
  }

  private plutus(utxo: UTxO, data: unknown, label: string): PartEntry {
    return spend.plutus({ utxo, script: this.fundora.script(), redeemer: { data: data as never, exUnits: BUDGET }, label });
  }

  private build(parts: PartEntry[]): Promise<BuiltTx> {
    return this.builder.build(parts, { payer: this.wallet });
  }

  /** Build, sign and submit; the expected outcome is a rejection. */
  async run(name: AttackName): Promise<AttackResult> {
    const description = ATTACKS[name];
    let built: BuiltTx | null;
    try {
      built = await this.prepare(name);
    } catch (e) {
      return { name, description, outcome: "error", reason: `could not build: ${short(e)}` };
    }
    if (!built) return { name, description, outcome: "skipped", reason: "nothing to attack with (missing plans, merchant or profile)" };
    try {
      await built.sign();
      await built.submit();
      return { name, description, outcome: "accepted", txHash: built.txHash, reason: "the node accepted it" };
    } catch (e) {
      return { name, description, outcome: "rejected", txHash: built.txHash, reason: short(e) };
    }
  }

  private async prepare(name: AttackName): Promise<BuiltTx | null> {
    const f = this.fundora;
    const { keyHash } = await f.walletKey();
    const settings = await f.settingsUtxo();
    const now = await chainTime(this.provider);
    switch (name) {
      case "duplicate-profile": {
        const nodes = await f.registry();
        const pred = nodes.find((n) => n.node.next === keyHash);
        if (!pred || !(await f.profile(keyHash))) return null;
        const name = profileTokenName(keyHash);
        const node = nodeTokenName(keyHash);
        return this.build([
          this.plutus(pred.utxo, SpendRedeemer.Link, "registry node"),
          mint.plutus({
            script: f.script(),
            policyId: f.policyId,
            redeemer: { data: MintRedeemer.OpenProfile(keyHash), exUnits: BUDGET },
            assets: { [name]: 1n, [node]: 1n },
          }),
          output({
            address: f.address,
            value: { lovelace: PROFILE_LOVELACE, [f.unit(name)]: 1n },
            datum: {
              type: "inline",
              data: profileData({ owner: keyHash, level: 1, points: 0n, usedMain: 0n, usedDaily: 0n, activePlans: 0n, latePayments: 0n, frozen: false }),
            },
          }),
          output({ address: f.address, value: valueOf(pred.utxo), datum: { type: "inline", data: nodeData({ ...pred.node, next: keyHash }) } }),
          output({
            address: f.address,
            value: { lovelace: NODE_LOVELACE, [f.unit(node)]: 1n },
            datum: { type: "inline", data: nodeData({ key: keyHash, next: pred.node.next }) },
          }),
          referenceInput({ utxo: settings }),
          guard.pubKey({ keyHash }),
        ]);
      }
      case "merchant-fee-hike":
      case "merchant-nft-theft": {
        const [m] = await f.merchants();
        if (!m) return null;
        const admin = (await f.config()).admin;
        const target =
          name === "merchant-fee-hike"
            ? output({ address: f.address, value: valueOf(m.utxo), datum: { type: "inline", data: merchantData({ ...m.merchant, feeBps: 5_000n }) } })
            : output({ address: (await f.walletKey()).address, value: valueOf(m.utxo) });
        return this.build([this.plutus(m.utxo, SpendRedeemer.AdminUpdate, "merchant"), target, referenceInput({ utxo: settings }), guard.pubKey({ keyHash: admin })]);
      }
      case "underpaid-installment":
      case "two-plans-one-payment":
      case "early-write-off": {
        const plans = await f.plans(keyHash);
        const prof = await f.profile(keyHash);
        const pool = await f.pool();
        if (!prof || plans.length === 0 || (name === "two-plans-one-payment" && plans.length < 2)) return null;
        const [a, b] = plans;
        const due = nextDueAmount(a!.plan);
        const write = name === "early-write-off";
        const parts: PartEntry[] = [
          this.plutus(a!.utxo, write ? SpendRedeemer.WriteOff : SpendRedeemer.Pay, "plan"),
          this.plutus(pool.utxo, SpendRedeemer.ViaPlan, "pool"),
          this.plutus(prof.utxo, SpendRedeemer.ViaPlan, "profile"),
        ];
        if (name === "two-plans-one-payment") parts.push(this.plutus(b!.utxo, SpendRedeemer.Pay, "second plan"));
        const paid = write ? 0n : name === "underpaid-installment" ? due / 2n : due;
        const freed = write ? a!.plan.remaining : due;
        const p = prof.profile;
        const line = a!.plan.line;
        parts.push(
          output({
            address: f.address,
            value: withStable(pool.utxo, f.stableUnit, paid),
            datum: { type: "inline", data: poolData({ ...pool.state, outstanding: pool.state.outstanding - freed }) },
          }),
          output({
            address: f.address,
            value: valueOf(prof.utxo),
            datum: {
              type: "inline",
              data: profileData({
                ...p,
                usedMain: line === "main" ? p.usedMain - freed : p.usedMain,
                usedDaily: line === "daily" ? p.usedDaily - freed : p.usedDaily,
                ...(write ? { level: 1, points: 0n, activePlans: p.activePlans - 1n, latePayments: p.latePayments + 1n, frozen: true } : {}),
              }),
            },
          }),
        );
        if (write) {
          parts.push(
            mint.plutus({
              script: f.script(),
              policyId: f.policyId,
              redeemer: { data: MintRedeemer.BurnPlan, exUnits: BUDGET },
              assets: { [a!.plan.planId]: -1n },
            }),
          );
        } else {
          for (const x of name === "two-plans-one-payment" ? [a!, b!] : [a!]) {
            parts.push(
              output({
                address: f.address,
                value: valueOf(x.utxo),
                datum: {
                  type: "inline",
                  data: planData({ ...x.plan, installmentsPaid: x.plan.installmentsPaid + 1, remaining: x.plan.remaining - nextDueAmount(x.plan), nextDue: x.plan.nextDue + x.plan.intervalMs }),
                },
              }),
            );
          }
        }
        // Inside the payment window, so only the broken rule can fail it.
        parts.push(validity({ until: Math.min(now + 5 * 60_000, Number(a!.plan.nextDue + a!.plan.graceMs)) }));
        return this.build(parts);
      }
      case "pool-drain": {
        const pool = await f.pool();
        return this.build([
          this.plutus(pool.utxo, SpendRedeemer.Withdraw, "pool"),
          output({ address: f.address, value: withStable(pool.utxo, f.stableUnit, -100n * UNIT), datum: { type: "inline", data: poolData(pool.state) } }),
          referenceInput({ utxo: settings }),
        ]);
      }
      case "erase-debt": {
        const prof = await f.profile(keyHash);
        if (!prof) return null;
        return this.build([
          this.plutus(prof.utxo, SpendRedeemer.ViaPlan, "profile"),
          output({ address: f.address, value: valueOf(prof.utxo), datum: { type: "inline", data: profileData({ ...prof.profile, usedMain: 0n, usedDaily: 0n }) } }),
          guard.pubKey({ keyHash }),
        ]);
      }
    }
  }

  async runAll(names: AttackName[] = Object.keys(ATTACKS) as AttackName[]): Promise<AttackResult[]> {
    const out: AttackResult[] = [];
    for (const name of names) out.push(await this.run(name));
    return out;
  }
}
