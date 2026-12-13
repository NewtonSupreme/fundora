import { existsSync } from "node:fs";

import { config as loadDotenv } from "dotenv";
import { type BuiltTx, MeshWallet, stringToHex, YaciProvider } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { type AttackName, Attacks } from "./attacks.js";
import { FUSD_TOKEN } from "./data.js";
import { Fundora, type FundoraDeployment, fusdScript, hasBundledBlueprint } from "./fundora.js";
import { UNIT } from "./levels.js";
import { resolveNetwork, waitForTx, waitUntil } from "./node.js";
import { chainTime, launchSettings } from "./settings.js";

// End-to-end test of the whole Fundora protocol on a local Yaci devnet:
// deploy (Settings, pool, reference script, merchant, liquidity), open a
// profile, buy now / pay later with an on-time payment (level up), late
// payments (late fee, level down), the closing payment (plan burned), the
// liquidity provider's profit, and the pause switch (purchases and deposits
// stop, withdrawals don't), the one-profile-per-wallet registry, and eight
// malicious transactions the node must refuse. It runs only when a devnet is up (INDEXER_URL)
// and the blueprint is bundled; otherwise it skips, keeping `just test` green.

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}

const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();
const canRun = indexerUrl !== "" && hasBundledBlueprint();
const requireDevnet = (process.env.CARDANO_INIT_REQUIRE_DEVNET ?? "").trim() !== "";

