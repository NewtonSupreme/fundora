use aiken/collection/list
use aiken/primitive/bytearray
use cardano/assets.{AssetName, Assets, PolicyId}
use cardano/transaction.{OutputReference, Transaction, find_input}
use fundora/levels
use fundora/types.{
  Daily, Line, Main, Merchant, MerchantDatum, Node, NodeDatum, Plan, PlanDatum,
  PoolDatum, PoolState, Profile, ProfileDatum,
}
use fundora/utils.{
  datum_of, holds, is_plan_name, is_protocol_output, lower_bound, lp_token,
  merchant_name, merchant_prefix, minted, node_name, node_prefix, only_token,
  paid_to, plan_name, pool_token, profile_name, protocol_address, script_inputs,
  signed_by, the_input, the_output, value_continues,
}
use protocol_settings.{FundoraConfig}

// The rules of every Fundora action. The validator in
// validators/fundora.ak only dispatches to these functions.
//
// Coordination: a purchase is validated once, by the minting policy (it is
// the only way to mint a plan NFT); an installment or a write-off is validated
// once, by the plan input. The pool and profile inputs spent alongside only
// check that such a coordinator runs. Each coordinator pins the complete set
// of protocol inputs, the exact continuing outputs and everything minted
// under the policy, so no two actions can share one transaction.

/// Validator parameters shared by the actions.
pub type Params {
  settings_policy: PolicyId,
  settings_token_name: AssetName,
  stable_policy: PolicyId,
  stable_name: AssetName,
}

fn config(params: Params, tx: Transaction) -> FundoraConfig {
  protocol_settings.read(tx, params.settings_policy, params.settings_token_name)
}

fn stable_of(params: Params, value: Assets) -> Int {
  assets.quantity_of(value, params.stable_policy, params.stable_name)
}

fn add_stable(params: Params, value: Assets, amount: Int) -> Assets {
  assets.add(value, params.stable_policy, params.stable_name, amount)
}

fn used_on(profile: Profile, line: Line) -> Int {
  when line is {
    Daily -> profile.used_daily
    Main -> profile.used_main
  }
}

fn with_used(profile: Profile, line: Line, used: Int) -> Profile {
  when line is {
    Daily -> Profile { ..profile, used_daily: used }
    Main -> Profile { ..profile, used_main: used }
  }
}

// ------------------------------------------------------------- purchases

/// A purchase. The buyer pays the level's down payment to the merchant, the
/// pool pays the merchant the rest minus the merchant discount rate, and a
/// plan NFT records what the buyer owes.
pub fn open_plan(params: Params, policy: PolicyId, tx: Transaction) -> Bool {
  let cfg = config(params, tx)
  // Exactly two protocol inputs: the pool and the buyer's profile.
  expect [first, second] = script_inputs(tx, policy)
  let (pool_in, profile_in) = if holds(first.output.value, policy, pool_token) {
    (first, second)
  } else {
    (second, first)
  }
  expect PoolDatum(pool) = datum_of(pool_in.output)
  expect ProfileDatum(profile) = datum_of(profile_in.output)
  let name = plan_name(profile_in.output_reference)
  let plan_out = the_output(tx.outputs, policy, name)
  expect PlanDatum(plan) = datum_of(plan_out)
  let merchant_in = the_input(
    tx.reference_inputs,
    policy,
    merchant_name(plan.merchant_id),
  )
  expect MerchantDatum(merchant) = datum_of(merchant_in.output)

  let level = profile.level
  let count = levels.installments(level)
  let principal = plan.price - plan.down_payment
  let fee = plan.price * merchant.fee_bps / levels.bps
  let payout = principal - fee
  let used = used_on(profile, merchant.line) + principal
  let points = profile.points + levels.to_points(plan.down_payment)
  let expected_plan = Plan {
    plan_id: name,
    buyer: profile.owner,
    merchant_id: merchant.merchant_id,
    line: merchant.line,
    price: plan.price,
    down_payment: plan.down_payment,
    principal,
    remaining: principal,
    installment: principal / count,
    installments_total: count,
    installments_paid: 0,
    interval_ms: cfg.interval_ms,
    next_due: lower_bound(tx.validity_range) + cfg.interval_ms,
    grace_ms: cfg.grace_ms,
    late_fee_bps: cfg.late_fee_bps,
  }
  let expected_profile = Profile {
    ..with_used(profile, merchant.line, used),
    points,
    level: levels.level_for_points(points),
    active_plans: profile.active_plans + 1,
  }
  let pool_out = the_output(tx.outputs, policy, pool_token)
  let profile_out = the_output(tx.outputs, policy, profile_name(profile.owner))

  and {
    // Protocol is live, and the buyer is who they claim to be.
    !cfg.paused,
    holds(profile_in.output.value, policy, profile_name(profile.owner)),
    signed_by(tx, profile.owner),
    !profile.frozen,
    // The merchant is in the registry.
    merchant_in.output.address == protocol_address(policy),
    // Exactly one plan NFT, locked with an honest agreement.
    minted(tx, policy) == [Pair(name, 1)],
    is_protocol_output(plan_out, policy),
    only_token(plan_out.value, policy, name),
    plan == expected_plan,
    // Level rules: down payment, credit line.
    plan.price > 0,
    principal >= count,
    plan.down_payment * levels.bps >= plan.price * levels.down_payment_bps(
      level,
    ),
    used <= levels.line_limit(merchant.line, level),
    // The merchant gets the full price minus their fee, up front.
    payout > 0,
    paid_to(
      tx.outputs,
      merchant.payout,
      params.stable_policy,
      params.stable_name,
    ) >= plan.price - fee,
    // The pool funds exactly the payout and books the principal.
    is_protocol_output(pool_out, policy),
    value_continues(
      pool_out.value,
      add_stable(params, pool_in.output.value, -payout),
    ),
    datum_of(pool_out) == PoolDatum(
      PoolState { ..pool, outstanding: pool.outstanding + principal },
    ),
    // The profile draws on its line.
    is_protocol_output(profile_out, policy),
    value_continues(profile_out.value, profile_in.output.value),
    datum_of(profile_out) == ProfileDatum(expected_profile),
  }
}

