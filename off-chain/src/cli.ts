import { type BuiltTx, stringToHex, type UTxO } from "@meshsdk/core";

import { writeFileSync } from "node:fs";

import { ATTACKS, type AttackName, Attacks } from "./attacks.js";
import { FUSD_TOKEN } from "./data.js";
import { Fundora, type FundoraDeployment, fusdScript, hasBundledBlueprint, planStatus } from "./fundora.js";
import { formatUnits, type Line, levelInfo, parseUnits } from "./levels.js";
import {
  type ChainProvider,
  createFundoraFromEnv,
  createWalletFromEnv,
  deploymentPath,
  describeProvider,
  type FundoraEnv,
  loadDeployment,
  loadEnv,
  resolveNetwork,
  saveDeployment,
  topupOnDevnet,
  waitForTx,
  waitUntil,
} from "./node.js";
import { chainTime, DAY_MS, launchSettings } from "./settings.js";

// Fundora command line: deploy the protocol and drive every action against a
// devnet or a public network (preprod by default). Amounts are in fUSD.
//
//   npm start                      status
//   npx tsx src/cli.ts deploy      settings + pool + reference script + demo merchants + liquidity
//   npx tsx src/cli.ts set-interval <days>
//   npx tsx src/cli.ts faucet [fUSD]
//   npx tsx src/cli.ts deposit <fUSD> | withdraw <fLP>
//   npx tsx src/cli.ts register-merchant <id> <name> <daily|main> <feeBps> [payout]
//   npx tsx src/cli.ts open-profile
//   npx tsx src/cli.ts buy <merchantId> <price> [downPayment]
//   npx tsx src/cli.ts pay [planId]
//   npx tsx src/cli.ts plans
//   npx tsx src/cli.ts pause | unpause
//   npx tsx src/cli.ts attacks [name…]   malicious transactions the chain must refuse

/** Demo merchants, with Cashea-like discount rates (MDR) per category. */
export const DEMO_MERCHANTS: { id: string; name: string; line: Line; feeBps: number }[] = [
  { id: "techstore", name: "TechStore", line: "main", feeBps: 400 },
  { id: "casahogar", name: "Casa & Hogar", line: "main", feeBps: 400 },
  { id: "modaurbana", name: "Moda Urbana", line: "main", feeBps: 400 },
  { id: "academiaplus", name: "Academia+", line: "main", feeBps: 400 },
  { id: "deportesya", name: "Deportes Ya", line: "main", feeBps: 400 },
  { id: "farmaciasalud", name: "Farmacia Salud", line: "daily", feeBps: 300 },
  { id: "mercadocentral", name: "Mercado Central", line: "daily", feeBps: 300 },
  { id: "saborcriollo", name: "Sabor Criollo", line: "daily", feeBps: 500 },
  // Insurers: annual premiums financed in installments (the insurer is paid up front).
  { id: "escudoseguros", name: "Escudo Seguros", line: "main", feeBps: 500 },
  { id: "ceibaseguros", name: "Ceiba Seguros", line: "main", feeBps: 450 },
  { id: "brujulaseguros", name: "Brújula Seguros", line: "main", feeBps: 550 },
];

const SEED_LIQUIDITY = parseUnits("5000");

function requireEnv(): FundoraEnv {
  if (!hasBundledBlueprint()) {
    throw new Error("No blueprint bundled. Build on-chain first: just -f ../on-chain/Justfile build");
  }
  const env = loadEnv();
  if (!env.ok) {
    throw new Error(`Missing configuration: ${env.missing.join(", ")}. See .env.example.`);
  }
  return env.env;
}

async function connect() {
  const env = requireEnv();
  const deployment = loadDeployment(env.deploymentName);
  if (!deployment) {
    throw new Error(`No deployment at ${deploymentPath(env.deploymentName)}. Run \`just deploy\` first.`);
  }
  return { env, ...(await createFundoraFromEnv(env, deployment)) };
}

async function submit(provider: ChainProvider, built: BuiltTx, address: string, what: string) {
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash, address);
  console.log(`  ✓ ${what}  ${built.txHash}`);
  return built.txHash;
}

const fusd = (n: bigint) => `${formatUnits(n)} fUSD`;
const span = (ms: number) =>
  ms >= DAY_MS ? `${ms / DAY_MS}d` : ms >= 3_600_000 ? `${ms / 3_600_000}h` : `${ms / 1000}s`;

// ------------------------------------------------------------------ status

