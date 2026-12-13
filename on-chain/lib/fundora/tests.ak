use aiken/collection/list
use cardano/assets.{add, from_asset, zero}
use cardano/transaction.{Input, Transaction, placeholder}
use fundora/fixtures.{
  admin, buyer, buyer_address, day, fresh_profile, from, grace_ms, interval_ms,
  lp_value, merchant, merchant_address, merchant_id, merchant_input, now, params,
  plan_input, plan_output, plan_ref, policy, pool_input, pool_output, pool_ref,
  profile_input, profile_output, protocol_output, settings_input, standard_plan,
  the_plan_id, wallet_input, wallet_output,
}
use fundora/levels.{unit}
use fundora/logic
use fundora/types.{
  Daily, Main, Merchant, MerchantDatum, Node, NodeDatum, Plan, PoolState,
  Profile, ProfileDatum,
}
use fundora/utils.{
  lp_token, merchant_name, node_name, node_prefix, pool_token, profile_name,
}

// Every action has one test where all conditions hold, then one `fail` test
// per guard, each breaking exactly one condition: proof that every guard
// actually guards.

// ======================================================= purchase (OpenPlan)

/// Knobs for a purchase; `good_buy()` is the honest level-1 purchase of a
/// 100 fUSD laptop: 60 down, 40 financed, 4% merchant fee.
type Buy {
  level: Int,
  price: Int,
  down: Int,
  used_before: Int,
  paused: Bool,
  signed: Bool,
  frozen: Bool,
  merchant_gets: Int,
  pool_pays: Int,
  extra_mint: Bool,
  installments: Int,
  next_due_shift: Int,
  inflate_points: Int,
  merchant_line: types.Line,
}

fn good_buy() -> Buy {
  Buy {
    level: 1,
    price: 100 * unit,
    down: 60 * unit,
    used_before: 0,
    paused: False,
    signed: True,
    frozen: False,
    merchant_gets: 96 * unit,
    pool_pays: 36 * unit,
    extra_mint: False,
    installments: 0,
    next_due_shift: 0,
    inflate_points: 0,
    merchant_line: Main,
  }
}

const pool_balance = 1_000 * unit

fn buy_tx(b: Buy) -> Transaction {
  let principal = b.price - b.down
  let count = if b.installments == 0 {
    levels.installments(b.level)
  } else {
    b.installments
  }
  let profile = Profile {
    ..fresh_profile(b.level),
    used_main: b.used_before,
    frozen: b.frozen,
  }
  let points = profile.points + levels.to_points(b.down) + b.inflate_points
  let new_profile = when b.merchant_line is {
    Main ->
      Profile {
        ..profile,
        used_main: b.used_before + principal,
        points,
        level: levels.level_for_points(points),
        active_plans: 1,
      }
    Daily ->
      Profile {
        ..profile,
        used_daily: principal,
        points,
        level: levels.level_for_points(points),
        active_plans: 1,
      }
  }
  let plan = Plan {
    plan_id: the_plan_id(),
    buyer,
    merchant_id,
    line: b.merchant_line,
    price: b.price,
    down_payment: b.down,
    principal,
    remaining: principal,
    installment: principal / count,
    installments_total: count,
    installments_paid: 0,
    interval_ms,
    next_due: now + interval_ms + b.next_due_shift,
    grace_ms,
    late_fee_bps: 500,
  }
  let mint = if b.extra_mint {
    from_asset(policy, the_plan_id(), 1) |> add(policy, lp_token, 1)
  } else {
    from_asset(policy, the_plan_id(), 1)
  }
  Transaction {
    ..placeholder,
    inputs: [
      pool_input(
        pool_balance,
        PoolState { total_shares: 1_000 * unit, outstanding: 0 },
      ),
      profile_input(profile),
      wallet_input(b.down),
    ],
    reference_inputs: [
      merchant_input(Merchant { ..merchant(), line: b.merchant_line }),
      settings_input(b.paused),
    ],
    outputs: [
      wallet_output(merchant_address(), b.merchant_gets),
      pool_output(
        pool_balance - b.pool_pays,
        PoolState { total_shares: 1_000 * unit, outstanding: principal },
      ),
      profile_output(new_profile),
      plan_output(plan),
    ],
    mint,
    extra_signatories: if b.signed {
      [buyer]
    } else {
      []
    },
    validity_range: from(now),
  }
}