// ---------------------------------------------------------- installments

/// Pay the next installment of `plan`, the input at `own_ref`. Paid by the
/// due date plus grace, it earns 2 points per stablecoin; paid later, it
/// carries the late fee and costs a level. The last one burns the plan NFT.
pub fn pay(
  params: Params,
  policy: PolicyId,
  own_ref: OutputReference,
  plan: Plan,
  tx: Transaction,
) -> Bool {
  expect [_, _, _] = script_inputs(tx, policy)
  expect Some(own) = find_input(tx.inputs, own_ref)
  let pool_in = the_input(tx.inputs, policy, pool_token)
  let profile_in = the_input(tx.inputs, policy, profile_name(plan.buyer))
  expect PoolDatum(pool) = datum_of(pool_in.output)
  expect ProfileDatum(profile) = datum_of(profile_in.output)

  let is_last = plan.installments_paid + 1 == plan.installments_total
  let due = if is_last {
    plan.remaining
  } else {
    plan.installment
  }
  let deadline = plan.next_due + plan.grace_ms
  let on_time = utils.ends_by(tx.validity_range, deadline)
  let late = utils.starts_after(tx.validity_range, deadline)
  let late_fee = if on_time {
    0
  } else {
    due * plan.late_fee_bps / levels.bps
  }
  let (points, level) = if on_time {
    let earned = profile.points + 2 * levels.to_points(due)
    (earned, levels.level_for_points(earned))
  } else {
    let demoted = levels.demote(profile.level)
    (levels.points_threshold(demoted), demoted)
  }
  let used_after = used_on(profile, plan.line) - due
  let expected_profile = Profile {
    ..with_used(profile, plan.line, used_after),
    points,
    level,
    active_plans: if is_last {
      profile.active_plans - 1
    } else {
      profile.active_plans
    },
    late_payments: if on_time {
      profile.late_payments
    } else {
      profile.late_payments + 1
    },
  }
  let pool_out = the_output(tx.outputs, policy, pool_token)
  let profile_out = the_output(tx.outputs, policy, profile_name(plan.buyer))

  and {
    holds(own.output.value, policy, plan.plan_id),
    // The profile freed is the plan's buyer's, and its line never goes
    // below zero.
    profile.owner == plan.buyer,
    due > 0,
    used_after >= 0,
    // Either clearly on time or clearly late; never ambiguous.
    on_time || late,
    // The pool collects the installment (and any late fee).
    is_protocol_output(pool_out, policy),
    value_continues(
      pool_out.value,
      add_stable(params, pool_in.output.value, due + late_fee),
    ),
    datum_of(pool_out) == PoolDatum(
      PoolState { ..pool, outstanding: pool.outstanding - due },
    ),
    // The profile frees the line and moves up (or down) the club.
    is_protocol_output(profile_out, policy),
    value_continues(profile_out.value, profile_in.output.value),
    datum_of(profile_out) == ProfileDatum(expected_profile),
    // The plan either moves to its next installment or is closed.
    if is_last {
      minted(tx, policy) == [Pair(plan.plan_id, -1)]
    } else {
      let plan_out = the_output(tx.outputs, policy, plan.plan_id)
      and {
        minted(tx, policy) == [],
        is_protocol_output(plan_out, policy),
        value_continues(plan_out.value, own.output.value),
        datum_of(plan_out) == PlanDatum(
          Plan {
            ..plan,
            installments_paid: plan.installments_paid + 1,
            remaining: plan.remaining - due,
            next_due: plan.next_due + plan.interval_ms,
          },
        ),
      }
    },
  }
}