async function status(): Promise<void> {
  if (!hasBundledBlueprint()) {
    console.log("No blueprint bundled. Build the on-chain component first:");
    console.log("  just -f ../on-chain/Justfile build");
    return;
  }
  const env = loadEnv();
  if (!env.ok) {
    console.log("To submit transactions, set (see .env.example):");
    for (const key of env.missing) console.log(`  - ${key}`);
    return;
  }
  console.log(`Network: ${env.env.deploymentName} via ${describeProvider(env.env.provider)}`);
  const deployment = loadDeployment(env.env.deploymentName);
  if (!deployment) {
    console.log("Not deployed yet. Run: just deploy");
    return;
  }
  const { fundora, wallet } = await createFundoraFromEnv(env.env, deployment);
  console.log(`Fundora script:  ${fundora.policyId}`);
  console.log(`Protocol address: ${fundora.address}`);
  console.log(`Settings NFT:    ${fundora.scripts.settings.policyId}`);
  console.log(`Stablecoin:      ${fundora.stableUnit}`);
  try {
    const [cfg, pool, merchants] = await Promise.all([fundora.config(), fundora.pool(), fundora.merchants()]);
    console.log(
      `Config: paused=${cfg.paused} interval=${span(cfg.intervalMs)} grace=${span(cfg.graceMs)} late fee=${cfg.lateFeeBps / 100}%`,
    );
    console.log(
      `Pool: liquidity ${fusd(pool.liquidity)}, outstanding ${fusd(pool.state.outstanding)}, ${formatUnits(pool.state.totalShares)} fLP`,
    );
    console.log(`Merchants: ${merchants.map((m) => `${m.merchant.name} (${Number(m.merchant.feeBps) / 100}%)`).join(", ")}`);
    const { keyHash } = await fundora.walletKey();
    const balance = await wallet.getBalance();
    const of = (unit: string) => BigInt(balance.find((a) => a.unit === unit)?.quantity ?? "0");
    console.log(`Wallet: ${formatUnits(of("lovelace"))} ADA, ${fusd(of(fundora.stableUnit))}`);
    const profile = await fundora.profile(keyHash);
    if (profile) {
      const p = profile.profile;
      const info = levelInfo(p.level);
      console.log(
        `Profile: level ${p.level} (${info.name}), ${p.points} pts, main ${fusd(p.usedMain)}/${fusd(info.mainLimit)}, daily ${fusd(p.usedDaily)}/${fusd(info.dailyLimit)}`,
      );
    } else console.log("Profile: none (just open-profile)");
  } catch (err) {
    console.log(err instanceof Error ? err.message : String(err));
  }
}

// ------------------------------------------------------------------ deploy

async function deploy(): Promise<void> {
  const env = requireEnv();
  const name = env.deploymentName;
  const { wallet, provider } = await createWalletFromEnv(env);
  const network = await resolveNetwork(env, provider);
  const address = await wallet.getChangeAddress();
  if (await topupOnDevnet(provider, address, "100000")) console.log("Funded the wallet from the devnet faucet.");

  let deployment = loadDeployment(name);
  if (!deployment) {
    console.log(`Deploying Fundora to ${name}…`);
    // Short terms on a devnet so tests can reach due dates; Fundora uses 15 days elsewhere.
    const devnet = name === "devnet";
    const config = {
      intervalMs: Number(process.env.FUNDORA_INTERVAL_MS ?? (devnet ? 120_000 : 15 * DAY_MS)),
      graceMs: Number(process.env.FUNDORA_GRACE_MS ?? (devnet ? 30_000 : 3 * DAY_MS)),
    };
    const launch = await launchSettings({ provider, wallet, network, config, applyDelay: devnet ? 0 : 60_000 });
    await submit(provider, launch.built, address, "Settings (contracts-library) launched");

    const utxos = await wallet.getUtxos();
    const seed = utxos.find((u: UTxO) => u.output.amount.length === 1) ?? utxos[0];
    if (!seed) throw new Error("No UTxO left for the pool seed");
    deployment = {
      network: name,
      settings: launch.deployment,
      poolSeed: { txHash: seed.input.txHash, outputIndex: seed.input.outputIndex },
      stable: { policyId: fusdScript().policyId, tokenName: FUSD_TOKEN },
    } satisfies FundoraDeployment;
    saveDeployment(name, deployment);
  }

  const txTtlMs = env.provider.kind === "yaci" ? 120_000 : undefined;
  // A corrected validator has a new policy id. The old pool seed and
  // reference script are bound to the previous policy, so keep the governed
  // Settings instance but select a fresh ADA-only seed and publish a new ref.
  const recordedFundora = new Fundora({ provider, network, wallet, deployment, txTtlMs });
  if (deployment.scriptHash && deployment.scriptHash !== recordedFundora.policyId) {
    console.log(`Contract policy changed on ${name}; preparing a fresh pool seed and reference script.`);
    const utxos = await wallet.getUtxos();
    const seed = utxos.find((u: UTxO) => u.output.amount.length === 1 && u.output.amount[0]?.unit === "lovelace")
      ?? utxos.find((u: UTxO) => u.output.amount.some((asset) => asset.unit === "lovelace"));
    if (!seed) throw new Error("The contract changed, but this wallet has no UTxO with ADA for a new pool seed.");
    deployment = {
      ...deployment,
      poolSeed: { txHash: seed.input.txHash, outputIndex: seed.input.outputIndex },
      referenceScript: undefined,
      scriptHash: undefined,
      address: undefined,
    };
    saveDeployment(name, deployment);
  }
  let fundora = new Fundora({ provider, network, wallet, deployment, txTtlMs });
  const hasPool = await fundora.pool().then(() => true, () => false);
  if (!hasPool) await submit(provider, await fundora.initPool(), address, "Pool NFT minted");

  if (!deployment.referenceScript) {
    const hash = await submit(provider, await fundora.publishReferenceScript(), address, "Reference script published");
    const outs = await provider.fetchUTxOs(hash);
    const ref = outs.find((u) => u.output.scriptRef);
    if (!ref) throw new Error("The reference script output was not found");
    deployment = { ...deployment, referenceScript: { txHash: hash, outputIndex: ref.input.outputIndex } };
    saveDeployment(name, deployment);
    fundora = new Fundora({ provider, network, wallet, deployment, txTtlMs });
  }

  const payout = process.env.MERCHANT_PAYOUT_ADDRESS?.trim() || address;
  for (const m of DEMO_MERCHANTS) {
    if (await fundora.merchant(stringToHex(m.id))) continue;
    await submit(provider, await fundora.registerMerchant({ ...m, payout }), address, `Merchant ${m.name}`);
  }

  const pool = await fundora.pool();
  if (pool.state.totalShares === 0n) {
    await submit(provider, await fundora.faucet(), address, "10,000 test fUSD minted");
    const { built } = await fundora.deposit(SEED_LIQUIDITY);
    await submit(provider, built, address, `Seed liquidity ${fusd(SEED_LIQUIDITY)}`);
  }

  saveDeployment(name, deployment);
  console.log(`Deployment recorded in ${deploymentPath(name)}`);
  console.log(`  Fundora script hash (policy id): ${fundora.policyId}`);
  console.log(`  Protocol address:                ${fundora.address}`);
  console.log(`  Settings NFT policy id:          ${fundora.scripts.settings.policyId}`);
  console.log(`  fUSD policy id:                  ${deployment.stable.policyId}`);
}