fn open_plan(b: Buy) -> Bool {
  logic.open_plan(params(), policy, buy_tx(b))
}

test purchase_succeeds() {
  open_plan(good_buy())
}

test purchase_at_level_4_with_lower_down_payment() {
  // 400 fUSD, 40% down, 4 installments, 4% fee: merchant gets 160 + 224.
  open_plan(
    Buy {
      ..good_buy(),
      level: 4,
      price: 400 * unit,
      down: 160 * unit,
      merchant_gets: 384 * unit,
      pool_pays: 224 * unit,
    },
  )
}

test purchase_on_daily_line() {
  // 30 fUSD of groceries: 18 down, 12 financed; daily limit at level 1 is 33.
  open_plan(
    Buy {
      ..good_buy(),
      price: 30 * unit,
      down: 18 * unit,
      merchant_gets: 28_800_000,
      pool_pays: 10_800_000,
      merchant_line: Daily,
    },
  )
}

test purchase_fails_when_paused() fail {
  open_plan(Buy { ..good_buy(), paused: True })
}

test purchase_fails_without_buyer_signature() fail {
  open_plan(Buy { ..good_buy(), signed: False })
}

test purchase_fails_for_frozen_profile() fail {
  open_plan(Buy { ..good_buy(), frozen: True })
}

test purchase_fails_with_low_down_payment() fail {
  // 50% down is a level-2 privilege.
  open_plan(
    Buy {
      ..good_buy(),
      down: 50 * unit,
      merchant_gets: 96 * unit,
      pool_pays: 46 * unit,
    },
  )
}

test purchase_fails_over_credit_line() fail {
  // 80 already used + 40 > 100 level-1 main line.
  open_plan(Buy { ..good_buy(), used_before: 80 * unit })
}

test purchase_fails_over_daily_line() fail {
  // 40 financed on the daily line > 33 level-1 daily limit.
  open_plan(Buy { ..good_buy(), merchant_line: Daily })
}

test purchase_fails_when_merchant_underpaid() fail {
  open_plan(Buy { ..good_buy(), merchant_gets: 95 * unit })
}

test purchase_fails_when_pool_overdrawn() fail {
  open_plan(Buy { ..good_buy(), pool_pays: 40 * unit })
}

test purchase_fails_with_extra_mint() fail {
  open_plan(Buy { ..good_buy(), extra_mint: True })
}

test purchase_fails_with_more_installments() fail {
  open_plan(Buy { ..good_buy(), installments: 6 })
}

test purchase_fails_with_late_first_due_date() fail {
  open_plan(Buy { ..good_buy(), next_due_shift: 30 * day })
}

test purchase_fails_with_inflated_points() fail {
  open_plan(Buy { ..good_buy(), inflate_points: 500 })
}

// ======================================================= installments (Pay)

/// Knobs for paying the next installment of `standard_plan()`.
type Payment {
  paid_before: Int,
  late: Bool,
  ambiguous: Bool,
  pays_late_fee: Bool,
  pool_short: Int,
  inflate_points: Int,
  keep_plan_open: Bool,
  second_profile: Bool,
  foreign_profile: Bool,
  negative_line: Bool,
  second_plan: Bool,
}

fn on_time(paid_before: Int) -> Payment {
  Payment {
    paid_before,
    late: False,
    ambiguous: False,
    pays_late_fee: False,
    pool_short: 0,
    inflate_points: 0,
    keep_plan_open: False,
    second_profile: False,
    foreign_profile: False,
    negative_line: False,
    second_plan: False,
  }
}