/// Write off a plan more than 28 days past due. The loss is booked against
/// the pool, and the buyer's profile is frozen back at level 1. Anyone may
/// submit it once the time has come: it only records what already happened.
pub fn write_off(
  policy: PolicyId,
  own_ref: OutputReference,
  plan: Plan,
  tx: Transaction,
) -> Bool {
  expect [_, _, _] = script_inputs(tx, policy)
  expect Some(own) = find_input(tx.inputs, own_ref)
  let pool_in = the_input(tx.inputs, policy, pool_token)
  let profile_in = the_input(tx.inputs, policy, profile_name(plan.buyer))
  expect PoolDatum(pool) = datum_of(pool_in.output)
  expect ProfileDatum(profile) = datum_of(profile_in.output)
  let used_after = used_on(profile, plan.line) - plan.remaining
  let expected_profile = Profile {
    ..with_used(profile, plan.line, used_after),
    level: 1,
    points: 0,
    active_plans: profile.active_plans - 1,
    late_payments: profile.late_payments + 1,
    frozen: True,
  }
  let pool_out = the_output(tx.outputs, policy, pool_token)
  let profile_out = the_output(tx.outputs, policy, profile_name(plan.buyer))

  and {
    holds(own.output.value, policy, plan.plan_id),
    profile.owner == plan.buyer,
    used_after >= 0,
    utils.starts_after(
      tx.validity_range,
      plan.next_due + levels.default_after_ms,
    ),
    minted(tx, policy) == [Pair(plan.plan_id, -1)],
    is_protocol_output(pool_out, policy),
    value_continues(pool_out.value, pool_in.output.value),
    datum_of(pool_out) == PoolDatum(
      PoolState { ..pool, outstanding: pool.outstanding - plan.remaining },
    ),
    is_protocol_output(profile_out, policy),
    value_continues(profile_out.value, profile_in.output.value),
    datum_of(profile_out) == ProfileDatum(expected_profile),
  }
}

// -------------------------------------------------------------- liquidity

/// A liquidity provider adds stablecoins to the pool and mints fLP shares at
/// the pool's net asset value (balance + outstanding principal).
pub fn deposit(
  params: Params,
  policy: PolicyId,
  own_ref: OutputReference,
  pool: PoolState,
  tx: Transaction,
) -> Bool {
  let cfg = config(params, tx)
  expect [own] = script_inputs(tx, policy)
  expect [Pair(name, shares)] = minted(tx, policy)
  let pool_out = the_output(tx.outputs, policy, pool_token)
  let before = stable_of(params, own.output.value)
  let amount = stable_of(params, pool_out.value) - before
  let nav = before + pool.outstanding

  and {
    !cfg.paused,
    own.output_reference == own_ref,
    holds(own.output.value, policy, pool_token),
    name == lp_token,
    shares > 0,
    amount > 0,
    if pool.total_shares == 0 {
      shares <= amount
    } else {
      nav > 0 && shares * nav <= amount * pool.total_shares
    },
    is_protocol_output(pool_out, policy),
    value_continues(
      pool_out.value,
      add_stable(params, own.output.value, amount),
    ),
    datum_of(pool_out) == PoolDatum(
      PoolState { ..pool, total_shares: pool.total_shares + shares },
    ),
  }
}