// ----------------------------------------------------------------- actions

async function withFundora(fn: (c: Awaited<ReturnType<typeof connect>> & { address: string }) => Promise<void>) {
  const c = await connect();
  const address = await c.wallet.getChangeAddress();
  if (await topupOnDevnet(c.provider, address, "10000")) console.log("Funded the wallet from the devnet faucet.");
  await fn({ ...c, address });
}

async function setPaused(paused: boolean): Promise<void> {
  await withFundora(async ({ fundora, provider, address }) => {
    const settings = fundora.settings();
    const state = await settings.read();
    if (state.config.paused === paused && !state.pending) {
      console.log(`Already paused = ${paused}.`);
      return;
    }
    let applyAfter: number;
    if (state.pending?.config.paused === paused) applyAfter = state.pending.applyAfter;
    else {
      const proposal = await settings.proposePaused(paused);
      await submit(provider, proposal.built, address, `Proposed paused = ${paused}`);
      applyAfter = proposal.applyAfter;
    }
    console.log(`Waiting until ${new Date(applyAfter).toISOString()} to apply…`);
    await waitUntil(provider, applyAfter);
    await submit(provider, await settings.apply(), address, `Applied paused = ${paused}`);
  });
}

async function setIntervalDays(days: number): Promise<void> {
  if (!Number.isInteger(days) || days < 1 || days > 60) throw new Error("interval must be a whole number from 1 to 60 days");
  await withFundora(async ({ fundora, provider, address }) => {
    const settings = fundora.settings();
    const state = await settings.read();
    const intervalMs = days * DAY_MS;
    if (state.config.intervalMs === intervalMs && !state.pending) {
      console.log(`Installment interval is already ${days} days.`);
      return;
    }
    let applyAfter: number;
    if (state.pending?.config.intervalMs === intervalMs) applyAfter = state.pending.applyAfter;
    else {
      const proposal = await settings.propose({ ...state.config, intervalMs });
      await submit(provider, proposal.built, address, `Proposed installment interval = ${days} days`);
      applyAfter = proposal.applyAfter;
    }
    console.log(`Waiting until ${new Date(applyAfter).toISOString()} to apply the new installment interval…`);
    await waitUntil(provider, applyAfter);
    await submit(provider, await settings.apply(), address, `Applied installment interval = ${days} days`);
  });
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const need = (n: number, usage: string) => {
    if (args.length < n) throw new Error(`usage: ${usage}`);
  };
  switch (command) {
    case undefined:
    case "status":
      return status();
    case "deploy":
      return deploy();
    case "pause":
      return setPaused(true);
    case "unpause":
      return setPaused(false);
    case "set-interval":
      need(1, "set-interval <days>");
      return setIntervalDays(Number(args[0]));
    case "faucet":
      return withFundora(async ({ fundora, provider, address }) => {
        const amount = args[0] ? parseUnits(args[0]) : undefined;
        await submit(provider, await fundora.faucet(amount), address, "fUSD minted");
      });
    case "deposit":
      need(1, "deposit <fUSD>");
      return withFundora(async ({ fundora, provider, address }) => {
        const { built, shares } = await fundora.deposit(parseUnits(args[0]!));
        await submit(provider, built, address, `Deposited, received ${formatUnits(shares)} fLP`);
      });
    case "withdraw":
      need(1, "withdraw <fLP>");
      return withFundora(async ({ fundora, provider, address }) => {
        const { built, amount } = await fundora.withdraw(parseUnits(args[0]!));
        await submit(provider, built, address, `Withdrew ${fusd(amount)}`);
      });
    case "register-merchant":
      need(4, "register-merchant <id> <name> <daily|main> <feeBps> [payout]");
      return withFundora(async ({ fundora, provider, address }) => {
        const [id, name, line, fee, payout] = args as [string, string, string, string, string?];
        if (line !== "daily" && line !== "main") throw new Error("line must be daily or main");
        const built = await fundora.registerMerchant({ id, name, line, feeBps: Number(fee), payout: payout ?? address });
        await submit(provider, built, address, `Merchant ${name} registered`);
      });
    case "open-profile":
      return withFundora(async ({ fundora, provider, address }) => {
        await submit(provider, await fundora.openProfile(), address, "Profile opened at level 1");
      });
    case "buy":
      need(2, "buy <merchantId> <price> [downPayment]");
      return withFundora(async ({ fundora, provider, address }) => {
        const { built, plan } = await fundora.purchase({
          merchantId: args[0]!,
          price: parseUnits(args[1]!),
          downPayment: args[2] ? parseUnits(args[2]) : undefined,
        });
        await submit(provider, built, address, "Purchase financed");
        console.log(
          `  paid ${fusd(plan.downPayment)} now; ${plan.installmentsTotal} installments of ${fusd(plan.installment)}, first due ${new Date(Number(plan.nextDue)).toISOString()}`,
        );
      });
    case "plans":
      return withFundora(async ({ fundora, provider }) => {
        const { keyHash } = await fundora.walletKey();
        const now = await chainTime(provider);
        for (const { plan } of await fundora.plans(keyHash)) {
          console.log(
            `${plan.planId.slice(2, 14)}…  ${fusd(plan.remaining)} left, ${plan.installmentsPaid}/${plan.installmentsTotal} paid, next ${new Date(Number(plan.nextDue)).toISOString()} [${planStatus(plan, now)}]`,
          );
        }
      });
    case "pay":
      return withFundora(async ({ fundora, provider, address }) => {
        const { keyHash } = await fundora.walletKey();
        const plans = await fundora.plans(keyHash);
        const target = args[0] ? plans.find((p) => p.plan.planId.includes(args[0]!)) : plans[0];
        if (!target) throw new Error("No open plan to pay");
        const { built, onTime, amount } = await fundora.pay(target.utxo);
        await submit(provider, built, address, `Paid ${fusd(amount)} ${onTime ? "on time" : "late"}`);
      });
    case "attacks":
      return withFundora(async ({ fundora, provider, wallet, network, env }) => {
        const names = (args.length ? args : Object.keys(ATTACKS)) as AttackName[];
        const attacks = new Attacks(fundora, wallet, network, provider);
        const results = [];
        for (const name of names) {
          if (!(name in ATTACKS)) throw new Error(`Unknown attack "${name}". One of: ${Object.keys(ATTACKS).join(", ")}`);
          const r = await attacks.run(name);
          results.push({ ...r, at: new Date().toISOString() });
          const mark = r.outcome === "rejected" ? "✓ rejected" : r.outcome === "accepted" ? "✗ ACCEPTED" : `• ${r.outcome}`;
          console.log(`${mark}  ${name}: ${r.description}`);
          console.log(`    ${r.reason.slice(0, 300)}`);
        }
        const file = deploymentPath(env.deploymentName).replace(/\.json$/, "-attacks.json");
        writeFileSync(file, JSON.stringify({ network: env.deploymentName, policyId: fundora.policyId, results }, null, 2) + "\n");
        console.log(`Evidence written to ${file}`);
        if (results.some((r) => r.outcome === "accepted")) process.exit(2);
      });
    default:
      throw new Error(
        `Unknown command "${command}". Use: status | deploy | faucet | deposit | withdraw | register-merchant | open-profile | buy | plans | pay | pause | unpause | attacks`,
      );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