fn plan_after(paid_before: Int) -> Plan {
  let plan = standard_plan()
  Plan {
    ..plan,
    installments_paid: paid_before,
    remaining: plan.principal - paid_before * plan.installment,
    next_due: plan.next_due + paid_before * plan.interval_ms,
  }
}

fn pay_tx(p: Payment) -> Transaction {
  let plan = plan_after(p.paid_before)
  let is_last = p.paid_before + 1 == plan.installments_total
  let due = if is_last {
    plan.remaining
  } else {
    plan.installment
  }
  let deadline = plan.next_due + plan.grace_ms
  let range = if p.ambiguous {
    from(deadline - 300_000)
  } else if p.late {
    from(deadline + 1)
  } else {
    from(deadline - 2 * day)
  }
  let fee = if p.late && p.pays_late_fee {
    due * plan.late_fee_bps / levels.bps
  } else {
    0
  }
  let profile = Profile {
    ..fresh_profile(1),
    owner: if p.foreign_profile {
      fixtures.merchant_owner
    } else {
      buyer
    },
    points: 60,
    used_main: if p.negative_line {
      due - 1
    } else {
      plan.remaining
    },
    active_plans: 1,
  }
  let (points, level) = if p.late {
    (0, 1)
  } else {
    let earned = 60 + 2 * levels.to_points(due) + p.inflate_points
    (earned, levels.level_for_points(earned))
  }
  let new_profile = Profile {
    ..profile,
    used_main: profile.used_main - due,
    points,
    level,
    active_plans: if is_last {
      0
    } else {
      1
    },
    late_payments: if p.late {
      1
    } else {
      0
    },
  }
  let pool_state = PoolState {
    total_shares: 1_000 * unit,
    outstanding: 500 * unit,
  }
  let next_plan = Plan {
    ..plan,
    installments_paid: plan.installments_paid + 1,
    remaining: plan.remaining - due,
    next_due: plan.next_due + plan.interval_ms,
  }
  let plan_outputs = if is_last && !p.keep_plan_open {
    []
  } else {
    [plan_output(next_plan)]
  }
  let extra_inputs = if p.second_profile {
    [
      transaction.Input {
        output_reference: fixtures.oref(#"09", 0),
        output: protocol_output(
          fixtures.nft_value(profile_name(admin)),
          ProfileDatum(Profile { ..fresh_profile(1), owner: admin }),
        ),
      },
    ]
  } else if p.second_plan {
    // A second plan of the same buyer, hoping one pool output settles both.
    let other = Plan { ..plan, plan_id: fixtures.plan_name_of(#"0a") }
    [
      Input {
        output_reference: fixtures.oref(#"0a", 0),
        output: protocol_output(
          fixtures.nft_value(other.plan_id),
          types.PlanDatum(other),
        ),
      },
    ]
  } else {
    []
  }
  // The profile NFT is the buyer's; a foreign profile only changes the datum.
  let profile_nft = fixtures.nft_value(profile_name(buyer))
  Transaction {
    ..placeholder,
    inputs: [
      plan_input(plan),
      pool_input(500 * unit, pool_state),
      Input {
        output_reference: fixtures.profile_ref(),
        output: protocol_output(profile_nft, ProfileDatum(profile)),
      },
      wallet_input(due + fee),
      ..extra_inputs
    ],
    outputs: [
      pool_output(
        500 * unit + due + fee - p.pool_short,
        PoolState { ..pool_state, outstanding: pool_state.outstanding - due },
      ),
      protocol_output(profile_nft, ProfileDatum(new_profile)),
      ..plan_outputs
    ],
    mint: if is_last && !p.keep_plan_open {
      from_asset(policy, plan.plan_id, -1)
    } else {
      zero
    },
    validity_range: range,
  }
}

fn pay(p: Payment) -> Bool {
  logic.pay(params(), policy, plan_ref(), plan_after(p.paid_before), pay_tx(p))
}

test first_installment_on_time() {
  pay(on_time(0))
}

test second_installment_on_time() {
  pay(on_time(1))
}

test last_installment_closes_the_plan() {
  pay(on_time(2))
}

test late_installment_with_fee() {
  pay(Payment { ..on_time(0), late: True, pays_late_fee: True })
}

test late_installment_without_fee_fails() fail {
  pay(Payment { ..on_time(0), late: True, pays_late_fee: False })
}

test ambiguous_timing_fails() fail {
  pay(Payment { ..on_time(0), ambiguous: True })
}

test pool_underpaid_fails() fail {
  pay(Payment { ..on_time(0), pool_short: 1 })
}

test inflated_points_fail() fail {
  pay(Payment { ..on_time(0), inflate_points: 1 })
}

test last_installment_must_burn() fail {
  pay(Payment { ..on_time(2), keep_plan_open: True })
}

test extra_protocol_input_fails() fail {
  pay(Payment { ..on_time(0), second_profile: True })
}

// --------------------------------------------------- attacks on payments

test attack_pay_with_someone_elses_profile_fails() fail {
  pay(Payment { ..on_time(0), foreign_profile: True })
}

test attack_pay_driving_the_line_negative_fails() fail {
  pay(Payment { ..on_time(0), negative_line: True })
}

test attack_two_plans_one_payment_fails() fail {
  pay(Payment { ..on_time(0), second_plan: True })
}

test points_lift_level_after_good_history() {
  // A level-1 buyer at 90 points paying 13 fUSD on time reaches level 2.
  let earned = 90 + 2 * levels.to_points(13 * unit)
  levels.level_for_points(earned) == 2
}

// ============================================================== write-off

fn write_off_tx(start: Int, burn: Bool) -> Transaction {
  let plan = standard_plan()
  let profile = Profile {
    ..fresh_profile(3),
    used_main: plan.remaining,
    active_plans: 1,
  }
  let frozen = Profile {
    ..profile,
    used_main: 0,
    level: 1,
    points: 0,
    active_plans: 0,
    late_payments: 1,
    frozen: True,
  }
  let pool_state = PoolState {
    total_shares: 1_000 * unit,
    outstanding: 500 * unit,
  }
  Transaction {
    ..placeholder,
    inputs: [
      plan_input(plan),
      pool_input(500 * unit, pool_state),
      profile_input(profile),
    ],
    outputs: [
      pool_output(
        500 * unit,
        PoolState {
          ..pool_state,
          outstanding: pool_state.outstanding - plan.remaining,
        },
      ),
      profile_output(frozen),
    ],
    mint: if burn {
      from_asset(policy, plan.plan_id, -1)
    } else {
      zero
    },
    validity_range: from(start),
  }
}

test write_off_after_default_period() {
  let plan = standard_plan()
  logic.write_off(
    policy,
    plan_ref(),
    plan,
    write_off_tx(plan.next_due + levels.default_after_ms + 1, True),
  )
}

test write_off_too_early_fails() fail {
  let plan = standard_plan()
  logic.write_off(
    policy,
    plan_ref(),
    plan,
    write_off_tx(plan.next_due + levels.default_after_ms, True),
  )
}

test write_off_must_burn_the_plan() fail {
  let plan = standard_plan()
  logic.write_off(
    policy,
    plan_ref(),
    plan,
    write_off_tx(plan.next_due + levels.default_after_ms + 1, False),
  )
}

// ============================================================== liquidity

/// The pool holds 800 fUSD and is owed 200: NAV 1,000 for 1,000 shares.
fn pool_state() -> PoolState {
  PoolState { total_shares: 1_000 * unit, outstanding: 200 * unit }
}

fn deposit_tx(amount: Int, shares: Int, paused: Bool) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [pool_input(800 * unit, pool_state()), wallet_input(amount)],
    reference_inputs: [settings_input(paused)],
    outputs: [
      pool_output(
        800 * unit + amount,
        PoolState { ..pool_state(), total_shares: 1_000 * unit + shares },
      ),
      transaction.Output {
        address: buyer_address(),
        value: lp_value(shares),
        datum: transaction.NoDatum,
        reference_script: None,
      },
    ],
    mint: from_asset(policy, lp_token, shares),
  }
}

fn deposit(amount: Int, shares: Int, paused: Bool) -> Bool {
  logic.deposit(
    params(),
    policy,
    pool_ref(),
    pool_state(),
    deposit_tx(amount, shares, paused),
  )
}

test deposit_at_net_asset_value() {
  deposit(100 * unit, 100 * unit, False)
}

test deposit_cannot_overmint_shares() fail {
  deposit(100 * unit, 100 * unit + 1, False)
}

test deposit_fails_when_paused() fail {
  deposit(100 * unit, 100 * unit, True)
}

test first_deposit_is_one_to_one() {
  let empty = PoolState { total_shares: 0, outstanding: 0 }
  let tx = Transaction {
    ..placeholder,
    inputs: [pool_input(0, empty)],
    reference_inputs: [settings_input(False)],
    outputs: [
      pool_output(250 * unit, PoolState { ..empty, total_shares: 250 * unit }),
    ],
    mint: from_asset(policy, lp_token, 250 * unit),
  }
  logic.deposit(params(), policy, pool_ref(), empty, tx)
}

fn withdraw_tx(amount: Int, shares: Int) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [pool_input(800 * unit, pool_state())],
    outputs: [
      pool_output(
        800 * unit - amount,
        PoolState { ..pool_state(), total_shares: 1_000 * unit - shares },
      ),
      wallet_output(buyer_address(), amount),
    ],
    mint: from_asset(policy, lp_token, -shares),
  }
}

