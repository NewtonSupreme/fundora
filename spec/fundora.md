# Fundora protocol

Buy now, pay later on Cardano. A buyer pays a **down payment** and takes the
rest of the price in interest-free **installments**; the merchant is paid the
full price minus a **merchant discount rate (MDR)** at the moment of sale; a
**liquidity pool** funds the difference and earns the MDR and late fees.
Buyers move through six **Fundora Club levels**: paying on time earns points,
which raise the credit line, lower the down payment and add installments;
paying late costs a level.

## Actors

| Actor | Role |
|---|---|
| Buyer | Opens a profile, buys from approved merchants, pays installments. |
| Merchant | Approved by the admin; receives `price − fee` in stablecoins at each sale. |
| Liquidity provider (LP) | Deposits stablecoins into the pool, holds fLP shares, withdraws at net asset value. |
| Admin | Key in the Settings value: approves merchants (after off-chain KYB) and can pause. |
| Keeper | Anyone: may write off a plan 28 days past due (and keeps its locked ADA). |

## Assets

All protocol tokens are minted by one script, `fundora`, whose hash is both the
minting policy and the payment credential of the **protocol address**
(enterprise script address, no staking part).

| Token | Name | Supply | Held at |
|---|---|---|---|
| Pool NFT | `POOL` | 1, ever (one-shot: `pool_seed` must be spent) | protocol address, with `PoolDatum` |
| Merchant NFT | `M` ++ merchant id (≤ 28 bytes) | 1 per merchant | protocol address, with `MerchantDatum` |
| Profile NFT | `P` ++ owner key hash | 1 per key, enforced by the registry | protocol address, with `ProfileDatum` |
| Registry node | `R` ++ owner key hash; the head is `R` alone | 1 per profile, plus the head | protocol address, with `NodeDatum` |
| Plan NFT | `L` ++ tx id[0..29] ++ index (2 bytes): the profile UTxO consumed by the purchase | 1 per purchase | protocol address, with `PlanDatum` |
| fLP | `fLP` | fungible | LP wallets |

The **stablecoin** credit is denominated in is a parameter. On test networks it
is **fUSD** (`fusd` validator): anyone may mint up to 10,000 fUSD per
transaction and burn any amount. It has no value and is never used on mainnet.

## Parameters

`fundora(settings_policy, settings_token_name, stable_policy, stable_name, pool_seed)`

- `settings_policy`, `settings_token_name`: the contracts-library **Settings**
  instance whose current value is `ProtocolSettings { config: FundoraConfig }`:
  - `paused: Bool` blocks new profiles, purchases and deposits (never
    repayments, write-offs or withdrawals);
  - `admin: VerificationKeyHash`;
  - `interval_ms` between installments (15 days), `grace_ms` after a due date
    (3 days), `late_fee_bps` (500 = 5%).
  Changes go through Settings' propose → apply with a public delay.
- `stable_policy`, `stable_name`: the stablecoin.
- `pool_seed`: the output reference that makes the pool NFT one-shot.

## Levels (`lib/fundora/levels.ak`)

| Level | Name | Points from | Down payment | Installments | Main line | Daily line |
|---|---|---|---|---|---|---|
| 1 | Semilla | 0 | 60% | 3 | 100 | 33.33 |
| 2 | Bronce | 100 | 50% | 3 | 250 | 83.33 |
| 3 | Plata | 300 | 50% | 3 | 500 | 166.67 |
| 4 | Oro | 700 | 40% | 4 | 1,000 | 333.33 |
| 5 | Platino | 1,500 | 25% | 6 | 2,500 | 833.33 |
| 6 | Diamante | 3,000 | 20% | 6 | 5,000 | 1,666.67 |

Lines are in whole stablecoins and bound the principal outstanding on each
line. A merchant belongs to one line (main: durable goods; daily: groceries,
pharmacy, restaurants). Points: 1 per stablecoin of down payment, 2 per
stablecoin of installment paid on time. A late payment demotes one level and
resets points to that level's threshold.

## Datums and redeemers (`lib/fundora/types.ak`)

`FundoraDatum = PoolDatum(PoolState) | MerchantDatum(Merchant) | ProfileDatum(Profile) | PlanDatum(Plan) | NodeDatum(Node)`

