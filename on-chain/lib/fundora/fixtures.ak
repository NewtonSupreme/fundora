use aiken/interval
use aiken/primitive/bytearray
use cardano/address.{Address}
use cardano/assets.{Assets, add, from_lovelace}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, ValidityRange,
}
use contracts_library/settings/types.{SettingsDatum} as settings_types
use fundora/levels.{unit}
use fundora/logic.{Params}
use fundora/types.{
  FundoraDatum, Main, Merchant, MerchantDatum, Plan, PlanDatum, PoolDatum,
  PoolState, Profile, ProfileDatum,
}
use fundora/utils.{
  lp_token, merchant_name, plan_name, pool_token, profile_name, protocol_address,
}
use protocol_settings.{FundoraConfig, ProtocolSettings}

// Shared test fixtures: keys, parameters, and builders for every protocol
// UTxO. Used by lib/fundora/tests.ak and validators/fundora.ak.

pub const policy = #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

pub const stable_policy =
  #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

pub const stable_name = "fUSD"

pub const settings_policy =
  #"11111111111111111111111111111111111111111111111111111111"

pub const settings_name = "settings"

pub const admin = #"adadadadadadadadadadadadadadadadadadadadadadadadadadadad"

pub const buyer = #"b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0"

pub const merchant_owner =
  #"c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0"

pub const merchant_id = "techstore"

pub const day = 86_400_000

pub const now = 1_765_000_000_000

pub const interval_ms = 1_209_600_000

pub const grace_ms = 259_200_000

pub const late_fee_bps = 500

pub fn params() -> Params {
  Params {
    settings_policy,
    settings_token_name: settings_name,
    stable_policy,
    stable_name,
  }
}

pub fn config(paused: Bool) -> FundoraConfig {
  FundoraConfig { paused, admin, interval_ms, grace_ms, late_fee_bps }
}

/// An output reference with a recognisable 32-byte transaction id.
pub fn oref(byte: ByteArray, index: Int) -> OutputReference {
  OutputReference {
    transaction_id: byte
      |> repeat(32),
    output_index: index,
  }
}

fn repeat(byte: ByteArray, times: Int) -> ByteArray {
  if times <= 0 {
    #""
  } else {
    bytearray.concat(byte, repeat(byte, times - 1))
  }
}

pub fn pool_ref() -> OutputReference {
  oref(#"01", 0)
}

pub fn profile_ref() -> OutputReference {
  oref(#"02", 1)
}

pub fn plan_ref() -> OutputReference {
  oref(#"03", 0)
}

pub fn wallet_ref() -> OutputReference {
  oref(#"04", 0)
}

pub fn merchant_ref() -> OutputReference {
  oref(#"05", 0)
}

pub fn settings_ref() -> OutputReference {
  oref(#"06", 0)
}

/// The plan NFT a purchase consuming the fixture profile mints.
pub fn the_plan_id() -> ByteArray {
  plan_name(profile_ref())
}

/// Another plan NFT name, from a different seed.
pub fn plan_name_of(byte: ByteArray) -> ByteArray {
  plan_name(oref(byte, 0))
}

pub fn merchant_address() -> Address {
  address.from_verification_key(merchant_owner)
}

pub fn buyer_address() -> Address {
  address.from_verification_key(buyer)
}

pub fn protocol_output(value: Assets, datum: FundoraDatum) -> Output {
  Output {
    address: protocol_address(policy),
    value,
    datum: InlineDatum(datum),
    reference_script: None,
  }
}

pub fn wallet_output(address: Address, stable: Int) -> Output {
  Output {
    address,
    value: from_lovelace(2_000_000)
      |> add(stable_policy, stable_name, stable),
    datum: NoDatum,
    reference_script: None,
  }
}

// ---------------------------------------------------------------- values

pub fn pool_value(stable: Int) -> Assets {
  from_lovelace(5_000_000)
    |> add(policy, pool_token, 1)
    |> add(stable_policy, stable_name, stable)
}

pub fn nft_value(name: ByteArray) -> Assets {
  from_lovelace(3_000_000) |> add(policy, name, 1)
}

pub fn lp_value(shares: Int) -> Assets {
  from_lovelace(2_000_000) |> add(policy, lp_token, shares)
}

// ---------------------------------------------------------------- inputs

pub fn pool_input(stable: Int, state: PoolState) -> Input {
  Input {
    output_reference: pool_ref(),
    output: protocol_output(pool_value(stable), PoolDatum(state)),
  }
}

pub fn pool_output(stable: Int, state: PoolState) -> Output {
  protocol_output(pool_value(stable), PoolDatum(state))
}

pub fn profile_input(profile: Profile) -> Input {
  Input {
    output_reference: profile_ref(),
    output: protocol_output(
      nft_value(profile_name(profile.owner)),
      ProfileDatum(profile),
    ),
  }
}

pub fn profile_output(profile: Profile) -> Output {
  protocol_output(nft_value(profile_name(profile.owner)), ProfileDatum(profile))
}

pub fn plan_input(plan: Plan) -> Input {
  Input {
    output_reference: plan_ref(),
    output: protocol_output(nft_value(plan.plan_id), PlanDatum(plan)),
  }
}

pub fn plan_output(plan: Plan) -> Output {
  protocol_output(nft_value(plan.plan_id), PlanDatum(plan))
}

pub fn wallet_input(stable: Int) -> Input {
  Input {
    output_reference: wallet_ref(),
    output: wallet_output(buyer_address(), stable),
  }
}

pub fn merchant() -> Merchant {
  Merchant {
    merchant_id,
    name: "TechStore",
    line: Main,
    fee_bps: 400,
    payout: merchant_address(),
  }
}

pub fn merchant_input(merchant: Merchant) -> Input {
  Input {
    output_reference: merchant_ref(),
    output: protocol_output(
      nft_value(merchant_name(merchant.merchant_id)),
      MerchantDatum(merchant),
    ),
  }
}

/// The contracts-library Settings UTxO, read as a reference input.
pub fn settings_input(paused: Bool) -> Input {
  let current: Data = ProtocolSettings { config: config(paused) }
  Input {
    output_reference: settings_ref(),
    output: Output {
      address: address.from_script(settings_policy),
      value: from_lovelace(2_000_000)
        |> add(settings_policy, settings_name, 1),
      datum: InlineDatum(
        SettingsDatum { current, next: None, next_apply: None },
      ),
      reference_script: None,
    },
  }
}

pub fn fresh_profile(level: Int) -> Profile {
  Profile {
    owner: buyer,
    level,
    points: levels.points_threshold(level),
    used_main: 0,
    used_daily: 0,
    active_plans: 0,
    late_payments: 0,
    frozen: False,
  }
}

/// A validity range of ten minutes starting at `start`.
pub fn from(start: Int) -> ValidityRange {
  interval.between(start, start + 600_000)
}

/// A level-1 purchase of 100 fUSD: 60 down, 40 financed in 3 installments.
pub fn standard_plan() -> Plan {
  let principal = 40 * unit
  Plan {
    plan_id: the_plan_id(),
    buyer,
    merchant_id,
    line: Main,
    price: 100 * unit,
    down_payment: 60 * unit,
    principal,
    remaining: principal,
    installment: principal / 3,
    installments_total: 3,
    installments_paid: 0,
    interval_ms,
    next_due: now + interval_ms,
    grace_ms,
    late_fee_bps,
  }
}