fn withdraw(amount: Int, shares: Int) -> Bool {
  logic.withdraw(
    params(),
    policy,
    pool_ref(),
    pool_state(),
    withdraw_tx(amount, shares),
  )
}

test withdraw_share_of_value() {
  withdraw(100 * unit, 100 * unit)
}

test withdraw_more_than_share_fails() fail {
  withdraw(100 * unit + 1, 100 * unit)
}

test withdraw_works_while_paused() {
  // Withdrawals never read the Settings: exits stay open during a pause.
  withdraw(50 * unit, 50 * unit)
}

// ============================================================== creation

fn init_tx(with_seed: Bool, head: Bool) -> Transaction {
  let head_outputs = if head {
    [
      protocol_output(
        fixtures.nft_value(node_prefix),
        NodeDatum(Node { key: #"", next: None }),
      ),
    ]
  } else {
    []
  }
  Transaction {
    ..placeholder,
    inputs: if with_seed {
      [wallet_input(0)]
    } else {
      []
    },
    outputs: [
      pool_output(0, PoolState { total_shares: 0, outstanding: 0 }),
      ..head_outputs
    ],
    mint: if head {
      from_asset(policy, pool_token, 1) |> add(policy, node_prefix, 1)
    } else {
      from_asset(policy, pool_token, 1)
    },
  }
}

test init_pool_with_seed() {
  logic.init_pool(fixtures.wallet_ref(), policy, init_tx(True, True))
}

test init_pool_without_seed_fails() fail {
  logic.init_pool(fixtures.wallet_ref(), policy, init_tx(False, True))
}

test init_pool_needs_registry_head() fail {
  logic.init_pool(fixtures.wallet_ref(), policy, init_tx(True, False))
}

fn register_tx(signed: Bool, fee_bps: Int) -> Transaction {
  let name = merchant_name(merchant_id)
  Transaction {
    ..placeholder,
    reference_inputs: [settings_input(False)],
    outputs: [
      protocol_output(
        fixtures.nft_value(name),
        MerchantDatum(Merchant { ..merchant(), fee_bps }),
      ),
    ],
    mint: from_asset(policy, name, 1),
    extra_signatories: if signed {
      [admin]
    } else {
      []
    },
  }
}

test register_merchant_by_admin() {
  logic.register_merchant(params(), policy, merchant_id, register_tx(True, 400))
}

test register_merchant_needs_admin() fail {
  logic.register_merchant(
    params(),
    policy,
    merchant_id,
    register_tx(False, 400),
  )
}

test register_merchant_caps_fee() fail {
  logic.register_merchant(
    params(),
    policy,
    merchant_id,
    register_tx(True, 1_500),
  )
}

/// Knobs for opening the buyer's profile. The honest case inserts the buyer
/// right after the registry head, into an empty registry.
type Join {
  signed: Bool,
  level: Int,
  // The node spent: its key and successor.
  key: ByteArray,
  next: Option<ByteArray>,
  // What the spent node points at afterwards (None: the buyer, as it should).
  relink: Option<Option<ByteArray>>,
  with_node: Bool,
  extra_node: Bool,
}

fn good_join() -> Join {
  Join {
    signed: True,
    level: 1,
    key: #"",
    next: None,
    relink: None,
    with_node: True,
    extra_node: False,
  }
}

fn node_input(key: ByteArray, next: Option<ByteArray>, byte: ByteArray) -> Input {
  Input {
    output_reference: fixtures.oref(byte, 0),
    output: protocol_output(
      fixtures.nft_value(node_name(key)),
      NodeDatum(Node { key, next }),
    ),
  }
}

fn profile_tx(j: Join) -> Transaction {
  let name = profile_name(buyer)
  let relinked = when j.relink is {
    Some(next) -> next
    None -> Some(buyer)
  }
  let spent = if j.with_node {
    [node_input(j.key, j.next, #"0b")]
  } else {
    []
  }
  let extra = if j.extra_node {
    [node_input(admin, None, #"0c")]
  } else {
    []
  }
  Transaction {
    ..placeholder,
    inputs: [wallet_input(0), ..list.concat(spent, extra)],
    reference_inputs: [settings_input(False)],
    outputs: [
      protocol_output(
        fixtures.nft_value(name),
        ProfileDatum(Profile { ..fresh_profile(1), level: j.level }),
      ),
      protocol_output(
        fixtures.nft_value(node_name(j.key)),
        NodeDatum(Node { key: j.key, next: relinked }),
      ),
      protocol_output(
        fixtures.nft_value(node_name(buyer)),
        NodeDatum(Node { key: buyer, next: j.next }),
      ),
    ],
    mint: from_asset(policy, name, 1) |> add(policy, node_name(buyer), 1),
    extra_signatories: if j.signed {
      [buyer]
    } else {
      []
    },
  }
}

fn join(j: Join) -> Bool {
  logic.open_profile(params(), policy, buyer, profile_tx(j))
}

test open_profile_at_level_one() {
  join(good_join())
}

test open_profile_between_two_owners() {
  // admin (ad..) < buyer (b0..) < merchant owner (c0..)
  join(Join { ..good_join(), key: admin, next: Some(fixtures.merchant_owner) })
}

test open_profile_needs_owner_signature() fail {
  join(Join { ..good_join(), signed: False })
}

test open_profile_cannot_start_higher() fail {
  join(Join { ..good_join(), level: 6 })
}

// --------------------------------------------- attacks on the registry

test attack_duplicate_profile_fails() fail {
  // The buyer is already registered: inserting after the node that holds the
  // buyer's own key is the only place left, and the key is not below.
  join(Join { ..good_join(), key: buyer, next: None })
}

test attack_duplicate_profile_before_existing_fails() fail {
  // ...nor right before it: the successor would be the buyer itself.
  join(Join { ..good_join(), key: admin, next: Some(buyer) })
}

test attack_insert_out_of_order_fails() fail {
  // The successor sorts below the buyer: the list would lose its order.
  join(Join { ..good_join(), key: #"", next: Some(admin) })
}

test attack_profile_without_registry_fails() fail {
  join(Join { ..good_join(), with_node: False })
}

test attack_spending_two_nodes_fails() fail {
  join(Join { ..good_join(), extra_node: True })
}

test attack_node_dropping_its_successor_fails() fail {
  // The spent node must point at the new owner, not skip or cut the list.
  join(
    Join {
      ..good_join(),
      key: admin,
      next: Some(fixtures.merchant_owner),
      relink: Some(None),
    },
  )
}

test node_spend_needs_a_new_profile() {
  !logic.profile_opened(
    Transaction { ..placeholder, mint: from_asset(policy, the_plan_id(), 1) },
    policy,
  ) && logic.profile_opened(profile_tx(good_join()), policy)
}

// -------------------------------------------- attacks on merchant updates

fn update_tx(
  fee_bps: Int,
  id: ByteArray,
  to_wallet: Bool,
  signed: Bool,
) -> Transaction {
  let name = merchant_name(merchant_id)
  let updated = Merchant { ..merchant(), fee_bps, merchant_id: id }
  Transaction {
    ..placeholder,
    inputs: [merchant_input(merchant())],
    reference_inputs: [settings_input(False)],
    outputs: [
      if to_wallet {
        transaction.Output {
          ..wallet_output(fixtures.merchant_address(), 0),
          value: fixtures.nft_value(name),
        }
      } else {
        protocol_output(fixtures.nft_value(name), MerchantDatum(updated))
      },
    ],
    extra_signatories: if signed {
      [admin]
    } else {
      []
    },
  }
}

fn update(tx: Transaction) -> Bool {
  logic.admin_update(params(), policy, merchant(), tx)
}

test admin_updates_merchant_fee() {
  update(update_tx(250, merchant_id, False, True))
}

test admin_removes_merchant() {
  update(
    Transaction {
      ..placeholder,
      inputs: [merchant_input(merchant())],
      reference_inputs: [settings_input(False)],
      mint: from_asset(policy, merchant_name(merchant_id), -1),
      extra_signatories: [admin],
    },
  )
}

test attack_merchant_update_without_admin_fails() fail {
  update(update_tx(250, merchant_id, False, False))
}

test attack_merchant_fee_above_ten_percent_fails() fail {
  update(update_tx(1_001, merchant_id, False, True))
}

test attack_merchant_negative_fee_fails() fail {
  update(update_tx(-1, merchant_id, False, True))
}

test attack_merchant_nft_taken_out_fails() fail {
  update(update_tx(400, merchant_id, True, True))
}

test attack_merchant_id_swapped_fails() fail {
  update(update_tx(400, "otherstore", False, True))
}

// ============================================================ delegation

test purchase_is_seen_as_plan_minted() {
  logic.plan_minted(buy_tx(good_buy()), policy)
}

test payment_is_seen_as_plan_spent() {
  logic.plan_spent(pay_tx(on_time(0)), policy)
}

test plain_pool_spend_is_not_a_plan() {
  !logic.plan_spent(withdraw_tx(1, 1), policy) && !logic.plan_minted(
    withdraw_tx(1, 1),
    policy,
  )
}

test shares_cannot_mint_without_pool() fail {
  logic.mint_shares(
    Transaction { ..placeholder, mint: from_asset(policy, lp_token, 1) },
    policy,
  )
}

test plan_burn_needs_plan_input() fail {
  logic.burn_plan(
    Transaction { ..placeholder, mint: from_asset(policy, the_plan_id(), -1) },
    policy,
  )
}

test admin_burn_only_merchants() fail {
  logic.admin_burn(
    params(),
    policy,
    Transaction {
      ..placeholder,
      reference_inputs: [settings_input(False)],
      mint: from_asset(policy, pool_token, -1),
      extra_signatories: [admin],
    },
  )
}