- `PoolState { total_shares, outstanding }`; the stablecoins are the value.
  `nav = balance + outstanding`.
- `Merchant { merchant_id, name, line, fee_bps, payout: Address }`.
- `Profile { owner, level, points, used_main, used_daily, active_plans, late_payments, frozen }`.
- `Plan { plan_id, buyer, merchant_id, line, price, down_payment, principal, remaining, installment, installments_total, installments_paid, interval_ms, next_due, grace_ms, late_fee_bps }`.
- `Node { key, next: Option<key> }`: the **profile registry**, a linked list of
  every profile owner sorted by key hash. The head has the empty key.

Mint redeemers: `InitPool | RegisterMerchant{merchant_id} | OpenProfile{owner} | OpenPlan | BurnPlan | MintShares | AdminBurn`.
Spend redeemers: `Deposit | Withdraw | ViaPurchase | ViaPlan | Pay | WriteOff | AdminUpdate | Link`.

A UTxO at the protocol address without a datum (the published reference
script) can never be spent.

## Coordination

Each action has exactly one **coordinator** that checks everything; the other
protocol inputs only check that the coordinator runs:

| Action | Coordinator | Other protocol inputs |
|---|---|---|
| Purchase | mint `OpenPlan` | pool, profile: `ViaPurchase` (a plan NFT is minted) |
| Installment, write-off | the plan input (`Pay`, `WriteOff`) | pool, profile: `ViaPlan` (a plan input is spent); mint `BurnPlan` on close |
| Deposit, withdraw | the pool input | mint `MintShares` (the pool is spent) |
| Open a profile | mint `OpenProfile` | the preceding registry node: `Link` (a node is minted) |
| Update a merchant | the merchant input (`AdminUpdate`) | none |

Every coordinator pins the **exact set of protocol inputs**, the **exact
continuing outputs** (address, no reference script, same tokens, lovelace not
lower, expected datum) and **everything minted under the policy**, so two
actions can never share a transaction and no value can leak.

## Transactions

### Purchase (`OpenPlan`)
Inputs: pool, buyer profile (exactly these two protocol inputs). Reference
inputs: merchant NFT UTxO, Settings. Mint: the plan NFT named after the
profile input. The rules:

- not paused; buyer signs; profile not frozen; merchant UTxO at the protocol address;
- `down_payment × 10000 ≥ price × down_bps(level)`; `principal = price − down_payment ≥ installments(level)`;
- line: `used(line) + principal ≤ line_limit(line, level)`;
- `fee = price × fee_bps / 10000`, `payout = principal − fee > 0`;
- the merchant's payout address receives `≥ price − fee` stablecoins;
- pool: value continues minus `payout`; `outstanding += principal`;
- profile: line used `+= principal`, points `+= down_payment` (whole units), level recomputed, `active_plans + 1`;
- plan datum is exactly the agreement, with `next_due = validity lower bound + interval_ms` and the Settings' grace and late fee frozen in.

### Installment (`Pay`)
Inputs: plan, pool, buyer profile (exactly three). Anyone may pay.

- the profile spent is the plan's buyer's (`profile.owner == plan.buyer`);
- due = `installment`, or `remaining` for the last one; `due > 0`, and the
  line used after paying is never below zero;
- **on time** if the validity range ends by `next_due + grace`; **late** if it
  starts after; an ambiguous range is rejected;
- late fee = `due × late_fee_bps / 10000`, only when late;
- pool: `+ due + late fee`, `outstanding − due`;
- profile: line `− due`; on time: points `+ 2 × due` and level recomputed;
  late: demoted one level, points reset, `late_payments + 1`; last: `active_plans − 1`;
- not last: the plan continues with `installments_paid + 1`, `remaining − due`,
  `next_due + interval`, nothing minted; last: the plan NFT is burned.

### Write-off (`WriteOff`)
Inputs: plan, pool, profile (the plan's buyer's; its line never goes below
zero). Valid from `next_due + 28 days`. Pool
`outstanding − remaining` (the loss is borne by LPs), profile frozen at level 1
with 0 points, line released, plan NFT burned.

