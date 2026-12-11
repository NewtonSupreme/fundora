use aiken/crypto.{VerificationKeyHash}
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{Transaction}
use contracts_library/settings/utils.{get_settings_datum}

// Fundora's protocol-wide configuration lives in a contracts-library Settings
// UTxO. Fundora only *reads* it (as a reference input); the Settings validator
// ships precompiled in `@contracts-library/meshjs`, and changes go through its
// two-step propose → apply flow, so borrowers, merchants and liquidity
// providers always get `applyDelay` of notice before a parameter changes.
//
//   just -f off-chain/Justfile settings-init   # launch it
//   just -f off-chain/Justfile pause           # pause new credit
//   just -f off-chain/Justfile unpause

/// The value stored in the Settings datum's `current` field. The typed
/// Settings validator only accepts a single-field record (`Constr(0, [_])`),
/// so every parameter is wrapped in `config`.
pub type ProtocolSettings {
  config: FundoraConfig,
}

/// Governed protocol parameters.
pub type FundoraConfig {
  /// While `True`, no new profile, purchase or liquidity deposit is accepted.
  /// Repayments and liquidity withdrawals always stay open.
  paused: Bool,
  /// Key that approves merchants (KYB) and manages the merchant registry.
  admin: VerificationKeyHash,
  /// Time between installments, in milliseconds (14 days on preprod).
  interval_ms: Int,
  /// Extra time after a due date before a payment counts as late.
  grace_ms: Int,
  /// Late fee charged on an overdue installment, in basis points.
  late_fee_bps: Int,
}

/// Read the configuration from the reference input holding the settings NFT.
/// Fails if that reference input is missing or malformed. `settings_policy`
/// and `settings_token_name` must come from validator parameters.
pub fn read(
  tx: Transaction,
  settings_policy: PolicyId,
  settings_token_name: AssetName,
) -> FundoraConfig {
  let datum = get_settings_datum(tx, settings_policy, settings_token_name)
  expect ProtocolSettings { config }: ProtocolSettings = datum.current
  config
}