/// A liquidity provider burns fLP and takes out at most their share of the
/// net asset value, from the stablecoins the pool holds. Always open, even
/// while the protocol is paused.
pub fn withdraw(
  params: Params,
  policy: PolicyId,
  own_ref: OutputReference,
  pool: PoolState,
  tx: Transaction,
) -> Bool {
  expect [own] = script_inputs(tx, policy)
  expect [Pair(name, burned)] = minted(tx, policy)
  let shares = -burned
  let pool_out = the_output(tx.outputs, policy, pool_token)
  let before = stable_of(params, own.output.value)
  let amount = before - stable_of(params, pool_out.value)
  let nav = before + pool.outstanding

  and {
    own.output_reference == own_ref,
    holds(own.output.value, policy, pool_token),
    name == lp_token,
    shares > 0,
    amount > 0,
    amount * pool.total_shares <= shares * nav,
    is_protocol_output(pool_out, policy),
    value_continues(
      pool_out.value,
      add_stable(params, own.output.value, -amount),
    ),
    datum_of(pool_out) == PoolDatum(
      PoolState { ..pool, total_shares: pool.total_shares - shares },
    ),
  }
}

// --------------------------------------------------------------- creation

/// Mint the one pool NFT and the head of the profile registry. One-shot: the
/// `seed` UTxO must be spent.
pub fn init_pool(
  seed: OutputReference,
  policy: PolicyId,
  tx: Transaction,
) -> Bool {
  let pool_out = the_output(tx.outputs, policy, pool_token)
  let head_out = the_output(tx.outputs, policy, node_prefix)
  and {
    list.any(tx.inputs, fn(input) { input.output_reference == seed }),
    // "POOL" sorts before "R".
    minted(tx, policy) == [Pair(pool_token, 1), Pair(node_prefix, 1)],
    is_protocol_output(pool_out, policy),
    only_token(pool_out.value, policy, pool_token),
    datum_of(pool_out) == PoolDatum(
      PoolState { total_shares: 0, outstanding: 0 },
    ),
    is_protocol_output(head_out, policy),
    only_token(head_out.value, policy, node_prefix),
    datum_of(head_out) == NodeDatum(Node { key: #"", next: None }),
  }
}

/// The admin approves a merchant: mints its registry NFT with its terms.
pub fn register_merchant(
  params: Params,
  policy: PolicyId,
  merchant_id: ByteArray,
  tx: Transaction,
) -> Bool {
  let cfg = config(params, tx)
  let name = merchant_name(merchant_id)
  let merchant_out = the_output(tx.outputs, policy, name)
  expect MerchantDatum(merchant) = datum_of(merchant_out)
  and {
    signed_by(tx, cfg.admin),
    bytearray.length(merchant_id) > 0,
    bytearray.length(merchant_id) <= 28,
    minted(tx, policy) == [Pair(name, 1)],
    is_protocol_output(merchant_out, policy),
    only_token(merchant_out.value, policy, name),
    merchant.merchant_id == merchant_id,
    merchant.fee_bps >= 0,
    merchant.fee_bps <= 1_000,
  }
}

/// A buyer opens their credit profile, at level 1 with nothing used, and
/// joins the registry. The one protocol input is the registry node that
/// precedes the owner: its key sorts below the owner and its successor (if
/// any) above, so no node, and therefore no profile, exists for that owner
/// yet. One wallet, one profile.
pub fn open_profile(
  params: Params,
  policy: PolicyId,
  owner: ByteArray,
  tx: Transaction,
) -> Bool {
  let cfg = config(params, tx)
  let name = profile_name(owner)
  let profile_out = the_output(tx.outputs, policy, name)
  expect [node_in] = script_inputs(tx, policy)
  expect NodeDatum(node) = datum_of(node_in.output)
  let node_out = the_output(tx.outputs, policy, node_name(node.key))
  let new_node_out = the_output(tx.outputs, policy, node_name(owner))
  and {
    !cfg.paused,
    bytearray.length(owner) == 28,
    signed_by(tx, owner),
    // "P" ++ owner sorts before "R" ++ owner.
    minted(tx, policy) == [Pair(name, 1), Pair(node_name(owner), 1)],
    // The owner fits strictly between the node and its successor.
    holds(node_in.output.value, policy, node_name(node.key)),
    bytearray.compare(node.key, owner) == Less,
    when node.next is {
      None -> True
      Some(next) -> bytearray.compare(owner, next) == Less
    },
    // The node now points at the owner, who points at the old successor.
    is_protocol_output(node_out, policy),
    value_continues(node_out.value, node_in.output.value),
    datum_of(node_out) == NodeDatum(Node { ..node, next: Some(owner) }),
    is_protocol_output(new_node_out, policy),
    only_token(new_node_out.value, policy, node_name(owner)),
    datum_of(new_node_out) == NodeDatum(Node { key: owner, next: node.next }),
    is_protocol_output(profile_out, policy),
    only_token(profile_out.value, policy, name),
    datum_of(profile_out) == ProfileDatum(
      Profile {
        owner,
        level: 1,
        points: 0,
        used_main: 0,
        used_daily: 0,
        active_plans: 0,
        late_payments: 0,
        frozen: False,
      },
    ),
  }
}

// ------------------------------------------------------------- delegation

/// A purchase is minting a plan NFT in this transaction.
pub fn plan_minted(tx: Transaction, policy: PolicyId) -> Bool {
  list.any(
    minted(tx, policy),
    fn(pair) {
      let Pair(name, quantity) = pair
      quantity == 1 && is_plan_name(name)
    },
  )
}

/// A plan input is being spent in this transaction.
pub fn plan_spent(tx: Transaction, policy: PolicyId) -> Bool {
  list.any(
    script_inputs(tx, policy),
    fn(input) {
      list.any(
        assets.flatten(input.output.value),
        fn(asset) {
          let (asset_policy, name, _) = asset
          asset_policy == policy && is_plan_name(name)
        },
      )
    },
  )
}

/// Burning plan NFTs: only alongside the plan input that validates it.
pub fn burn_plan(tx: Transaction, policy: PolicyId) -> Bool {
  let burned = minted(tx, policy)
  and {
    plan_spent(tx, policy),
    burned != [],
    list.all(
      burned,
      fn(pair) {
        let Pair(name, quantity) = pair
        quantity < 0 && is_plan_name(name)
      },
    ),
  }
}

/// Minting or burning fLP: only alongside the pool input that validates it.
pub fn mint_shares(tx: Transaction, policy: PolicyId) -> Bool {
  expect [Pair(name, _)] = minted(tx, policy)
  and {
    name == lp_token,
    list.any(
      script_inputs(tx, policy),
      fn(input) { holds(input.output.value, policy, pool_token) },
    ),
  }
}

/// The admin removes merchants from the registry.
pub fn admin_burn(params: Params, policy: PolicyId, tx: Transaction) -> Bool {
  let cfg = config(params, tx)
  let burned = minted(tx, policy)
  and {
    signed_by(tx, cfg.admin),
    burned != [],
    list.all(
      burned,
      fn(pair) {
        let Pair(name, quantity) = pair
        quantity < 0 && bytearray.starts_with(name, merchant_prefix)
      },
    ),
  }
}

/// A registry node is spent only to insert a profile after it: the
/// OpenProfile mint validates the insertion.
pub fn profile_opened(tx: Transaction, policy: PolicyId) -> Bool {
  list.any(
    minted(tx, policy),
    fn(pair) {
      let Pair(name, quantity) = pair
      quantity == 1 && bytearray.starts_with(name, node_prefix) && bytearray.length(
        name,
      ) == 29
    },
  )
}

/// The admin updates or removes a merchant. Removing burns its NFT; updating
/// keeps the NFT alone at the protocol address, with the same merchant id
/// and a fee of at most 10%.
pub fn admin_update(
  params: Params,
  policy: PolicyId,
  merchant: Merchant,
  tx: Transaction,
) -> Bool {
  let name = merchant_name(merchant.merchant_id)
  let removed = list.has(minted(tx, policy), Pair(name, -1))
  and {
    signed_by(tx, config(params, tx).admin),
    if removed {
      True
    } else {
      let merchant_out = the_output(tx.outputs, policy, name)
      expect MerchantDatum(updated) = datum_of(merchant_out)
      and {
        is_protocol_output(merchant_out, policy),
        only_token(merchant_out.value, policy, name),
        updated.merchant_id == merchant.merchant_id,
        updated.fee_bps >= 0,
        updated.fee_bps <= 1_000,
      }
    },
  }
}