### Deposit / withdraw
Single protocol input: the pool. Deposit (not while paused): mints `shares`
fLP for `amount` stablecoins with `shares ≤ amount` for the first deposit,
else `shares × nav ≤ amount × total_shares`. Withdraw (always open): burns
`shares` and takes `amount` with `amount × total_shares ≤ shares × nav`, paid
from the pool's balance.

### Creation
- `InitPool`: spends `pool_seed`, mints `POOL` to the protocol address with
  `PoolState{0, 0}` and the registry head `R` with `Node{ key: "", next: None }`.
- `RegisterMerchant`: admin signs; id 1–28 bytes; fee 0–1000 bps; the NFT goes to the protocol address with that merchant's datum.
- `OpenProfile`: not paused; the owner signs; a fresh level-1 profile. The
  one protocol input is the registry node `n` with `n.key < owner` and
  (`n.next` is empty or `owner < n.next`); it continues with `next = owner`,
  and a new node `{ key: owner, next: n.next }` is minted beside the profile
  NFT. A second profile for the same key has no node to go after, so **one
  wallet holds at most one profile**.
- `AdminUpdate` (spend merchant): admin signs, and either the merchant NFT is
  burned in the same transaction, or it continues alone at the protocol
  address with the same merchant id and a fee of 0–1000 bps.
- `AdminBurn` (burn merchant NFTs): admin only.

## Invariants

1. One pool, forever. The pool NFT never leaves the protocol address.
2. `outstanding` equals the sum of `remaining` over open plans.
3. Each open plan is backed by exactly one plan NFT at the protocol address.
4. A merchant is always paid `price − fee` in the purchase transaction.
5. A buyer's principal outstanding never exceeds their line for their level.
6. LPs can always exit with their share of the pool's balance; pause cannot lock funds.
7. Nobody but the contract changes a profile's level, points or lines.
8. One wallet, one profile: the registry is sorted and every profile has its node.
9. No merchant's fee ever exceeds 10%, and merchant NFTs never leave the protocol address.

## Attack tests

Each rule above has a passing test and a `fail` test that breaks it
(`on-chain/lib/fundora/tests.ak`, 78 checks). The `attack_*` tests cover a
duplicate profile (inserted after the owner's own node, or before it),
an insertion out of order, a profile minted without the registry, two
registry nodes spent at once, a node that drops its successor, paying with
another buyer's profile, a payment that drives the line negative, two plans
settled by one payment (double satisfaction), and a merchant update that
lacks the admin, raises the fee above 10%, goes negative, takes the NFT out
or swaps the merchant id.

`off-chain/src/attacks.ts` sends eight malicious transactions to a running
chain with a fixed execution budget, so the node itself runs the scripts:
a duplicate profile, a 50% merchant fee, a merchant NFT taken out, an
underpaid installment, two plans for one payment, a pool drain without
burning fLP, a profile whose debt is erased, and an early write-off. The
devnet test requires all eight to be rejected; on preprod,
`npx tsx src/cli.ts attacks` records the node's answers in
`deployments/preprod-attacks.json`.

## Threat model and known limits

- **Sybil buyers.** The registry stops a wallet from opening two profiles,
  but one person can still hold many wallets and open one level-1 profile in
  each. Level-1 exposure is small: at most 100 of principal per
  profile, behind a 60% down payment the buyer has already paid, and the pool
  advances that principal minus the merchant fee. A default freezes the
  profile and only the higher levels, earned through on-time payments, bring
  larger lines. Production would bind profiles to an identity attestation
  (KYC / DID) without changing the validators' shape.
- **Merchant collusion.** A fake merchant could sell nothing to itself and
  default; merchants are therefore admin-approved after KYB, and the MDR plus
  the down payment cover the pool's exposure at low levels.
- **Admin key.** The admin approves merchants and can pause. Pausing never
  blocks repayments or withdrawals, and configuration changes are timelocked
  through Settings. A multisig admin is a drop-in (it is a key hash today).
- **Time.** On-time and late are decided only on unambiguous validity ranges,
  so a payer cannot choose a favourable interpretation.
- **Concurrency.** One pool UTxO serialises purchases and deposits (fine for
  a pilot); production would shard the pool into several UTxOs.
- **Contention-free reads.** Merchants and Settings are reference inputs, so
  purchases never contend on them.