if (requireDevnet && indexerUrl !== "" && !hasBundledBlueprint()) {
  describe("Fundora on a Yaci devnet", () => {
    it("must run under CARDANO_INIT_REQUIRE_DEVNET (devnet is live)", () => {
      throw new Error("Devnet is live but no bundled blueprint: build the on-chain component first.");
    });
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function poll<T>(fn: () => Promise<T>, ok: (v: T) => boolean, tries = 90, ms = 1000): Promise<T> {
  let last!: T;
  for (let i = 0; i < tries; i++) {
    last = await fn();
    if (ok(last)) return last;
    await wait(ms);
  }
  throw new Error("timed out waiting for the devnet");
}

const INTERVAL_MS = 90_000;
const GRACE_MS = 30_000;

(canRun ? describe : describe.skip)("Fundora on a Yaci devnet", () => {
  it("runs the full buy-now-pay-later cycle", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);

    const newWallet = async (ada: string[]) => {
      const brewed = MeshWallet.brew();
      const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
      const wallet = new MeshWallet({
        networkId: 0,
        fetcher: provider,
        submitter: provider,
        key: { type: "mnemonic", words },
      });
      await wallet.init();
      const address = await wallet.getChangeAddress();
      for (const amount of ada) await provider.addressTopup(address, amount);
      await poll(() => provider.fetchAddressUTxOs(address), (u) => u.length >= ada.length);
      return { wallet, address, words };
    };

    const admin = await newWallet(["10", "10000", "10000"]);
    const buyer = await newWallet(["10", "1000"]);
    const merchant = await newWallet(["10"]);
    const neighbour = await newWallet(["10", "100"]);

    const network = await resolveNetwork(
      {
        network: "preview",
        networkId: 0,
        provider: { kind: "yaci", url: indexerUrl, adminUrl },
        mnemonic: admin.words,
        deploymentName: "devnet",
      },
      provider,
    );
    const send = async (built: BuiltTx, address: string) => {
      await built.sign();
      try {
        await built.submit();
      } catch (e) {
        const err = e as { details?: unknown; cause?: unknown };
        console.error("SUBMIT FAILED", JSON.stringify(err.details ?? null, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 1)?.slice(0, 3000), String(err.cause ?? "").slice(0, 3000));
        throw e;
      }
      await waitForTx(provider, built.txHash, address);
      return built.txHash;
    };
    const fusdOf = async (address: string) =>
      (await provider.fetchAddressUTxOs(address)).reduce(
        (n, u) =>
          n +
          u.output.amount
            .filter((a) => a.unit === fusdScript().policyId + FUSD_TOKEN)
            .reduce((m, a) => m + BigInt(a.quantity), 0n),
        0n,
      );

    // ---------------------------------------------------------- deploy
    const launch = await launchSettings({
      provider,
      wallet: admin.wallet,
      network,
      applyDelay: 0,
      config: { intervalMs: INTERVAL_MS, graceMs: GRACE_MS },
    });
    await send(launch.built, admin.address);
    const seed = (await admin.wallet.getUtxos()).find((u) => u.output.amount.length === 1)!;
    let deployment: FundoraDeployment = {
      network: "devnet",
      settings: launch.deployment,
      poolSeed: { txHash: seed.input.txHash, outputIndex: seed.input.outputIndex },
      stable: { policyId: fusdScript().policyId, tokenName: FUSD_TOKEN },
    };
    let ops = new Fundora({ provider, network, wallet: admin.wallet, deployment, txTtlMs: 120_000 });
    await send(await ops.initPool(), admin.address);
    const refHash = await send(await ops.publishReferenceScript(), admin.address);
    const ref = (await provider.fetchUTxOs(refHash)).find((u) => u.output.scriptRef)!;
    deployment = { ...deployment, referenceScript: { txHash: refHash, outputIndex: ref.input.outputIndex } };
    ops = new Fundora({ provider, network, wallet: admin.wallet, deployment, txTtlMs: 120_000 });

    await send(
      await ops.registerMerchant({ id: "techstore", name: "TechStore", line: "main", feeBps: 400, payout: merchant.address }),
      admin.address,
    );
    expect((await ops.merchant(stringToHex("techstore")))?.merchant.name).toBe("TechStore");

    await send(await ops.faucet(), admin.address);
    const lp = await ops.deposit(5_000n * UNIT);
    await send(lp.built, admin.address);
    expect(lp.shares).toBe(5_000n * UNIT);
    expect((await ops.pool()).liquidity).toBe(5_000n * UNIT);

    // ----------------------------------------------------------- buyer
    const shop = new Fundora({ provider, network, wallet: buyer.wallet, deployment, txTtlMs: 120_000 });
    const { keyHash } = await shop.walletKey();
    await send(await shop.faucet(1_000n * UNIT), buyer.address);
    await send(await shop.openProfile(), buyer.address);
    expect((await shop.profile(keyHash))?.profile.level).toBe(1);

    // The chain enforces the level's down payment (60% at level 1).
    await expect(
      shop.purchase({ merchantId: "techstore", price: 150n * UNIT, downPayment: 80n * UNIT }),
    ).rejects.toThrow();

    // Buy 150 fUSD: 90 now, 3 x 20 later; the merchant gets 150 - 4% at once.
    const buy = await shop.purchase({ merchantId: "techstore", price: 150n * UNIT });
    await send(buy.built, buyer.address);
    expect(await fusdOf(merchant.address)).toBe(144n * UNIT);
    let pool = await shop.pool();
    expect(pool.liquidity).toBe((5_000n - 54n) * UNIT);
    expect(pool.state.outstanding).toBe(60n * UNIT);
    let profile = (await shop.profile(keyHash))!.profile;
    expect(profile).toMatchObject({ usedMain: 60n * UNIT, points: 90n, activePlans: 1n });

    // Installment 1, on time: +40 points, level 1 -> 2.
    let [plan] = await shop.plans(keyHash);
    const first = await shop.pay(plan!.utxo);
    expect(first.onTime).toBe(true);
    await send(first.built, buyer.address);
    profile = (await shop.profile(keyHash))!.profile;
    expect(profile).toMatchObject({ level: 2, points: 130n, usedMain: 40n * UNIT });

    // Installment 2, late: 5% late fee, back to level 1.
    [plan] = await shop.plans(keyHash);
    await waitUntil(provider, Number(plan!.plan.nextDue + plan!.plan.graceMs) + 2_000);
    const second = await shop.pay(plan!.utxo);
    expect(second.onTime).toBe(false);
    expect(second.amount).toBe(21n * UNIT);
    await send(second.built, buyer.address);
    profile = (await shop.profile(keyHash))!.profile;
    expect(profile).toMatchObject({ level: 1, points: 0n, latePayments: 1n });

    // Installment 3 closes the plan and burns its NFT.
    [plan] = await shop.plans(keyHash);
    const now = await chainTime(provider);
    if (now <= Number(plan!.plan.nextDue + plan!.plan.graceMs) && Number(plan!.plan.nextDue + plan!.plan.graceMs) - now < 60_000) {
      await waitUntil(provider, Number(plan!.plan.nextDue + plan!.plan.graceMs) + 2_000);
    }
    await send((await shop.pay(plan!.utxo)).built, buyer.address);
    expect(await shop.plans(keyHash)).toHaveLength(0);
    profile = (await shop.profile(keyHash))!.profile;
    expect(profile).toMatchObject({ usedMain: 0n, activePlans: 0n });

    // The pool got back what it advanced plus the merchant fee and late fees.
    pool = await shop.pool();
    expect(pool.state.outstanding).toBe(0n);
    expect(pool.liquidity).toBeGreaterThan(5_000n * UNIT);

    // ------------------------------------------- registry and attacks
    // A second buyer joins the registry: one node per wallet, kept in order.
    const next = new Fundora({ provider, network, wallet: neighbour.wallet, deployment, txTtlMs: 120_000 });
    await send(await next.openProfile(), neighbour.address);
    const keys = (await next.registry()).map((n) => n.node.key).sort();
    expect(keys).toHaveLength(3);
    expect(keys[0]).toBe("");
    // The off-chain library refuses a second profile, and so does the chain.
    await expect(shop.openProfile()).rejects.toThrow(/already/);

    // Two open plans to attack with.
    await send((await shop.purchase({ merchantId: "techstore", price: 30n * UNIT })).built, buyer.address);
    await send((await shop.purchase({ merchantId: "techstore", price: 40n * UNIT })).built, buyer.address);
    expect(await shop.plans(keyHash)).toHaveLength(2);

    const asBuyer: AttackName[] = ["duplicate-profile", "underpaid-installment", "two-plans-one-payment", "early-write-off", "erase-debt", "pool-drain"];
    const asAdmin: AttackName[] = ["merchant-fee-hike", "merchant-nft-theft"];
    const results = [
      ...(await new Attacks(shop, buyer.wallet, network, provider).runAll(asBuyer)),
      ...(await new Attacks(ops, admin.wallet, network, provider).runAll(asAdmin)),
    ];
    for (const r of results) console.log(`[attack] ${r.outcome.padEnd(8)} ${r.name}: ${r.reason.slice(0, 160)}`);
    expect(results.map((r) => [r.name, r.outcome])).toEqual([...asBuyer, ...asAdmin].map((n) => [n, "rejected"]));
    // Nothing moved: the plans, the merchant and the pool are as they were.
    expect(await shop.plans(keyHash)).toHaveLength(2);
    expect((await ops.merchant(stringToHex("techstore")))?.merchant.feeBps).toBe(400n);

    // ----------------------------------------------------------- pause
    const settings = ops.settings();
    const pause = await settings.proposePaused(true);
    await send(pause.built, admin.address);
    await waitUntil(provider, pause.applyAfter);
    await send(await settings.apply(), admin.address);
    expect((await ops.config()).paused).toBe(true);

    await expect(shop.purchase({ merchantId: "techstore", price: 50n * UNIT })).rejects.toThrow(/paused/);
    await expect(ops.deposit(10n * UNIT)).rejects.toThrow();
    // Withdrawals stay open, and the LP takes out more than it put in.
    const out = await ops.withdraw(1_000n * UNIT);
    await send(out.built, admin.address);
    expect(out.amount).toBeGreaterThan(1_000n * UNIT);
  }, 900_000);
});
