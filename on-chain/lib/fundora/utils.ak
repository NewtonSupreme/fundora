use aiken/collection/dict
use aiken/collection/list
use aiken/interval.{Finite}
use aiken/primitive/bytearray
use cardano/address.{Address, Script}
use cardano/assets.{AssetName, Assets, PolicyId}
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, ValidityRange,
}
use fundora/types.{FundoraDatum}

// Token names under the Fundora policy. Every protocol UTxO is authenticated
// by exactly one of these NFTs; fLP is the fungible liquidity share.

pub const pool_token: ByteArray = "POOL"

pub const lp_token: ByteArray = "fLP"

pub const profile_prefix: ByteArray = "P"

pub const plan_prefix: ByteArray = "L"

pub const merchant_prefix: ByteArray = "M"

/// Registry nodes: "R" ++ owner key hash; the head is "R" alone.
pub const node_prefix: ByteArray = "R"

/// All protocol UTxOs live at the script's enterprise address (no stake part),
/// so continuing outputs can be pinned to one exact address.
pub fn protocol_address(policy: PolicyId) -> Address {
  address.from_script(policy)
}

pub fn profile_name(owner: ByteArray) -> AssetName {
  bytearray.concat(profile_prefix, owner)
}

pub fn node_name(key: ByteArray) -> AssetName {
  bytearray.concat(node_prefix, key)
}

pub fn merchant_name(merchant_id: ByteArray) -> AssetName {
  bytearray.concat(merchant_prefix, merchant_id)
}

/// A plan NFT is named after the profile UTxO its purchase consumed: that
/// output can only be spent once, so the name is unique.
/// "L" ++ first 29 bytes of the tx id ++ output index on 2 bytes = 32 bytes.
pub fn plan_name(seed: OutputReference) -> AssetName {
  plan_prefix
    |> bytearray.concat(bytearray.take(seed.transaction_id, 29))
    |> bytearray.concat(bytearray.from_int_big_endian(seed.output_index, 2))
}

pub fn is_plan_name(name: AssetName) -> Bool {
  bytearray.starts_with(name, plan_prefix) && bytearray.length(name) == 32
}

/// Tokens of `policy` minted (positive) or burned (negative) by the tx.
pub fn minted(tx: Transaction, policy: PolicyId) -> Pairs<AssetName, Int> {
  tx.mint |> assets.tokens(policy) |> dict.to_pairs()
}

/// Whether a value holds exactly one unit of a token.
pub fn holds(value: Assets, policy: PolicyId, name: AssetName) -> Bool {
  assets.quantity_of(value, policy, name) == 1
}

/// Inputs locked by the protocol script.
pub fn script_inputs(tx: Transaction, policy: PolicyId) -> List<Input> {
  list.filter(
    tx.inputs,
    fn(input) { input.output.address.payment_credential == Script(policy) },
  )
}

/// The only input (among `inputs`) holding a token. Fails unless there is
/// exactly one.
pub fn the_input(
  inputs: List<Input>,
  policy: PolicyId,
  name: AssetName,
) -> Input {
  expect [input] = list.filter(
    inputs,
    fn(input) { holds(input.output.value, policy, name) },
  )
  input
}

/// The only output holding a token. Fails unless there is exactly one.
pub fn the_output(
  outputs: List<Output>,
  policy: PolicyId,
  name: AssetName,
) -> Output {
  expect [output] = list.filter(
    outputs,
    fn(output) { holds(output.value, policy, name) },
  )
  output
}

/// The inline Fundora datum of an output. Fails on any other datum.
pub fn datum_of(output: Output) -> FundoraDatum {
  expect InlineDatum(data) = output.datum
  expect datum: FundoraDatum = data
  datum
}

/// A protocol output: at the protocol address, with no reference script.
pub fn is_protocol_output(output: Output, policy: PolicyId) -> Bool {
  output.address == protocol_address(policy) && output.reference_script == None
}

/// `value` holds exactly the token and some lovelace.
pub fn only_token(value: Assets, policy: PolicyId, name: AssetName) -> Bool {
  assets.without_lovelace(value) == assets.from_asset(policy, name, 1)
}

/// A continuing output carries exactly the expected tokens and at least the
/// expected lovelace (a larger datum may need a larger minimum).
pub fn value_continues(actual: Assets, expected: Assets) -> Bool {
  and {
    assets.without_lovelace(actual) == assets.without_lovelace(expected),
    assets.lovelace_of(actual) >= assets.lovelace_of(expected),
  }
}

/// Total quantity of an asset sent to an address.
pub fn paid_to(
  outputs: List<Output>,
  address: Address,
  policy: PolicyId,
  name: AssetName,
) -> Int {
  list.foldl(
    outputs,
    0,
    fn(output, total) {
      if output.address == address {
        total + assets.quantity_of(output.value, policy, name)
      } else {
        total
      }
    },
  )
}

pub fn signed_by(tx: Transaction, key: ByteArray) -> Bool {
  list.has(tx.extra_signatories, key)
}

/// The finite lower bound of the validity range ("now" as far as the script
/// can tell). Fails if the range is open below.
pub fn lower_bound(range: ValidityRange) -> Int {
  expect Finite(time) = range.lower_bound.bound_type
  time
}

/// Whether the whole validity range ends at or before `time`.
pub fn ends_by(range: ValidityRange, time: Int) -> Bool {
  when range.upper_bound.bound_type is {
    Finite(upper) -> upper <= time
    _ -> False
  }
}

/// Whether the whole validity range starts strictly after `time`.
pub fn starts_after(range: ValidityRange, time: Int) -> Bool {
  when range.lower_bound.bound_type is {
    Finite(lower) -> lower > time
    _ -> False
  }
}
