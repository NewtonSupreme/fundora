use aiken/collection/dict
use cardano/assets.{PolicyId, from_asset}
use cardano/transaction.{Transaction, placeholder}

// fUSD: a TEST stablecoin for preprod and local devnets only.
//
// Fundora denominates credit in a stablecoin, which the main validator takes
// as a parameter. On test networks there is no real one to use, so this
// faucet policy lets anyone mint up to 10,000 fUSD (6 decimals) per
// transaction, and burn any amount. It has no value and must never be used
// on mainnet, where Fundora is parameterised with a production stablecoin.

pub const token_name: ByteArray = "fUSD"

/// 10,000 fUSD in base units.
pub const max_mint = 10_000_000_000

validator fusd {
  mint(_redeemer: Data, policy_id: PolicyId, tx: Transaction) {
    expect [Pair(name, quantity)] = tx.mint
      |> assets.tokens(policy_id)
      |> dict.to_pairs()
    and {
      name == token_name,
      quantity != 0,
      quantity <= max_mint,
    }
  }

  else(_) {
    fail
  }
}

// ------------------------------------------------------------------ tests

const policy = #"f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0"

fn minting(name: ByteArray, quantity: Int) -> Transaction {
  Transaction { ..placeholder, mint: from_asset(policy, name, quantity) }
}

test faucet_mints_up_to_the_cap() {
  fusd.mint(Void, policy, minting(token_name, max_mint))
}

test faucet_burns_any_amount() {
  fusd.mint(Void, policy, minting(token_name, -50_000_000_000))
}

test faucet_rejects_more_than_the_cap() fail {
  fusd.mint(Void, policy, minting(token_name, max_mint + 1))
}

test faucet_rejects_other_names() fail {
  fusd.mint(Void, policy, minting("USDM", 1))
}
